import { User } from "firebase/auth";
import { ArrowRight, Cloud, FileText, Trash2 } from "lucide-react";
import { CompletedExamRecord } from "../types/exam";
import { formatDuration } from "../data/presets";

interface HistoryViewProps {
  user: User | null;
  isAdmin: boolean;
  records: CompletedExamRecord[];
  onSignInGoogle: () => Promise<void>;
  onOpenReport: (record: CompletedExamRecord) => void;
  onDeleteRecord: (record: CompletedExamRecord) => void;
  onStartNew: () => void;
}

export function HistoryView({
  user,
  isAdmin,
  records,
  onSignInGoogle,
  onOpenReport,
  onDeleteRecord,
  onStartNew,
}: HistoryViewProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Riwayat Ujian &amp; Rapor
          </h1>
          <p className="text-sm text-slate-600">
            {user
              ? `Tersinkronisasi dengan database Firebase untuk akun ${user.displayName || user.email}.`
              : "Masuk dengan akun Google agar rapor ujian tersimpan aman di Firebase dan dapat dipantau Admin Guru."}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-blue-700" />
              <span>Masuk Google (Sinkron Firebase)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Mulai Ujian Baru</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Belum Ada Riwayat Ujian
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Selesaikan satu sesi ujian essai berjenjang bersama Pak Asari untuk melihat rapor
              nilai dan transkrip benang merah di sini.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            <span>Pilih Paket Ujian</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-5">Topik &amp; Mata Pelajaran</th>
                  <th className="py-3.5 px-4">Peserta</th>
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4 text-right">Tahap</th>
                  <th className="py-3.5 px-4 text-right">Durasi</th>
                  <th className="py-3.5 px-4 text-right">Nilai</th>
                  <th className="py-3.5 px-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((rec) => {
                  const dateLabel = new Date(rec.completedAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  });

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-4 px-5">
                        <p className="font-semibold text-slate-950">{rec.config.topic}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {rec.config.subject} · {rec.config.educationLevel}
                          {rec.source === "firebase" ? " · Tersimpan di Firebase" : " · Lokal"}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <p className="text-slate-900 font-medium">{rec.config.studentName}</p>
                        {rec.config.studentClass && (
                          <p className="text-xs text-slate-500">{rec.config.studentClass}</p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {dateLabel}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {rec.turns.length}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {formatDuration(rec.durationSeconds)}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <span className="font-mono font-semibold text-slate-950 tabular-nums">
                          {rec.report.overallScore}
                        </span>
                        <span className="text-xs text-slate-500 ml-1.5">
                          · {rec.report.predicate}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenReport(rec)}
                            className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                          >
                            Buka Rapor
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(rec)}
                              aria-label={`Hapus riwayat ${rec.config.topic}`}
                              className="text-slate-400 hover:text-red-600 transition-colors p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
