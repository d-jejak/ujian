import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  LayoutGrid,
  Link2,
  LogOut,
  MessageCircle,
  RotateCcw,
  Send,
} from "lucide-react";
import { ExamConfig, ExamTurn } from "../types/exam";
import { countWords, formatDuration } from "../data/presets";
import { PakAsariAvatar } from "./PakAsariAvatar";

const EASE_OUT_SMOOTH = [0.16, 1, 0.3, 1] as const;

interface ActiveExamViewProps {
  config: ExamConfig;
  turns: ExamTurn[];
  elapsedSeconds: number;
  isStarting: boolean;
  startError: string | null;
  isSubmitting: boolean;
  isClarifying: boolean;
  submitError: string | null;
  pendingAnswerText: string | null;
  onRetryStart: () => void;
  onSubmitAnswer: (answer: string) => void;
  onRequestClarification: () => void;
  onExitExam: () => void;
}

interface StageTheme {
  headerGradient: string;
  accentBar: string;
  buttonGradient: string;
  questionBorder: string;
  questionTint: string;
  stageText: string;
  nodeBg: string;
  studentBubble: string;
  bridgeBg: string;
  bridgeBorder: string;
  bridgeText: string;
}

const STAGE_THEMES: StageTheme[] = [
  {
    headerGradient: "from-sky-600 via-blue-600 to-indigo-600",
    accentBar: "from-sky-400 via-blue-500 to-indigo-500",
    buttonGradient: "from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800",
    questionBorder: "border-sky-200",
    questionTint: "bg-sky-50/70",
    stageText: "text-sky-700",
    nodeBg: "bg-sky-600",
    studentBubble: "from-sky-600 to-blue-700",
    bridgeBg: "bg-sky-50/90",
    bridgeBorder: "border-sky-200",
    bridgeText: "text-sky-900",
  },
  {
    headerGradient: "from-indigo-600 via-violet-600 to-purple-600",
    accentBar: "from-indigo-400 via-violet-500 to-purple-500",
    buttonGradient: "from-indigo-600 to-violet-700 hover:from-indigo-700 hover:to-violet-800",
    questionBorder: "border-violet-200",
    questionTint: "bg-violet-50/70",
    stageText: "text-violet-700",
    nodeBg: "bg-violet-600",
    studentBubble: "from-indigo-600 to-violet-700",
    bridgeBg: "bg-violet-50/90",
    bridgeBorder: "border-violet-200",
    bridgeText: "text-violet-900",
  },
  {
    headerGradient: "from-teal-600 via-emerald-600 to-cyan-600",
    accentBar: "from-teal-400 via-emerald-500 to-cyan-500",
    buttonGradient: "from-teal-600 to-emerald-700 hover:from-teal-700 hover:to-emerald-800",
    questionBorder: "border-teal-200",
    questionTint: "bg-teal-50/70",
    stageText: "text-teal-700",
    nodeBg: "bg-teal-600",
    studentBubble: "from-teal-600 to-emerald-700",
    bridgeBg: "bg-teal-50/90",
    bridgeBorder: "border-teal-200",
    bridgeText: "text-teal-900",
  },
  {
    headerGradient: "from-amber-500 via-orange-500 to-rose-500",
    accentBar: "from-amber-400 via-orange-500 to-rose-500",
    buttonGradient: "from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700",
    questionBorder: "border-amber-200",
    questionTint: "bg-amber-50/70",
    stageText: "text-amber-800",
    nodeBg: "bg-amber-600",
    studentBubble: "from-amber-600 to-orange-600",
    bridgeBg: "bg-amber-50/90",
    bridgeBorder: "border-amber-200",
    bridgeText: "text-amber-950",
  },
  {
    headerGradient: "from-rose-600 via-pink-600 to-fuchsia-600",
    accentBar: "from-rose-400 via-pink-500 to-fuchsia-500",
    buttonGradient: "from-rose-600 to-pink-700 hover:from-rose-700 hover:to-pink-800",
    questionBorder: "border-rose-200",
    questionTint: "bg-rose-50/70",
    stageText: "text-rose-700",
    nodeBg: "bg-rose-600",
    studentBubble: "from-rose-600 to-pink-700",
    bridgeBg: "bg-rose-50/90",
    bridgeBorder: "border-rose-200",
    bridgeText: "text-rose-950",
  },
];

function getStageTheme(stageNumber: number): StageTheme {
  const index = (Math.max(1, stageNumber) - 1) % STAGE_THEMES.length;
  return STAGE_THEMES[index];
}

export function ActiveExamView({
  config,
  turns,
  elapsedSeconds,
  isStarting,
  startError,
  isSubmitting,
  isClarifying,
  submitError,
  pendingAnswerText,
  onRetryStart,
  onSubmitAnswer,
  onRequestClarification,
  onExitExam,
}: ActiveExamViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [draft, setDraft] = useState("");
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [expandedHistoryStage, setExpandedHistoryStage] = useState<number | null>(null);
  const [showMobileProgress, setShowMobileProgress] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const stageBottomRef = useRef<HTMLDivElement | null>(null);

  const currentTurn = turns[turns.length - 1];
  const completedTurns = turns.length > 0 ? turns.slice(0, -1) : [];
  const stageNumbers = Array.from({ length: config.totalStages }, (_, idx) => idx + 1);
  const wordCount = countWords(draft);
  const activeStageNumber = currentTurn?.stageNumber ?? 1;
  const isFinalStage = currentTurn?.stageNumber === config.totalStages;
  const theme = getStageTheme(activeStageNumber);
  const progressPercent = Math.round((completedTurns.length / config.totalStages) * 100);

  // Smooth fade-in slide-up preset for Pak Asari messages
  const messageEnter = (delay = 0, distance = 16) => ({
    initial: { opacity: 0, y: shouldReduceMotion ? 0 : distance },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: shouldReduceMotion ? 0.01 : 0.34,
      delay: shouldReduceMotion ? 0 : delay,
      ease: EASE_OUT_SMOOTH,
    },
  });

  // Reset composer cleanly whenever a new stage arrives (avoid forcing mobile keyboard jump)
  useEffect(() => {
    if (!currentTurn) return;
    setDraft("");
    setValidationMsg(null);
    if (window.innerWidth >= 1024) {
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [currentTurn?.stageNumber]);

  // Smooth scroll chat viewport on new message, submission, or clarification
  useEffect(() => {
    stageBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [currentTurn?.stageNumber, pendingAnswerText, currentTurn?.clarification, isSubmitting, isStarting]);

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setValidationMsg("Tuliskan jawabanmu terlebih dahulu sebelum mengirim ke Pak Asari.");
      return;
    }
    setValidationMsg(null);
    onSubmitAnswer(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isSubmitting) {
      e.preventDefault();
      handleSend();
    }
  };

  const renderProgressGrid = () => (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">Kemajuan Ujian</span>
          <span className="font-mono font-bold text-indigo-700 tabular-nums">
            {completedTurns.length}/{config.totalStages} ({progressPercent}%)
          </span>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden p-0.5">
          <motion.div
            className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 rounded-full"
            initial={{ width: "8%" }}
            animate={{ width: `${Math.max(8, progressPercent)}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
      </div>

      <div
        className={config.totalStages > 12 ? "grid grid-cols-5 gap-1.5 sm:gap-2" : "grid grid-cols-3 gap-2.5"}
        role="list"
        aria-label="Urutan angka tahap ujian"
      >
        {stageNumbers.map((stageNum) => {
          const finishedTurn = completedTurns.find((t) => t.stageNumber === stageNum);
          const isCurrent = activeStageNumber === stageNum;
          const isExpanded = expandedHistoryStage === stageNum;
          const nodeTheme = getStageTheme(stageNum);
          const isCompactGrid = config.totalStages > 12;

          return (
            <motion.button
              key={stageNum}
              type="button"
              role="listitem"
              disabled={!finishedTurn}
              onClick={() => {
                if (!finishedTurn) return;
                setExpandedHistoryStage(isExpanded ? null : stageNum);
              }}
              initial={false}
              animate={isCurrent && !shouldReduceMotion ? { scale: [1, 1.05, 1] } : { scale: 1 }}
              transition={
                isCurrent && !shouldReduceMotion
                  ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
                  : { type: "spring", stiffness: 320, damping: 24 }
              }
              className={`relative ${
                isCompactGrid ? "h-10 sm:h-11 rounded-xl text-xs" : "h-12 sm:h-14 rounded-2xl text-sm sm:text-base"
              } border flex items-center justify-center font-mono font-bold tabular-nums transition-colors ${
                finishedTurn
                  ? isExpanded
                    ? "bg-emerald-600 border-emerald-700 text-white shadow-sm cursor-pointer"
                    : "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  : isCurrent
                    ? `${nodeTheme.nodeBg} border-transparent text-white shadow-md ring-2 sm:ring-4 ring-indigo-100 cursor-default`
                    : "bg-slate-50 border-slate-200 text-slate-400 cursor-default"
              }`}
              aria-label={`Tahap ${stageNum} ${
                finishedTurn ? "selesai" : isCurrent ? "aktif" : "belum dibuka"
              }`}
            >
              {finishedTurn ? (
                <span className="inline-flex items-center gap-0.5">
                  <span>{stageNum}</span>
                  <Check className={isCompactGrid ? "w-3 h-3 stroke-[3]" : "w-3.5 h-3.5 stroke-[3]"} />
                </span>
              ) : (
                <span>{stageNum}</span>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span>Selesai</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${theme.nodeBg}`} aria-hidden="true" />
          <span>Aktif</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-slate-200 border border-slate-300" aria-hidden="true" />
          <span>Berikutnya</span>
        </span>
      </div>

      <AnimatePresence>
        {expandedHistoryStage !== null &&
          (() => {
            const selectedTurn = completedTurns.find((t) => t.stageNumber === expandedHistoryStage);
            if (!selectedTurn) return null;
            return (
              <motion.div
                key={selectedTurn.stageNumber}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT_SMOOTH }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    Arsip Tahap {selectedTurn.stageNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedHistoryStage(null)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    <span>Tutup</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="pt-1.5 border-t border-slate-200/80">
                  <p className="font-semibold text-slate-700">Jawabanmu:</p>
                  <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-wrap">
                    {selectedTurn.studentAnswer}
                  </p>
                </div>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {completedTurns.length > 0 && expandedHistoryStage === null && (
        <button
          type="button"
          onClick={() =>
            setExpandedHistoryStage(completedTurns[completedTurns.length - 1].stageNumber)
          }
          className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
        >
          <span>Klik angka hijau untuk melihat jawaban sebelumnya</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-[calc(100dvh-3.25rem)] bg-gradient-to-br from-sky-50 via-indigo-50/60 to-amber-50/40">
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 lg:py-6">
        {/* Compact Mobile-First Session Header Strip */}
        <div
          className={`bg-gradient-to-r ${theme.headerGradient} text-white rounded-xl sm:rounded-2xl px-3 py-2.5 sm:px-5 sm:py-3.5 mb-2.5 sm:mb-5 shadow-sm flex items-center justify-between gap-2.5`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="lg:hidden p-0.5 rounded-full bg-white/30 shrink-0">
              <PakAsariAvatar size="sm" className="border border-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-white/90 truncate">
                <span className="font-semibold text-white truncate">Pak Asari</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {config.studentName}
                  {config.studentClass ? ` (${config.studentClass})` : ""}
                </span>
              </div>
              <p className="text-xs sm:text-base font-bold text-white truncate">
                <span className="sm:hidden tabular-nums">
                  Tahap {activeStageNumber} dari {config.totalStages}
                </span>
                <span className="hidden sm:inline">{config.topic}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block bg-white/15 backdrop-blur-xs rounded-xl px-3 py-1.5 text-right">
              <p className="text-[10px] text-white/80 leading-tight">Tahap</p>
              <p className="text-xs font-bold text-white font-mono tabular-nums">
                {activeStageNumber}/{config.totalStages}
              </p>
            </div>

            <div className="bg-white/15 backdrop-blur-xs rounded-lg sm:rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1 text-xs sm:text-sm font-mono font-semibold text-white tabular-nums">
              <Clock className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span>{formatDuration(elapsedSeconds)}</span>
            </div>

            {/* Mobile Collapsible Progress Grid Toggle */}
            <button
              type="button"
              onClick={() => setShowMobileProgress((prev) => !prev)}
              aria-expanded={showMobileProgress}
              aria-label="Lihat progres nomor soal"
              className={`lg:hidden inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                showMobileProgress
                  ? "bg-white text-indigo-700"
                  : "bg-white/15 hover:bg-white/25 text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">
                {activeStageNumber}/{config.totalStages}
              </span>
            </button>

            {!confirmExit ? (
              <button
                type="button"
                onClick={() => setConfirmExit(true)}
                aria-label="Keluar ujian"
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 rounded-lg sm:rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-white rounded-lg sm:rounded-xl px-2 py-1">
                <button
                  type="button"
                  onClick={onExitExam}
                  className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer whitespace-nowrap"
                >
                  Akhiri
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExit(false)}
                  className="px-1.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Slim Mobile Progress Bar & Optional Collapsible Number Drawer */}
        <div className="lg:hidden mb-2.5 space-y-2">
          <div className="h-1.5 bg-white/80 border border-slate-200/70 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 rounded-full"
              initial={{ width: "6%" }}
              animate={{ width: `${Math.max(6, progressPercent)}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
          </div>

          <AnimatePresence initial={false}>
            {showMobileProgress && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT_SMOOTH }}
                className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm"
              >
                {renderProgressGrid()}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Main Responsive Exam Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT / MAIN ZONE: Single-Question Chat Stage with Pak Asari */}
          <section
            aria-label="Ruang obrolan ujian bersama Pak Asari"
            className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl shadow-sm flex flex-col overflow-hidden"
          >
            {/* Desktop Chat Partner Strip (Compact header already shows Pak Asari on Mobile) */}
            <div className="hidden lg:flex px-5 py-3.5 border-b border-slate-100 items-center justify-between gap-4 bg-gradient-to-r from-sky-50/80 via-white to-violet-50/70">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-0.5 rounded-full bg-gradient-to-tr from-sky-500 via-indigo-500 to-teal-400 shrink-0">
                  <PakAsariAvatar size="md" className="border-2 border-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-950 truncate">
                    Pak Asari · Guru Penguji
                  </p>
                  <p className={`text-xs font-medium truncate ${theme.stageText}`}>
                    {currentTurn
                      ? `Tahap ${currentTurn.stageNumber} dari ${config.totalStages} · Fokus 1 Soal Aktif`
                      : "Menyiapkan pertanyaan pertama untukmu..."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 shrink-0">
                <MessageCircle className={`w-4 h-4 ${theme.stageText}`} />
                <span className="tabular-nums">Soal #{activeStageNumber}</span>
              </div>
            </div>

            {/* Chat Conversation Canvas */}
            <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5 min-h-[280px] sm:min-h-[360px] flex-1 bg-gradient-to-b from-white via-sky-50/20 to-indigo-50/25">
              {/* Instant Welcome & Loading State with Smooth Fade-in Slide Up */}
              {!currentTurn && isStarting && (
                <motion.div {...messageEnter(0, 16)} className="py-2">
                  <div className="flex items-start gap-2.5 sm:gap-3.5">
                    <PakAsariAvatar size="sm" className="mt-1 ring-2 ring-sky-200" />
                    <div className="bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl rounded-tl-sm px-4 py-3.5 sm:px-5 sm:py-4 max-w-lg space-y-2.5">
                      <p className="text-sm font-semibold text-slate-900">
                        Halo {config.studentName}! Pak Asari sedang menyiapkan soal Tahap 1...
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Sebentar ya, Pak Asari merapikan pertanyaan{" "}
                        <strong className="text-indigo-800">{config.topic}</strong> untukmu.
                      </p>
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="inline-flex gap-1.5" aria-hidden="true">
                          <span className="w-2 h-2 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.25s]" />
                          <span className="w-2 h-2 rounded-full bg-violet-500 animate-bounce [animation-delay:-0.12s]" />
                          <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce" />
                        </span>
                        <span className="text-xs font-medium text-indigo-700">
                          Mengetik soal pembuka...
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Error State if Starting Failed */}
              {!currentTurn && !isStarting && startError && (
                <motion.div
                  {...messageEnter(0, 14)}
                  className="py-6 flex flex-col items-center text-center space-y-4"
                >
                  <PakAsariAvatar size="lg" className="rounded-full ring-2 ring-rose-200" />
                  <div className="space-y-1 max-w-md">
                    <p className="text-base font-bold text-slate-950">
                      Pak Asari Belum Berhasil Tersambung
                    </p>
                    <p className="text-xs sm:text-sm text-rose-700 leading-relaxed">{startError}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onRetryStart}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Coba Ulang</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExitExam}
                      className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                    >
                      Beranda
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Active Single-Question Chat Stream with Staggered Fade-In Slide Up */}
              {currentTurn && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentTurn.stageNumber}
                    initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -10 }}
                    transition={{
                      duration: shouldReduceMotion ? 0.01 : 0.24,
                      ease: EASE_OUT_SMOOTH,
                    }}
                    className="space-y-3.5 sm:space-y-4"
                  >
                    {/* Connection Ribbon for Stage 2+ */}
                    {currentTurn.connectionSummary && (
                      <motion.div
                        {...messageEnter(0, 12)}
                        className={`flex items-start gap-2 text-xs ${theme.bridgeBg} border ${theme.bridgeBorder} ${theme.bridgeText} rounded-xl px-3.5 py-2.5`}
                      >
                        <Link2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <div className="leading-relaxed">
                          <span className="font-bold">
                            Lanjutan Tahap {currentTurn.stageNumber - 1}:
                          </span>{" "}
                          <span>{currentTurn.connectionSummary}</span>
                        </div>
                      </motion.div>
                    )}

                    {/* Pak Asari Chat Message Group */}
                    <div className="flex items-start gap-2.5 sm:gap-3.5">
                      <PakAsariAvatar
                        size="sm"
                        className="mt-1 hidden sm:block ring-2 ring-indigo-200"
                      />

                      <div className="flex-1 min-w-0 space-y-3 sm:space-y-3.5">
                        {/* 1. Warm Conversational Intro / Bridge Bubble (Fade-in Slide Up) */}
                        <motion.div
                          key={`intro-${currentTurn.stageNumber}`}
                          {...messageEnter(0.04, 18)}
                          className="bg-gradient-to-br from-sky-50 via-white to-indigo-50/70 border border-sky-200/80 rounded-2xl rounded-tl-sm px-4 py-3 sm:px-5 sm:py-3.5 text-sm sm:text-[15px] text-slate-800 leading-relaxed shadow-2xs"
                        >
                          {currentTurn.pakAsariIntro}
                        </motion.div>

                        {/* 2. Single Active Question Card (Staggered Fade-in Slide Up) */}
                        <motion.div
                          key={`question-${currentTurn.stageNumber}`}
                          {...messageEnter(0.14, 20)}
                          className={`bg-white border ${theme.questionBorder} rounded-2xl rounded-tl-sm overflow-hidden shadow-sm`}
                        >
                          <div
                            className={`h-1 bg-gradient-to-r ${theme.accentBar}`}
                            aria-hidden="true"
                          />

                          <div className="p-4 sm:p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className={`font-bold ${theme.stageText} tabular-nums`}>
                                Pertanyaan Tahap {currentTurn.stageNumber}
                              </span>
                              <span className="text-slate-400">1 soal fokus</span>
                            </div>

                            <p
                              className="text-base sm:text-xl font-semibold text-slate-950 leading-relaxed"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {currentTurn.question}
                            </p>

                            <div
                              className={`${theme.questionTint} rounded-xl px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed`}
                            >
                              <span className="font-semibold text-slate-900">Arahan:</span>{" "}
                              {currentTurn.answerGuide}
                            </div>

                            {!currentTurn.clarification && !pendingAnswerText && (
                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  disabled={isClarifying || isSubmitting}
                                  onClick={onRequestClarification}
                                  className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {isClarifying
                                      ? "Pak Asari sedang mengetik penjelasan..."
                                      : "Kurang paham? Tanya Pak Asari"}
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        </motion.div>

                        {/* 3. Clarification Bubble from Pak Asari (Fade-in Slide Up) */}
                        {currentTurn.clarification && (
                          <motion.div
                            key={`clarify-${currentTurn.stageNumber}`}
                            {...messageEnter(0, 16)}
                            className="bg-amber-50 border border-amber-200 rounded-2xl rounded-tl-sm px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm text-slate-800 space-y-1"
                          >
                            <p className="text-xs font-bold text-amber-800">
                              Penjelasan dari Pak Asari
                            </p>
                            <p className="leading-relaxed">{currentTurn.clarification}</p>
                          </motion.div>
                        )}
                      </div>
                    </div>

                    {/* Student's Submitted Chat Bubble */}
                    {pendingAnswerText && (
                      <motion.div
                        initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: shouldReduceMotion ? 0.01 : 0.24,
                          ease: EASE_OUT_SMOOTH,
                        }}
                        className="flex justify-end"
                      >
                        <div
                          className={`max-w-[90%] sm:max-w-[85%] bg-gradient-to-br ${theme.studentBubble} text-white rounded-2xl rounded-tr-sm px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm space-y-1`}
                        >
                          <p className="text-[11px] sm:text-xs text-white/80 font-semibold">
                            {config.studentName} · Tahap {currentTurn.stageNumber}
                          </p>
                          <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap">
                            {pendingAnswerText}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {/* Pak Asari Thinking / Typing Bubble (Fade-in Slide Up) */}
                    {isSubmitting && (
                      <motion.div
                        {...messageEnter(0.05, 16)}
                        className="flex items-start gap-2.5 sm:gap-3.5"
                      >
                        <PakAsariAvatar
                          size="sm"
                          className="mt-0.5 hidden sm:block ring-2 ring-teal-200"
                        />
                        <div className="bg-gradient-to-r from-sky-50 via-violet-50 to-teal-50 border border-indigo-200/80 rounded-2xl rounded-tl-sm px-4 py-3 sm:px-5 sm:py-3.5 space-y-1.5 max-w-md">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex gap-1.5" aria-hidden="true">
                              <span className="w-2 h-2 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.24s]" />
                              <span className="w-2 h-2 rounded-full bg-violet-500 animate-bounce [animation-delay:-0.12s]" />
                              <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce" />
                            </span>
                            <span className="text-xs font-bold text-indigo-950">
                              Pak Asari sedang menelaah jawabanmu...
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {isFinalStage
                              ? "Menyusun rubrik penilaian dan rapor capaian lengkapmu."
                              : `Menyiapkan pertanyaan Tahap ${currentTurn.stageNumber + 1}.`}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    <div ref={stageBottomRef} />
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {/* Thumb-Friendly Sticky Mobile Chat Composer */}
            <div className="sticky bottom-0 z-20 lg:static border-t border-slate-200 bg-white/95 backdrop-blur-md lg:bg-gradient-to-r lg:from-slate-50 lg:via-sky-50/40 lg:to-indigo-50/40 p-3 sm:p-4 space-y-2.5">
              {(validationMsg || submitError) && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2"
                >
                  <span>{validationMsg || submitError}</span>
                  {submitError && draft.trim() && !isSubmitting && (
                    <button
                      type="button"
                      onClick={handleSend}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Kirim Ulang</span>
                    </button>
                  )}
                </div>
              )}

              <div className="bg-white border-2 border-slate-200 focus-within:border-indigo-500 rounded-2xl transition-colors overflow-hidden shadow-2xs">
                <label htmlFor="essay-answer-input" className="sr-only">
                  Tulis jawaban essai untuk Pak Asari
                </label>
                <textarea
                  id="essay-answer-input"
                  ref={textareaRef}
                  rows={3}
                  disabled={isSubmitting || isStarting || !currentTurn}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (validationMsg) setValidationMsg(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    currentTurn
                      ? `Tulis jawabanmu untuk Tahap ${currentTurn.stageNumber}...`
                      : "Menunggu pertanyaan pertama..."
                  }
                  className="w-full px-3.5 pt-3 pb-1.5 text-base sm:text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none sm:resize-y disabled:bg-slate-50 disabled:text-slate-400"
                />

                <div className="px-3 py-2 border-t border-slate-100 flex items-center justify-between gap-2 bg-white">
                  <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
                    <span className="font-mono font-semibold text-indigo-700 tabular-nums shrink-0">
                      {wordCount} kata
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline">
                      ·
                    </span>
                    <span className="hidden sm:inline truncate">Ctrl + Enter untuk kirim</span>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting || isStarting || !currentTurn || !draft.trim()}
                    onClick={handleSend}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r ${theme.buttonGradient} active:scale-[0.98] disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500 rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0`}
                  >
                    <span>
                      {isSubmitting
                        ? "Mengirim..."
                        : isFinalStage
                          ? "Lihat Rapor"
                          : "Kirim Jawaban"}
                    </span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT ZONE (Desktop Only — Mobile uses Collapsible Progress Drawer) */}
          <aside
            aria-label="Progres angka tahap ujian"
            className="hidden lg:block lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden"
          >
            <div
              className="h-1.5 bg-gradient-to-r from-sky-500 via-violet-500 via-emerald-500 to-rose-500"
              aria-hidden="true"
            />
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div>
                  <h2 className="text-base font-bold text-slate-950">Progres Tahap</h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {completedTurns.length} dari {config.totalStages} tahap selesai
                  </p>
                </div>

                <motion.div
                  key={activeStageNumber}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 360, damping: 22 }}
                  className={`w-11 h-11 rounded-2xl ${theme.nodeBg} text-white flex flex-col items-center justify-center shadow-sm shrink-0`}
                >
                  <span className="text-base font-mono font-extrabold leading-none tabular-nums">
                    {activeStageNumber}
                  </span>
                  <span className="text-[10px] font-mono text-white/80 leading-none mt-0.5 tabular-nums">
                    /{config.totalStages}
                  </span>
                </motion.div>
              </div>

              {renderProgressGrid()}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
