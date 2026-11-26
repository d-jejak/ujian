import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  BookOpenCheck,
  CheckCircle2,
  HeartHandshake,
  ImageDown,
  Link2,
} from "lucide-react";
import { CompletedExamRecord } from "../types/exam";
import { formatDuration } from "../data/presets";
import { PakAsariAvatar } from "./PakAsariAvatar";
import { AchievementBadge } from "./AchievementBadge";
import {
  detectStudentReligionFromTurns,
  downloadRaporCapaianPng,
  getAchievementBadge,
  getReligiousAdvice,
  loadPledgeTimestamp,
  savePledgeTimestamp,
} from "../lib/pancasilaReportUtils";

interface ReportViewProps {
  record: CompletedExamRecord;
  onBackToHistory: () => void;
}

function getScoreTierLabel(score: number): { label: string; barColor: string; textColor: string } {
  if (score >= 85) {
    return { label: "Tuntas — Sangat Baik", barColor: "bg-emerald-600", textColor: "text-emerald-700" };
  }
  if (score > 60) {
    return { label: "Tuntas — Baik", barColor: "bg-blue-700", textColor: "text-blue-700" };
  }
  return { label: "Tidak Tuntas", barColor: "bg-rose-600", textColor: "text-rose-700" };
}

export function ReportView({ record, onBackToHistory }: ReportViewProps) {
  const { config, turns, report, completedAt, durationSeconds } = record;
  const [pledgedAt, setPledgedAt] = useState<string | null>(() => loadPledgeTimestamp(record.id));
  const [downloadedPng, setDownloadedPng] = useState(false);

  useEffect(() => {
    setPledgedAt(loadPledgeTimestamp(record.id));
  }, [record.id]);

  const overallStyle = getScoreTierLabel(report.overallScore);
  const isTuntas =
    report.overallScore > 60 && !report.predicate.toLowerCase().includes("tidak tuntas");

  const formattedDate = useMemo(
    () =>
      new Date(completedAt).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [completedAt]
  );

  const durationLabel = formatDuration(durationSeconds);

  const studentReligion = useMemo(() => detectStudentReligionFromTurns(turns), [turns]);

  const religiousAdvice = useMemo(
    () => getReligiousAdvice(studentReligion, isTuntas, config.studentName),
    [studentReligion, isTuntas, config.studentName]
  );

  const badge = useMemo(
    () => getAchievementBadge(report.overallScore, isTuntas, Boolean(pledgedAt)),
    [report.overallScore, isTuntas, pledgedAt]
  );

  const formattedPledgeTime = useMemo(() => {
    if (!pledgedAt) return null;
    return new Date(pledgedAt).toLocaleString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [pledgedAt]);

  const handleConfirmPledge = () => {
    const savedIso = savePledgeTimestamp(record.id);
    setPledgedAt(savedIso);
  };

  const handleDownloadPng = () => {
    downloadRaporCapaianPng({
      record,
      badge,
      advice: religiousAdvice,
      isTuntas,
      pledgedAt,
      formattedDate,
    });
    setDownloadedPng(true);
    window.setTimeout(() => setDownloadedPng(false), 2400);
  };

  return (
    <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* Header & Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-blue-700">
            Rapor Capaian Pendidikan Pancasila · {formattedDate}
          </p>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-snug">
            {config.topic}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{config.studentName}</span>
            {config.studentClass && (
              <>
                <span aria-hidden="true">·</span>
                <span>{config.studentClass}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{config.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{config.educationLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Durasi {durationLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 active:scale-[0.99] rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <ImageDown className="w-4 h-4" />
            <span>{downloadedPng ? "Rapor PNG Tersimpan" : "Unduh Rapor (PNG)"}</span>
          </button>
        </div>
      </div>

      {/* Achievement Badge + Score Summary + Teacher Notes & Religious Advice */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch print-avoid-break">
        {/* Left Column: Ceremonial Achievement Badge & Score Summary */}
        <div
          className={`lg:col-span-4 bg-gradient-to-b ${badge.bgTintClass} border ${badge.borderClass} rounded-2xl p-6 flex flex-col justify-between gap-5`}
        >
          <div className="space-y-4">
            <AchievementBadge
              badge={badge}
              score={report.overallScore}
              studentName={config.studentName}
            />

            <div
              className={`rounded-xl px-3.5 py-2.5 border text-xs leading-relaxed ${
                isTuntas
                  ? "bg-white/85 border-emerald-200 text-emerald-950"
                  : "bg-white/85 border-rose-200 text-rose-950"
              }`}
            >
              <p className="font-bold">
                {isTuntas ? "STATUS: TUNTAS (Nilai > 60)" : "STATUS: TIDAK TUNTAS (Nilai ≤ 50)"}
              </p>
              <p className="mt-0.5 text-slate-700">
                {isTuntas
                  ? "Disimpulkan sudah menerapkan nilai Pancasila dalam kehidupan sehari-hari secara konsisten."
                  : "Disimpulkan belum menerapkan nilai Pancasila secara konsisten dalam kehidupan sehari-hari."}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-200/80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Predikat</span>
              <span className={`font-semibold ${overallStyle.textColor}`}>
                {report.predicate}
              </span>
            </div>
            <div className="h-2 bg-white/90 rounded-full overflow-hidden border border-slate-200/60">
              <div
                className={`h-full ${overallStyle.barColor}`}
                style={{ width: `${report.overallScore}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              {turns.length} tahap pertanyaan berjenjang diselesaikan
            </p>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="no-print w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              <ImageDown className="w-4 h-4 text-indigo-700 shrink-0" />
              <span>Unduh Lencana &amp; Rapor PNG</span>
            </button>
          </div>
        </div>

        {/* Right Column: Pak Asari Notes, Religious Counsel & Pancasila Pledge */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
          {/* Teacher Closing Notes */}
          <div className="space-y-5">
            <div className="flex items-start gap-4">
              <PakAsariAvatar size="lg" />
              <div className="space-y-1.5 min-w-0">
                <p className="text-sm font-semibold text-slate-950">
                  Catatan Guru dari Pak Asari
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {report.closingMessage}
                </p>
              </div>
            </div>

            {/* Tailored Religious Counsel Card */}
            <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-sky-700 shrink-0" />
                <h2 className="text-sm font-semibold text-sky-950">{religiousAdvice.heading}</h2>
                <span aria-hidden="true" className="text-sky-300 text-xs">
                  ·
                </span>
                <span className="text-xs font-medium text-sky-800">
                  {religiousAdvice.religionLabel}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{religiousAdvice.advice}</p>
              <p className="text-xs italic text-sky-900/90 pt-1">{religiousAdvice.principleQuote}</p>
            </div>

            {/* Interactive Pancasila Commitment / Pledge */}
            <div className="pt-1">
              {!pledgedAt ? (
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-5 space-y-3.5 no-print">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-indigo-950">
                      {isTuntas
                        ? "Teguhkan Komitmen Penerapan Pancasila"
                        : "Siap Memulai Perubahan Baik Hari Ini?"}
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {isTuntas
                        ? "Klik tombol di bawah ini sebagai ikrar untuk terus menjaga ibadah dan mengamalkan nilai Pancasila setiap hari di rumah maupun di sekolah."
                        : "Jangan berkecil hati. Klik tombol ikrar di bawah ini untuk berjanji memperbaiki ibadah sesuai ajaran agamamu dan menerapkan Pancasila dalam kehidupan sehari-hari. Lencana Komitmen juga akan tercatat pada rapormu."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirmPledge}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl transition-colors cursor-pointer w-full sm:w-auto"
                  >
                    <HeartHandshake className="w-4 h-4 shrink-0" />
                    <span>
                      Janji Akan Berubah &amp; Menerapkan Pancasila dalam Kehidupan Sehari-hari
                    </span>
                  </button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 sm:p-5 space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-semibold text-indigo-950">
                        Janji Penerapan Pancasila Tercatat
                      </p>
                      <p className="text-xs text-indigo-900 leading-relaxed">
                        <span className="font-semibold">{config.studentName}</span> telah berjanji
                        akan berubah menjadi lebih baik dan menerapkan nilai-nilai Pancasila serta
                        ajaran agamanya dalam kehidupan sehari-hari.
                      </p>
                      <p className="text-xs text-slate-600">
                        Pak Asari bangga dengan tekad tulusmu. Mulailah dari langkah kecil hari ini
                        dan jadikan kebiasaan baik yang konsisten.
                        {formattedPledgeTime ? ` · Tercatat ${formattedPledgeTime}` : ""}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          {/* Strengths & Growth Areas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-emerald-800">Kekuatan Utama</p>
              <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                {report.strengths.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-amber-800">Saran Pendalaman</p>
              <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                {report.growthAreas.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Criteria Rubric Matrix */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 print-avoid-break">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-950">Matriks Rubrik Penilaian</h2>
          <p className="text-xs text-slate-500">
            Rincian objektif berdasarkan alur jawaban essai dari tahap pertama hingga akhir.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {report.rubricBreakdown.map((item) => {
            const tier = getScoreTierLabel(item.score);
            return (
              <div
                key={item.criterion}
                className="border-t border-slate-100 pt-4 space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{item.criterion}</h3>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs font-medium ${tier.textColor}`}>{tier.label}</span>
                    <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                      {item.score}
                    </span>
                  </div>
                </div>

                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full ${tier.barColor}`} style={{ width: `${item.score}%` }} />
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{item.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete Connected Q&A Transcript */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-950">
              Transkrip Benang Merah Ujian
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rekaman utuh bagaimana setiap pertanyaan Pak Asari terhubung dengan jawaban sebelumnya.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToHistory}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer no-print whitespace-nowrap"
          >
            Lihat Semua Riwayat
          </button>
        </div>

        <div className="space-y-4">
          {turns.map((turn) => (
            <article
              key={turn.stageNumber}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 print-avoid-break"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-blue-700 tabular-nums">
                    Tahap {turn.stageNumber}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-semibold text-slate-900">{turn.stageTitle}</span>
                </div>

                {turn.evaluation && (
                  <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums">
                    Skor Tahap: {turn.evaluation.score}/100
                  </span>
                )}
              </div>

              {turn.connectionSummary && (
                <div className="flex items-start gap-2 text-xs text-blue-800 bg-blue-50/70 rounded-lg px-3.5 py-2">
                  <Link2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>Benang merah: {turn.connectionSummary}</span>
                </div>
              )}

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">Pertanyaan Pak Asari</p>
                  <p className="text-slate-950 font-medium leading-relaxed">{turn.question}</p>
                </div>

                <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-4">
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    Jawaban {config.studentName}
                  </p>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {turn.studentAnswer}
                  </p>
                </div>

                {turn.evaluation && (
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    <span className="font-semibold text-slate-800">Evaluasi Pak Asari:</span>{" "}
                    {turn.evaluation.briefFeedback}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
