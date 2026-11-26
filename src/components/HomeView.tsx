import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { ExamConfig, ExamPreset } from "../types/exam";
import { PakAsariAvatar } from "./PakAsariAvatar";

interface HomeViewProps {
  presets: ExamPreset[];
  studentName: string;
  studentClass: string;
  selectedPresetId: string;
  onSelectPresetId: (id: string) => void;
  onUpdateStudent: (name: string, studentClass: string) => void;
  onStartExam: (config: ExamConfig, preset?: ExamPreset) => void;
  onOpenAdmin: () => void;
  isStarting: boolean;
  startError: string | null;
  namePromptHint: string | null;
  onClearNamePromptHint: () => void;
}

export function HomeView({
  presets,
  studentName,
  studentClass,
  selectedPresetId,
  onSelectPresetId,
  onUpdateStudent,
  onStartExam,
  onOpenAdmin,
  isStarting,
  startError,
  namePromptHint,
  onClearNamePromptHint,
}: HomeViewProps) {
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const found = presets.find((p) => p.id === selectedPresetId);
    if (!found && presets[0]) {
      onSelectPresetId(presets[0].id);
    }
  }, [presets, selectedPresetId, onSelectPresetId]);

  const selectedPreset = presets.find((p) => p.id === selectedPresetId) ?? presets[0];

  const launchPreset = (preset: ExamPreset) => {
    if (!studentName.trim()) {
      setFormError("Mohon tulis nama lengkapmu terlebih dahulu agar Pak Asari dapat menyapamu.");
      const input = document.getElementById("home-student-name");
      if (input) {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
        (input as HTMLInputElement).focus();
      }
      return;
    }
    setFormError(null);
    onClearNamePromptHint();
    onStartExam(
      {
        presetId: preset.id,
        examAuthorId: preset.authorId || "system",
        studentName: studentName.trim(),
        studentClass: studentClass.trim(),
        subject: preset.subject,
        topic: preset.topic,
        educationLevel: preset.educationLevel,
        totalStages: preset.totalStages,
        personaStyle: preset.personaStyle,
        focusNotes: preset.focusNotes,
        initialQuestion: preset.initialQuestion,
      },
      preset
    );
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPreset) return;
    launchPreset(selectedPreset);
  };

  return (
    <div className="bg-gradient-to-b from-sky-50/70 via-[#F8FAFC] to-indigo-50/40 min-h-[calc(100dvh-3.25rem)]">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-8 lg:py-10 space-y-6 sm:space-y-8">
        {/* Mobile-First Streamlined Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4 sm:space-y-6">
            {/* Compact Mobile Header with Pak Asari Photo */}
            <div className="flex items-center gap-3.5 lg:hidden bg-white border border-indigo-100 rounded-2xl p-3.5 shadow-2xs">
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-sky-500 via-indigo-500 to-teal-400 shrink-0">
                <PakAsariAvatar size="lg" className="rounded-full border-2 border-white" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-indigo-700 truncate">
                  Pendidikan Pancasila · SMP
                </p>
                <h1 className="text-base font-bold tracking-tight text-slate-950 leading-snug">
                  Ujian Berjenjang bersama Pak Asari
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {selectedPreset ? `${selectedPreset.totalStages} tahap terhubung · ` : ""}
                  Nilai &gt; 60 Tuntas
                </p>
              </div>
            </div>

            {/* Desktop Editorial Heading */}
            <div className="hidden lg:block space-y-3">
              <p className="text-xs font-semibold text-indigo-700">
                Pendidikan Pancasila · SMP · Pak Asari, Guru Penguji
              </p>
              <h1
                className="text-3xl xl:text-4xl font-bold tracking-tight text-slate-950 leading-[1.15] max-w-xl"
                style={{ textWrap: "balance" }}
              >
                Ujian bertingkat Pendidikan Pancasila bersama Pak Asari.
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Satu soal fokus per tahap dalam 25 pertanyaan berjenjang—mulai dari penerapan
                Pancasila sehari-hari hingga sila pertama dan ibadah sesuai agamamu.
              </p>
            </div>

            {/* Quick-Start Exam Form (Immediately Above the Fold on Mobile!) */}
            <form
              onSubmit={handleQuickSubmit}
              className="bg-white border border-indigo-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 relative overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-indigo-500 to-teal-500"
              />

              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2.5 pt-0.5">
                <h2 className="text-base sm:text-lg font-semibold text-slate-950">
                  Masuk Ruang Ujian
                </h2>
                <span className="text-xs text-slate-500">Isi nama lalu mulai</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label
                    htmlFor="home-student-name"
                    className="block text-xs sm:text-sm font-medium text-slate-700"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="home-student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => {
                      onUpdateStudent(e.target.value, studentClass);
                      if (formError) setFormError(null);
                      if (namePromptHint) onClearNamePromptHint();
                    }}
                    placeholder="Contoh: Nadya Rahmawati"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="home-student-class"
                    className="block text-xs sm:text-sm font-medium text-slate-700"
                  >
                    Kelas <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <input
                    id="home-student-class"
                    type="text"
                    value={studentClass}
                    onChange={(e) => onUpdateStudent(studentName, e.target.value)}
                    placeholder="Contoh: 7A, 7B, atau 7C"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-8 space-y-1">
                  <label
                    htmlFor="home-preset-select"
                    className="block text-xs sm:text-sm font-medium text-slate-700"
                  >
                    Materi Ujian
                  </label>
                  <select
                    id="home-preset-select"
                    value={selectedPresetId}
                    onChange={(e) => onSelectPresetId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:border-indigo-600 focus:outline-none transition-colors cursor-pointer"
                  >
                    {presets.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.source === "firebase" ? "[Soal Guru] " : ""}
                        {preset.educationLevel} — {preset.topic}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <span className="block text-xs sm:text-sm font-medium text-slate-700">
                    Jumlah Soal
                  </span>
                  <div className="min-h-[44px] flex items-center px-3.5 py-2 text-sm font-semibold text-indigo-800 bg-indigo-50/70 border border-indigo-200/80 rounded-xl tabular-nums">
                    {selectedPreset ? `${selectedPreset.totalStages} Tahap` : "25 Tahap"}
                  </div>
                </div>
              </div>

              {selectedPreset && (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Ketuntasan:{" "}
                  <strong className="text-emerald-700">Nilai &gt; 60 (Tuntas)</strong> bila
                  mengamalkan dan konsisten ·{" "}
                  <strong className="text-rose-700">Nilai ≤ 50 (Tidak Tuntas)</strong> bila tidak
                  sesuai.
                </p>
              )}

              {(formError || startError || namePromptHint) && (
                <div
                  role="alert"
                  className="text-xs sm:text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                >
                  {formError || startError || namePromptHint}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isStarting}
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:from-blue-700 hover:via-indigo-700 hover:to-teal-700 active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{isStarting ? "Membuka Ruang Ujian..." : "Mulai Ujian Sekarang"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[40px] inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs sm:text-sm font-medium text-indigo-700 hover:text-indigo-900 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Masuk Admin Guru</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Pak Asari Photo Showcase (Desktop) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col">
            <div className="bg-white border border-indigo-100 rounded-2xl overflow-hidden shadow-sm flex flex-col h-full">
              <div className="relative flex-1 min-h-[340px] bg-slate-100 overflow-hidden">
                <PakAsariAvatar size="hero" className="rounded-none" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-indigo-950/90 via-indigo-950/45 to-transparent p-5 pt-16 text-white">
                  <p className="text-xs font-medium text-sky-200">
                    Penguji Pendidikan Pancasila Berjenjang
                  </p>
                  <p
                    className="text-lg font-semibold mt-0.5"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Pak Asari, Guru Penguji
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200/80 pt-4 pb-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>Ruang Asari · Pendidikan Pancasila SMP</span>
          </div>
          <span>Didukung Firebase &amp; Portal Admin Guru</span>
        </footer>
      </div>
    </div>
  );
}
