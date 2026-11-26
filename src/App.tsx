import { useEffect, useMemo, useRef, useState } from "react";
import { User, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  AppView,
  CompletedExamRecord,
  ExamConfig,
  ExamPreset,
  ExamTurn,
} from "./types/exam";
import {
  DEFAULT_EXAM_PRESETS,
  deleteExamHistory,
  loadExamHistory,
  saveExamHistory,
} from "./data/presets";
import { auth, googleProvider } from "./lib/firebase";
import {
  checkIsAdminGuru,
  deleteSubmissionFromFirestore,
  fetchExamStages,
  saveSubmissionToFirestore,
  subscribePublishedExams,
  subscribeStudentSubmissions,
} from "./lib/firestoreService";
import { TopBar } from "./components/TopBar";
import { HomeView } from "./components/HomeView";
import { AdminGuruView } from "./components/AdminGuruView";
import { ActiveExamView } from "./components/ActiveExamView";
import { ReportView } from "./components/ReportView";
import { HistoryView } from "./components/HistoryView";

export default function App() {
  const [view, setView] = useState<AppView>("home");
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    DEFAULT_EXAM_PRESETS[0]?.id ?? ""
  );
  const [namePromptHint, setNamePromptHint] = useState<string | null>(null);

  // Firebase Auth & RBAC state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrapped, setIsBootstrapped] = useState(false);

  // Firestore real-time published exams & submissions
  const [firebaseExams, setFirebaseExams] = useState<ExamPreset[]>([]);
  const [cloudHistory, setCloudHistory] = useState<CompletedExamRecord[]>([]);
  const [localHistory, setLocalHistory] = useState<CompletedExamRecord[]>(() =>
    loadExamHistory()
  );

  // Active exam state
  const [activeConfig, setActiveConfig] = useState<ExamConfig | null>(null);
  const [activePreset, setActivePreset] = useState<ExamPreset | undefined>(undefined);
  const [turns, setTurns] = useState<ExamTurn[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingAnswerText, setPendingAnswerText] = useState<string | null>(null);
  const [isClarifying, setIsClarifying] = useState(false);

  // Selected completed report for viewing
  const [activeReport, setActiveReport] = useState<CompletedExamRecord | null>(null);
  const startAbortRef = useRef<AbortController | null>(null);

  // 1. Firebase Auth listener + Admin Guru check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        if (nextUser.displayName) {
          setStudentName((prev) => prev || nextUser.displayName || "");
        }
        const role = await checkIsAdminGuru(nextUser);
        setIsAdmin(role.isAdmin);
        setIsBootstrapped(role.isBootstrapped);
      } else {
        setIsAdmin(false);
        setIsBootstrapped(false);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // 2. Real-time Firestore listener for Teacher-published exams
  useEffect(() => {
    const unsub = subscribePublishedExams(
      (list) => setFirebaseExams(list),
      (err) => console.error("Gagal memuat soal terbitan Firebase:", err)
    );
    return () => unsub();
  }, []);

  // 3. Real-time Firestore listener for signed-in student's submissions
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setCloudHistory([]);
      return;
    }
    const unsub = subscribeStudentSubmissions(
      user,
      (list) => setCloudHistory(list),
      (err) => console.error("Gagal memuat riwayat Firebase:", err)
    );
    return () => unsub();
  }, [user]);

  const allPresets = useMemo(() => {
    const pancasilaFirebase = firebaseExams.filter(
      (exam) =>
        exam.category === "Pendidikan Pancasila" ||
        exam.subject.toLowerCase().includes("pancasila")
    );
    return [
      ...pancasilaFirebase,
      ...DEFAULT_EXAM_PRESETS.map((p) => ({ ...p, source: "default" as const })),
    ];
  }, [firebaseExams]);

  const combinedHistory = useMemo(() => {
    if (user && cloudHistory.length > 0) {
      return cloudHistory;
    }
    if (user) {
      return [...cloudHistory, ...localHistory];
    }
    return localHistory;
  }, [user, cloudHistory, localHistory]);

  const hasActiveExam = activeConfig !== null && (turns.length > 0 || isStarting);

  // Live exam timer while exam has at least Stage 1 loaded
  useEffect(() => {
    if (!activeConfig || turns.length === 0) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeConfig, turns.length]);

  const handleSignInGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleUpdateStudent = (name: string, cls: string) => {
    setStudentName(name);
    setStudentClass(cls);
  };

  const handleNavigate = (target: AppView) => {
    setStartError(null);
    setNamePromptHint(null);
    setView(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStartExam = async (config: ExamConfig, preset?: ExamPreset) => {
    // Cancel any previous in-flight start request
    startAbortRef.current?.abort();
    const controller = new AbortController();
    startAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    // Immediately transition into the colorful Exam Room so UI NEVER feels stuck
    setActiveConfig(config);
    setActivePreset(preset);
    setTurns([]);
    setElapsedSeconds(0);
    setIsStarting(true);
    setStartError(null);
    setSubmitError(null);
    setPendingAnswerText(null);
    setNamePromptHint(null);
    setView("exam");
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      let enrichedConfig: ExamConfig = { ...config };

      // If this exam comes from Firebase Teacher Admin bank, load its tiered stages from Firestore
      if (preset?.source === "firebase") {
        try {
          const stages = await fetchExamStages(preset.id, { isAdminView: false });
          enrichedConfig = {
            ...enrichedConfig,
            examAuthorId: preset.authorId || "system",
            teacherStages: stages,
          };
          setActiveConfig(enrichedConfig);
        } catch (stageErr) {
          console.error("Gagal memuat tahap soal guru, melanjutkan dengan kisi-kisi paket:", stageErr);
        }
      }

      const response = await fetch("/api/exam/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(enrichedConfig),
        signal: controller.signal,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal memulai sesi ujian dengan Pak Asari.");
      }

      const firstTurn: ExamTurn = {
        stageNumber: data.stageNumber || 1,
        stageTitle: data.stageTitle || "Pemahaman Dasar",
        pakAsariIntro: data.greeting,
        question: data.question,
        answerGuide: data.answerGuide || "Uraikan pemahamanmu dengan jelas dan runtut.",
      };

      setTurns([firstTurn]);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setStartError(
          "Koneksi ke Pak Asari melewati batas waktu (30 detik). Klik 'Coba Hubungkan Ulang' untuk mencoba lagi."
        );
      } else {
        setStartError(
          err instanceof Error ? err.message : "Terjadi kendala saat menghubungkan Pak Asari."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsStarting(false);
    }
  };

  const handleTopBarAction = () => {
    if (hasActiveExam) {
      setView("exam");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // On single landing page: if student already filled name, start immediately!
    const currentPreset = allPresets.find((p) => p.id === selectedPresetId) ?? allPresets[0];
    if (studentName.trim() && currentPreset) {
      handleStartExam(
        {
          presetId: currentPreset.id,
          examAuthorId: currentPreset.authorId || "system",
          studentName: studentName.trim(),
          studentClass: studentClass.trim(),
          subject: currentPreset.subject,
          topic: currentPreset.topic,
          educationLevel: currentPreset.educationLevel,
          totalStages: currentPreset.totalStages,
          personaStyle: currentPreset.personaStyle,
          focusNotes: currentPreset.focusNotes,
          initialQuestion: currentPreset.initialQuestion,
        },
        currentPreset
      );
      return;
    }

    setView("home");
    setNamePromptHint("Isi nama lengkapmu terlebih dahulu di formulir di bawah untuk mulai ujian.");
    setTimeout(() => {
      const input = document.getElementById("home-student-name");
      if (input) {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
        (input as HTMLInputElement).focus();
      }
    }, 60);
  };

  const handleRetryStart = () => {
    if (!activeConfig) return;
    handleStartExam(activeConfig, activePreset);
  };

  const handleSubmitAnswer = async (answerText: string) => {
    if (!activeConfig || turns.length === 0 || isSubmitting) return;

    const currentTurn = turns[turns.length - 1];
    setIsSubmitting(true);
    setSubmitError(null);
    setPendingAnswerText(answerText);

    const historyPayload = turns.map((turn, index) => ({
      stageNumber: turn.stageNumber,
      stageTitle: turn.stageTitle,
      question: turn.question,
      studentAnswer: index === turns.length - 1 ? answerText : turn.studentAnswer || "",
    }));

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch("/api/exam/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: activeConfig,
          history: historyPayload,
          currentStage: currentTurn.stageNumber,
          latestAnswer: answerText,
        }),
        signal: controller.signal,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Pak Asari gagal memproses jawabanmu. Coba kirim ulang.");
      }

      const updatedTurns: ExamTurn[] = turns.map((turn, idx) =>
        idx === turns.length - 1
          ? {
              ...turn,
              studentAnswer: answerText,
              answeredAt: new Date().toISOString(),
              evaluation: data.previousEvaluation,
            }
          : turn
      );

      if (data.isComplete && data.finalReport) {
        let completedRecord: CompletedExamRecord = {
          id: `exam-${Date.now()}`,
          completedAt: new Date().toISOString(),
          durationSeconds: elapsedSeconds,
          config: activeConfig,
          turns: updatedTurns,
          report: data.finalReport,
          source: "local",
        };

        if (user && user.emailVerified) {
          try {
            const cloudId = await saveSubmissionToFirestore(user, completedRecord);
            completedRecord = {
              ...completedRecord,
              id: cloudId,
              source: "firebase",
              studentUid: user.uid,
            };
          } catch (fbErr) {
            console.error("Gagal menyimpan ke Firebase, menyimpan lokal sebagai cadangan:", fbErr);
            const updatedLocal = saveExamHistory(completedRecord);
            setLocalHistory(updatedLocal);
          }
        } else {
          const updatedLocal = saveExamHistory(completedRecord);
          setLocalHistory(updatedLocal);
        }

        setActiveReport(completedRecord);
        setActiveConfig(null);
        setActivePreset(undefined);
        setTurns([]);
        setPendingAnswerText(null);
        setView("report");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (data.nextStage) {
        const nextTurn: ExamTurn = {
          stageNumber: data.nextStage.stageNumber,
          stageTitle: data.nextStage.stageTitle,
          pakAsariIntro: data.nextStage.pakAsariBridge,
          connectionSummary: data.nextStage.connectionSummary,
          question: data.nextStage.question,
          answerGuide: data.nextStage.answerGuide,
        };
        setTurns([...updatedTurns, nextTurn]);
        setPendingAnswerText(null);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setSubmitError("Waktu tunggu habis saat mengirim jawaban. Silakan kirim ulang.");
      } else {
        setSubmitError(
          err instanceof Error ? err.message : "Gagal terhubung ke Pak Asari. Silakan coba lagi."
        );
      }
      setPendingAnswerText(null);
    } finally {
      window.clearTimeout(timeoutId);
      setIsSubmitting(false);
    }
  };

  const handleRequestClarification = async () => {
    if (!activeConfig || turns.length === 0) return;
    const currentTurn = turns[turns.length - 1];
    if (currentTurn.clarification) return;

    setIsClarifying(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/exam/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: activeConfig.studentName,
          subject: activeConfig.subject,
          topic: activeConfig.topic,
          question: currentTurn.question,
          personaStyle: activeConfig.personaStyle,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal meminta penjelasan dari Pak Asari.");
      }

      setTurns((prev) =>
        prev.map((turn, idx) =>
          idx === prev.length - 1 ? { ...turn, clarification: data.clarification } : turn
        )
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Tidak dapat memuat penjelasan saat ini."
      );
    } finally {
      setIsClarifying(false);
    }
  };

  const handleExitExam = () => {
    startAbortRef.current?.abort();
    setActiveConfig(null);
    setActivePreset(undefined);
    setTurns([]);
    setElapsedSeconds(0);
    setPendingAnswerText(null);
    setIsStarting(false);
    setStartError(null);
    setSubmitError(null);
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenReport = (record: CompletedExamRecord) => {
    setActiveReport(record);
    setView("report");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteHistory = async (record: CompletedExamRecord) => {
    if (!isAdmin) return;
    if (record.source === "firebase") {
      try {
        await deleteSubmissionFromFirestore(record.id);
      } catch (err) {
        console.error("Gagal menghapus riwayat Firebase:", err);
      }
    } else {
      const updated = deleteExamHistory(record.id);
      setLocalHistory(updated);
    }
    if (activeReport?.id === record.id) {
      setActiveReport(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <TopBar
        currentView={view}
        hasActiveExam={hasActiveExam}
        historyCount={combinedHistory.length}
        onNavigate={handleNavigate}
        onPrimaryAction={handleTopBarAction}
      />

      <main className="flex-1">
        {view === "home" && (
          <HomeView
            presets={allPresets}
            studentName={studentName}
            studentClass={studentClass}
            selectedPresetId={selectedPresetId}
            onSelectPresetId={setSelectedPresetId}
            onUpdateStudent={handleUpdateStudent}
            onStartExam={handleStartExam}
            onOpenAdmin={() => handleNavigate("admin")}
            isStarting={isStarting}
            startError={startError}
            namePromptHint={namePromptHint}
            onClearNamePromptHint={() => setNamePromptHint(null)}
          />
        )}

        {view === "admin" && (
          <AdminGuruView
            user={user}
            authLoading={authLoading}
            isAdmin={isAdmin}
            isBootstrapped={isBootstrapped}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onOpenReport={handleOpenReport}
          />
        )}

        {view === "exam" && activeConfig && (
          <ActiveExamView
            config={activeConfig}
            turns={turns}
            elapsedSeconds={elapsedSeconds}
            isStarting={isStarting}
            startError={startError}
            isSubmitting={isSubmitting}
            isClarifying={isClarifying}
            submitError={submitError}
            pendingAnswerText={pendingAnswerText}
            onRetryStart={handleRetryStart}
            onSubmitAnswer={handleSubmitAnswer}
            onRequestClarification={handleRequestClarification}
            onExitExam={handleExitExam}
          />
        )}

        {view === "report" && activeReport && (
          <ReportView
            record={activeReport}
            onBackToHistory={() => handleNavigate(isAdmin ? "admin" : "history")}
          />
        )}

        {view === "history" && (
          <HistoryView
            user={user}
            isAdmin={isAdmin}
            records={combinedHistory}
            onSignInGoogle={handleSignInGoogle}
            onOpenReport={handleOpenReport}
            onDeleteRecord={handleDeleteHistory}
            onStartNew={() => handleNavigate("home")}
          />
        )}
      </main>
    </div>
  );
}
