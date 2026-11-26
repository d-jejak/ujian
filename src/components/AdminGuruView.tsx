import { useEffect, useState } from "react";
import { User } from "firebase/auth";
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  AdminUserRecord,
  CompletedExamRecord,
  EducationLevel,
  ExamCategory,
  ExamPreset,
  PersonaStyle,
  TeacherStageBlueprint,
} from "../types/exam";
import {
  EDUCATION_LEVELS,
  formatDuration,
  getStageRoadmap,
  PERSONA_OPTIONS,
} from "../data/presets";
import {
  deleteExamWithStages,
  deleteSubmissionFromFirestore,
  fetchExamStages,
  grantAdminAccess,
  revokeAdminAccess,
  saveExamWithStages,
  subscribeAdminExams,
  subscribeAdminSubmissions,
  subscribeAdminUsers,
  toggleExamPublish,
} from "../lib/firestoreService";
import { PakAsariAvatar } from "./PakAsariAvatar";

interface AdminGuruViewProps {
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  isBootstrapped: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenReport: (record: CompletedExamRecord) => void;
}

type AdminTab = "exams" | "submissions" | "admins";

const LEVELS: EducationLevel[] = EDUCATION_LEVELS;
const CATEGORIES: ExamCategory[] = [
  "Pendidikan Pancasila",
  "Sains",
  "Sosial & Sejarah",
  "Teknologi",
  "Bahasa & Etika",
  "Kustom",
];

function createEmptyStages(totalStages: number): TeacherStageBlueprint[] {
  const roadmap = getStageRoadmap(totalStages);
  return roadmap.map((item) => ({
    stageNumber: item.stageNumber,
    stageTitle: item.title,
    promptTemplate: "",
    connectionDirective:
      item.stageNumber === 1
        ? ""
        : `Kaitkan langsung jawaban siswa pada Tahap ${item.stageNumber - 1} ke konteks pertanyaan ini.`,
    answerGuide: "",
    rubricFocus: "",
  }));
}

export function AdminGuruView({
  user,
  authLoading,
  isAdmin,
  isBootstrapped,
  onSignInGoogle,
  onSignOut,
  onOpenReport,
}: AdminGuruViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("exams");
  const [adminExams, setAdminExams] = useState<ExamPreset[]>([]);
  const [submissions, setSubmissions] = useState<CompletedExamRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);

  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Editor state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | undefined>(undefined);
  const [subject, setSubject] = useState("Pendidikan Pancasila");
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState<ExamCategory>("Pendidikan Pancasila");
  const [educationLevel, setEducationLevel] = useState<EducationLevel>("SMP Kelas 7");
  const [totalStages, setTotalStages] = useState<number>(5);
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(15);
  const [personaStyle, setPersonaStyle] = useState<PersonaStyle>("ramah");
  const [summary, setSummary] = useState("");
  const [focusNotes, setFocusNotes] = useState("");
  const [isPublished, setIsPublished] = useState<boolean>(true);
  const [stages, setStages] = useState<TeacherStageBlueprint[]>(() => createEmptyStages(5));

  const [savingExam, setSavingExam] = useState(false);
  const [loadingStages, setLoadingStages] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Submissions filter
  const [submissionFilter, setSubmissionFilter] = useState<string>("all");

  // Grant admin form
  const [newAdminUid, setNewAdminUid] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [adminActionError, setAdminActionError] = useState<string | null>(null);

  // Subscribe to Firestore Admin data ONLY when user is authenticated & verified admin
  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminExams([]);
      setSubmissions([]);
      setAdminUsers([]);
      return;
    }

    const unsubExams = subscribeAdminExams(
      user,
      isBootstrapped,
      (list) => setAdminExams(list),
      (err) => setEditorError(err.message)
    );

    const unsubSubs = subscribeAdminSubmissions(
      user,
      isBootstrapped,
      (list) => setSubmissions(list),
      (err) => setEditorError(err.message)
    );

    let unsubAdmins: (() => void) | undefined;
    if (isBootstrapped) {
      unsubAdmins = subscribeAdminUsers(
        (list) => setAdminUsers(list),
        (err) => setAdminActionError(err.message)
      );
    }

    return () => {
      unsubExams();
      unsubSubs();
      unsubAdmins?.();
    };
  }, [user, isAdmin, isBootstrapped]);

  const handleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await onSignInGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Gagal masuk dengan Google. Pastikan popup tidak diblokir."
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleCopyUid = () => {
    if (!user) return;
    navigator.clipboard?.writeText(user.uid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const openNewExamEditor = () => {
    setEditingExamId(undefined);
    setSubject("Pendidikan Pancasila");
    setTopic("");
    setCategory("Pendidikan Pancasila");
    setEducationLevel("SMP Kelas 7");
    setTotalStages(5);
    setEstimatedMinutes(15);
    setPersonaStyle("ramah");
    setSummary("");
    setFocusNotes("");
    setIsPublished(true);
    setStages(createEmptyStages(5));
    setEditorError(null);
    setStatusMessage(null);
    setIsEditorOpen(true);
  };

  const openEditExamEditor = async (exam: ExamPreset) => {
    if (!user) return;
    setLoadingStages(true);
    setEditorError(null);
    setStatusMessage(null);
    setEditingExamId(exam.id);
    setSubject(exam.subject);
    setTopic(exam.topic);
    setCategory(exam.category);
    setEducationLevel(exam.educationLevel);
    setTotalStages(exam.totalStages);
    setEstimatedMinutes(exam.estimatedMinutes);
    setPersonaStyle(exam.personaStyle);
    setSummary(exam.summary);
    setFocusNotes(exam.focusNotes);
    setIsPublished(Boolean(exam.isPublished));

    try {
      const fetched = await fetchExamStages(exam.id, {
        isAdminView: true,
        isBootstrapped,
        userUid: user.uid,
      });
      const base = createEmptyStages(exam.totalStages);
      const merged = base.map((template) => {
        const existing = fetched.find((s) => s.stageNumber === template.stageNumber);
        return existing ? { ...template, ...existing } : template;
      });
      setStages(merged);
      setIsEditorOpen(true);
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : "Gagal memuat daftar soal berjenjang dari Firebase."
      );
    } finally {
      setLoadingStages(false);
    }
  };

  const handleChangeTotalStages = (nextCount: number) => {
    setTotalStages(nextCount);
    const roadmap = getStageRoadmap(nextCount);
    setStages((prev) =>
      roadmap.map((item) => {
        const match = prev.find((s) => s.stageNumber === item.stageNumber);
        if (match) {
          return { ...match, stageNumber: item.stageNumber };
        }
        return {
          stageNumber: item.stageNumber,
          stageTitle: item.title,
          promptTemplate: "",
          connectionDirective:
            item.stageNumber === 1
              ? ""
              : `Kaitkan langsung jawaban siswa pada Tahap ${item.stageNumber - 1} ke pertanyaan ini.`,
          answerGuide: "",
          rubricFocus: "",
        };
      })
    );
  };

  const updateStageField = (
    stageNumber: number,
    field: keyof TeacherStageBlueprint,
    value: string
  ) => {
    setStages((prev) =>
      prev.map((st) => (st.stageNumber === stageNumber ? { ...st, [field]: value } : st))
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (subject.trim().length < 2 || topic.trim().length < 3) {
      setEditorError("Mata pelajaran (min. 2 karakter) dan topik ujian (min. 3 karakter) wajib diisi.");
      return;
    }

    const stage1 = stages.find((s) => s.stageNumber === 1);
    if (!stage1 || stage1.promptTemplate.trim().length < 5) {
      setEditorError(
        "Pertanyaan Essai Tahap 1 wajib diisi (minimal 5 karakter) sebagai soal pembuka berjenjang."
      );
      return;
    }

    const invalidFilledStage = stages.find(
      (s) => s.stageNumber > 1 && s.promptTemplate.trim().length > 0 && s.promptTemplate.trim().length < 5
    );
    if (invalidFilledStage) {
      setEditorError(
        `Pertanyaan Tahap ${invalidFilledStage.stageNumber} terlalu singkat (minimal 5 karakter, atau kosongkan bila ingin Pak Asari menyusunnya otomatis).`
      );
      return;
    }

    setSavingExam(true);
    setEditorError(null);

    try {
      await saveExamWithStages(user, {
        examId: editingExamId,
        subject: subject.trim(),
        topic: topic.trim(),
        category,
        educationLevel,
        totalStages,
        estimatedMinutes,
        summary:
          summary.trim() ||
          `Ujian essai berjenjang ${totalStages} tahap untuk topik ${topic.trim()}.`,
        focusNotes: focusNotes.trim() || topic.trim(),
        personaStyle,
        isPublished,
        stages,
      });

      setStatusMessage(
        editingExamId
          ? "Perubahan paket dan soal berjenjang berhasil disimpan ke Firebase."
          : "Paket soal berjenjang baru berhasil disimpan ke Firebase."
      );
      setIsEditorOpen(false);
      setEditingExamId(undefined);
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : "Gagal menyimpan paket soal ke Firebase Firestore."
      );
    } finally {
      setSavingExam(false);
    }
  };

  const handleTogglePublish = async (exam: ExamPreset) => {
    if (!user) return;
    setEditorError(null);
    try {
      await toggleExamPublish(user, exam.id, !exam.isPublished);
      setStatusMessage(
        !exam.isPublished
          ? `Paket "${exam.topic}" kini diterbitkan dan tampil untuk peserta ujian.`
          : `Paket "${exam.topic}" dikembalikan ke status draf.`
      );
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : "Gagal memperbarui status publikasi."
      );
    }
  };

  const handleDeleteExam = async (examId: string) => {
    if (!user) return;
    setEditorError(null);
    try {
      await deleteExamWithStages(user, examId);
      setConfirmDeleteId(null);
      setStatusMessage("Paket ujian beserta seluruh tahap soalnya berhasil dihapus dari Firebase.");
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : "Gagal menghapus paket ujian."
      );
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isBootstrapped) return;
    if (!newAdminUid.trim() || !newAdminName.trim()) {
      setAdminActionError("UID Firebase dan Nama Guru wajib diisi.");
      return;
    }
    setAdminActionBusy(true);
    setAdminActionError(null);
    try {
      await grantAdminAccess(user, newAdminUid.trim(), newAdminName.trim());
      setNewAdminUid("");
      setNewAdminName("");
    } catch (err) {
      setAdminActionError(
        err instanceof Error ? err.message : "Gagal menambahkan akses Admin Guru."
      );
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleRevokeAdmin = async (uid: string) => {
    setAdminActionError(null);
    try {
      await revokeAdminAccess(uid);
    } catch (err) {
      setAdminActionError(
        err instanceof Error ? err.message : "Gagal mencabut akses Admin Guru."
      );
    }
  };

  // Loading auth state
  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <p className="text-sm text-slate-500">Memeriksa sesi autentikasi Firebase...</p>
      </div>
    );
  }

  // Gate 1: Not Signed In
  if (!user) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-blue-700">
                Portal Admin Guru · Database Firebase
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Masuk untuk Mengelola Bank Soal Berjenjang
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Admin Guru dapat menyusun pertanyaan essai bertahap (Tahap 1 hingga Tahap 10),
                mengatur arahan keterhubungan antar soal untuk Pak Asari, menerbitkan ujian ke
                siswa, serta memantau rapor nilai peserta secara langsung di Firebase Firestore.
              </p>
            </div>

            <div className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="text-xs sm:text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={handleLogin}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer w-full sm:w-auto"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{signingIn ? "Menghubungkan Google..." : "Masuk dengan Akun Google"}</span>
              </button>

              <p className="text-xs text-slate-500">
                Autentikasi dilindungi oleh Firebase Auth dan aturan akses Admin Guru.
              </p>
            </div>
          </div>

          <div className="md:col-span-5 bg-slate-100 relative min-h-[240px]">
            <PakAsariAvatar size="hero" className="rounded-none" />
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in, but not authorized as Admin Guru
  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-slate-950">
                Akun Anda Terdaftar sebagai Peserta Ujian
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Anda masuk sebagai <strong>{user.displayName || user.email}</strong>. Untuk
                membuka akses Admin Guru dan memasukkan soal berjenjang, minta Admin Guru Utama
                menambahkan UID Anda di bawah ini.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Firebase UID Anda</p>
              <p className="text-xs sm:text-sm font-mono font-medium text-slate-900 truncate mt-0.5">
                {user.uid}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyUid}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer shrink-0"
            >
              {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUid ? "Disalin" : "Salin UID"}</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              Riwayat ujian Anda tetap tersinkronisasi otomatis ke akun ini.
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unique exam topics for submissions filter
  const uniqueTopics = Array.from(new Set(submissions.map((s) => s.config.topic)));
  const filteredSubmissions =
    submissionFilter === "all"
      ? submissions
      : submissions.filter((s) => s.config.topic === submissionFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Admin Header Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-blue-700">
              {isBootstrapped ? "Admin Guru Utama" : "Admin Guru"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{user.displayName || user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{adminExams.length} Paket Soal</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{submissions.length} Hasil Siswa</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Dashboard Admin Guru
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!isEditorOpen && activeTab === "exams" && (
            <button
              type="button"
              onClick={openNewExamEditor}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Soal Berjenjang</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Interactive Segmented Tabs */}
      {!isEditorOpen && (
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("exams")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "exams"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Bank Soal Berjenjang ({adminExams.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("submissions")}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "submissions"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Hasil Ujian Siswa ({submissions.length})
          </button>

          {isBootstrapped && (
            <button
              type="button"
              onClick={() => setActiveTab("admins")}
              className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "admins"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Kelola Akses Guru ({adminUsers.length})
            </button>
          )}
        </div>
      )}

      {statusMessage && (
        <div className="flex items-center justify-between gap-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold text-emerald-900 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {editorError && (
        <div
          role="alert"
          className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
        >
          {editorError}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: BANK SOAL BERJENJANG (LIST OR EDITOR)                      */}
      {/* ================================================================= */}
      {activeTab === "exams" && !isEditorOpen && (
        <div className="space-y-4">
          {loadingStages && (
            <p className="text-xs text-blue-700">Memuat butir soal berjenjang dari Firebase...</p>
          )}

          {adminExams.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-950">
                  Belum Ada Paket Soal di Database Firebase
                </h2>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  Tambahkan paket ujian essai pertama Anda lengkap dengan pertanyaan Tahap 1 hingga
                  Tahap 25 agar langsung tersedia untuk peserta ujian bersama Pak Asari.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewExamEditor}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Paket Soal Pertama</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">Topik &amp; Mata Pelajaran</th>
                      <th className="py-3.5 px-4">Jenjang / Kelas</th>
                      <th className="py-3.5 px-4 text-right">Tahap</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Kelola</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {adminExams.map((exam) => (
                      <tr key={exam.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-semibold text-slate-950">{exam.topic}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {exam.subject} · {exam.category} · Oleh {exam.authorName || "Guru"}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {exam.educationLevel}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {exam.totalStages} Tahap
                        </td>
                        <td className="py-4 px-4 text-xs whitespace-nowrap">
                          <span
                            className={
                              exam.isPublished
                                ? "font-semibold text-emerald-700"
                                : "font-medium text-slate-500"
                            }
                          >
                            {exam.isPublished ? "Diterbitkan" : "Draf"}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditExamEditor(exam)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Soal</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleTogglePublish(exam)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                            >
                              {exam.isPublished ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Jadikan Draf</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Terbitkan</span>
                                </>
                              )}
                            </button>

                            {confirmDeleteId === exam.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteExam(exam.id)}
                                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                                >
                                  Hapus?
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs text-slate-500 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(exam.id)}
                                aria-label={`Hapus ${exam.topic}`}
                                className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* EDITOR SOAL BERJENJANG (CREATE / EDIT FIRESTORE EXAM + STAGES)    */}
      {/* ================================================================= */}
      {activeTab === "exams" && isEditorOpen && (
        <form onSubmit={handleSaveExam} className="space-y-8">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setIsEditorOpen(false);
                setEditorError(null);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Daftar Bank Soal</span>
            </button>

            <span className="text-xs text-slate-500">
              {editingExamId ? "Mode Sunting Paket Firebase" : "Mode Buat Paket Soal Baru"}
            </span>
          </div>

          {/* Card 1: Metadata Paket Ujian */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-950">
                01. Informasi Paket Ujian
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tentukan identitas mata pelajaran, jumlah jenjang, dan gaya bahasa Pak Asari.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="adm-subject" className="block text-sm font-medium text-slate-700">
                  Mata Pelajaran / Mata Kuliah
                </label>
                <input
                  id="adm-subject"
                  type="text"
                  maxLength={100}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Biologi, Sejarah, Fisika"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-topic" className="block text-sm font-medium text-slate-700">
                  Topik / Judul Ujian
                </label>
                <input
                  id="adm-topic"
                  type="text"
                  maxLength={180}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Contoh: Sistem Pencernaan & Enzim Metabolisme"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="adm-category" className="block text-sm font-medium text-slate-700">
                  Kategori
                </label>
                <select
                  id="adm-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExamCategory)}
                  className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-level" className="block text-sm font-medium text-slate-700">
                  Jenjang / Kelas SMP
                </label>
                <select
                  id="adm-level"
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
                  className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-stages" className="block text-sm font-medium text-slate-700">
                  Jumlah Jenjang (3–25)
                </label>
                <select
                  id="adm-stages"
                  value={totalStages}
                  onChange={(e) => handleChangeTotalStages(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  {[3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25].map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt} Tahap
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-minutes" className="block text-sm font-medium text-slate-700">
                  Estimasi (Menit)
                </label>
                <input
                  id="adm-minutes"
                  type="number"
                  min={5}
                  max={180}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(Number(e.target.value) || 15)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-700">
                Gaya Komunikasi Pak Asari
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PERSONA_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPersonaStyle(opt.value)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      personaStyle === opt.value
                        ? "border-blue-600 bg-blue-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">{opt.label}</p>
                    <p className="text-xs text-slate-600 mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="adm-summary" className="block text-sm font-medium text-slate-700">
                  Ringkasan untuk Peserta
                </label>
                <textarea
                  id="adm-summary"
                  rows={2}
                  maxLength={500}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Deskripsi singkat ruang lingkup ujian yang tampil di kartu Pilih Ujian..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-focus" className="block text-sm font-medium text-slate-700">
                  Kisi-kisi Materi Umum
                </label>
                <textarea
                  id="adm-focus"
                  rows={2}
                  maxLength={800}
                  value={focusNotes}
                  onChange={(e) => setFocusNotes(e.target.value)}
                  placeholder="Kompetensi inti atau konsep wajib yang menjadi acuan Pak Asari..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
              <input
                id="adm-publish-toggle"
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
              />
              <label
                htmlFor="adm-publish-toggle"
                className="text-sm text-slate-800 cursor-pointer"
              >
                Terbitkan langsung ke halaman <strong>Pilih Ujian</strong> peserta
              </label>
            </div>
          </section>

          {/* Card 2: Susunan Soal Berjenjang Per Tahap */}
          <section className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                02. Input Butir Soal Berjenjang ({totalStages} Tahap)
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                Masukkan pertanyaan untuk setiap jenjang. Pada saat ujian, Pak Asari akan
                menampilkan satu soal per tahap dan secara otomatis merajut jawaban peserta dari
                tahap sebelumnya ke soal tahap berikutnya sesuai arahan keterhubungan Anda.
              </p>
            </div>

            <div className="space-y-4">
              {stages.map((st) => (
                <div
                  key={st.stageNumber}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-mono font-semibold flex items-center justify-center tabular-nums">
                        {st.stageNumber}
                      </span>
                      <span className="text-sm font-semibold text-slate-950">
                        Tahap {st.stageNumber}
                        {st.stageNumber === 1 ? " (Soal Pembuka · Wajib)" : " (Lanjutan Terhubung)"}
                      </span>
                    </div>

                    <input
                      type="text"
                      maxLength={100}
                      value={st.stageTitle}
                      onChange={(e) =>
                        updateStageField(st.stageNumber, "stageTitle", e.target.value)
                      }
                      aria-label={`Nama jenjang tahap ${st.stageNumber}`}
                      className="px-3 py-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none w-52"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`stage-prompt-${st.stageNumber}`}
                      className="block text-sm font-medium text-slate-700"
                    >
                      Pertanyaan Essai Tahap {st.stageNumber}
                      {st.stageNumber > 1 && (
                        <span className="text-xs text-slate-400 font-normal ml-1.5">
                          (opsional — jika dikosongkan, Pak Asari otomatis menyusunnya dari jawaban
                          sebelumnya)
                        </span>
                      )}
                    </label>
                    <textarea
                      id={`stage-prompt-${st.stageNumber}`}
                      rows={3}
                      maxLength={1500}
                      value={st.promptTemplate}
                      onChange={(e) =>
                        updateStageField(st.stageNumber, "promptTemplate", e.target.value)
                      }
                      placeholder={
                        st.stageNumber === 1
                          ? "Tulis pertanyaan essai pembuka untuk menguji pemahaman dasar peserta..."
                          : `Tulis inti pertanyaan Tahap ${st.stageNumber} yang akan dikaitkan Pak Asari dengan jawaban Tahap ${st.stageNumber - 1}...`
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  {st.stageNumber > 1 && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`stage-connect-${st.stageNumber}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Arahan Keterhubungan dari Jawaban Tahap {st.stageNumber - 1}
                      </label>
                      <input
                        id={`stage-connect-${st.stageNumber}`}
                        type="text"
                        maxLength={800}
                        value={st.connectionDirective}
                        onChange={(e) =>
                          updateStageField(st.stageNumber, "connectionDirective", e.target.value)
                        }
                        placeholder="Contoh: Uji contoh kasus yang disebutkan siswa pada tahap sebelumnya dengan skenario baru..."
                        className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`stage-guide-${st.stageNumber}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Petunjuk Menjawab untuk Siswa (opsional)
                      </label>
                      <input
                        id={`stage-guide-${st.stageNumber}`}
                        type="text"
                        maxLength={500}
                        value={st.answerGuide}
                        onChange={(e) =>
                          updateStageField(st.stageNumber, "answerGuide", e.target.value)
                        }
                        placeholder="Contoh: Sertakan minimal dua faktor penyebab beserta contohnya."
                        className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`stage-rubric-${st.stageNumber}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Fokus Penilaian / Kata Kunci Rubrik (rahasia guru)
                      </label>
                      <input
                        id={`stage-rubric-${st.stageNumber}`}
                        type="text"
                        maxLength={600}
                        value={st.rubricFocus}
                        onChange={(e) =>
                          updateStageField(st.stageNumber, "rubricFocus", e.target.value)
                        }
                        placeholder="Contoh: Ketepatan mekanisme sebab-akibat dan penggunaan istilah ilmiah."
                        className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingExam}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingExam ? "Menyimpan ke Firebase..." : "Simpan Paket Soal ke Firebase"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* TAB 2: HASIL UJIAN SISWA (FIREBASE SUBMISSIONS)                   */}
      {/* ================================================================= */}
      {activeTab === "submissions" && !isEditorOpen && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Menampilkan rapor peserta yang telah menyelesaikan ujian saat masuk akun Google.
            </p>
            {uniqueTopics.length > 0 && (
              <select
                value={submissionFilter}
                onChange={(e) => setSubmissionFilter(e.target.value)}
                aria-label="Filter berdasarkan topik ujian"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 cursor-pointer"
              >
                <option value="all">Semua Topik ({submissions.length})</option>
                {uniqueTopics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                Belum Ada Hasil Ujian Tersimpan di Firebase
              </p>
              <p className="text-xs text-slate-500">
                Hasil ujian siswa akan muncul otomatis di sini setelah peserta menyelesaikan sesi
                bersama Pak Asari.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-5">Peserta</th>
                      <th className="py-3.5 px-4">Topik Ujian</th>
                      <th className="py-3.5 px-4">Tanggal</th>
                      <th className="py-3.5 px-4 text-right">Durasi</th>
                      <th className="py-3.5 px-4 text-right">Nilai</th>
                      <th className="py-3.5 px-5 text-right">Rapor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-semibold text-slate-950">{sub.config.studentName}</p>
                          {sub.config.studentClass && (
                            <p className="text-xs text-slate-500">{sub.config.studentClass}</p>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <p className="text-slate-900 font-medium">{sub.config.topic}</p>
                          <p className="text-xs text-slate-500">
                            {sub.config.subject} · {sub.turns.length} Tahap
                          </p>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {new Date(sub.completedAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatDuration(sub.durationSeconds)}
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <span className="font-mono font-semibold text-slate-950 tabular-nums">
                            {sub.report.overallScore}
                          </span>
                          <span className="text-xs text-slate-500 ml-1.5">
                            · {sub.report.predicate}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenReport(sub)}
                              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                            >
                              Buka Rapor
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSubmissionFromFirestore(sub.id)}
                              aria-label={`Hapus hasil ${sub.config.studentName}`}
                              className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: KELOLA AKSES GURU (BOOTSTRAPPED ADMIN ONLY)                */}
      {/* ================================================================= */}
      {activeTab === "admins" && isBootstrapped && !isEditorOpen && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGrantAdmin}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-950">
                Tambah Akun Admin Guru
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Masukkan Firebase UID rekan guru (tampil di halaman Admin Guru saat mereka login
                dengan Google) untuk memberikan hak input soal berjenjang.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="grant-name" className="block text-xs font-medium text-slate-700">
                Nama Guru
              </label>
              <input
                id="grant-name"
                type="text"
                maxLength={120}
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Contoh: Ibu Siti Aminah, S.Pd."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="grant-uid" className="block text-xs font-medium text-slate-700">
                Firebase UID Guru
              </label>
              <input
                id="grant-uid"
                type="text"
                maxLength={128}
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Tempel UID akun guru..."
                className="w-full px-3.5 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>

            {adminActionError && (
              <p role="alert" className="text-xs text-red-700">
                {adminActionError}
              </p>
            )}

            <button
              type="submit"
              disabled={adminActionBusy}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{adminActionBusy ? "Menyimpan..." : "Berikan Akses Admin Guru"}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-950">
              Daftar Guru Terotorisasi
            </h2>

            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">
                    {user.displayName || "Admin Utama"} (Anda)
                  </p>
                  <p className="text-xs text-slate-500">{user.email} · Admin Guru Utama</p>
                </div>
                <span className="text-xs font-medium text-emerald-700">Aktif Permanen</span>
              </div>

              {adminUsers.length === 0 ? (
                <p className="py-6 text-xs text-slate-500">
                  Belum ada guru tambahan yang didaftarkan.
                </p>
              ) : (
                adminUsers.map((adm) => (
                  <div key={adm.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-950 truncate">{adm.displayName}</p>
                      <p className="text-xs font-mono text-slate-500 truncate">{adm.uid}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeAdmin(adm.uid)}
                      className="text-xs font-medium text-red-700 hover:text-red-800 cursor-pointer shrink-0"
                    >
                      Cabut Akses
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
