import { CompletedExamRecord, EducationLevel, ExamPreset } from "../types/exam";

export const PAK_ASARI_AVATAR_URL =
  "/assets/aistudio/595654675_3752532838382910_825453889531577852_n_35523d17.jpg";

export const STUDY_ROOM_IMAGE_URL =
  "/src/assets/images/ruang_ujian_hero_1795692840093.jpg";

export const PANCASILA_KELAS7_PRESET_ID = "pancasila-kelas7-sila1";

export const EDUCATION_LEVELS: EducationLevel[] = [
  "SMP Kelas 7",
  "SMP Kelas 8",
  "SMP Kelas 9",
  "SMP",
  "SMA / SMK",
  "Perguruan Tinggi",
  "Umum",
];

export const DEFAULT_EXAM_PRESETS: ExamPreset[] = [
  {
    id: PANCASILA_KELAS7_PRESET_ID,
    subject: "Pendidikan Pancasila",
    topic: "Pemahaman & Penerapan Nilai Pancasila dalam Kehidupan Sehari-hari",
    category: "Pendidikan Pancasila",
    educationLevel: "SMP Kelas 7",
    totalStages: 25,
    estimatedMinutes: 30,
    summary:
      "Ujian bertingkat 25 tahap yang saling terhubung: dimulai dari bunyi serta penerapan Sila ke-5, ke-4, ke-3, dan ke-2 dalam keseharian di rumah dan sekolah, dilanjutkan pendalaman Sila ke-1 hingga verifikasi ibadah sesuai agama masing-masing.",
    focusNotes:
      "Tahap 1-4: Sila ke-5 & penerapan keadilan sosial sehari-hari; Tahap 5-8: Sila ke-4 & praktik musyawarah; Tahap 9-12: Sila ke-3 & persatuan/gotong royong; Tahap 13-17: Sila ke-2 & adab/kemanusiaan sehari-hari; Tahap 18-25: Sila ke-1 (Ketuhanan Yang Maha Esa), penerapan ibadah harian sesuai agama masing-masing (Islam fokus sholat 5 waktu, nama sholat, waktu Ashar jam 3 sore, waktu Maghrib; agama lain disesuaikan), serta toleransi antarumat beragama. Penilaian adil dan proporsional terhadap seluruh 25 tahap.",
    personaStyle: "ramah",
  },
];

export const STAGE_LABELS = [
  { level: 1, title: "Tahap 1" },
  { level: 2, title: "Tahap 2" },
  { level: 3, title: "Tahap 3" },
  { level: 4, title: "Tahap 4" },
  { level: 5, title: "Tahap 5" },
  { level: 6, title: "Tahap 6" },
  { level: 7, title: "Tahap 7" },
  { level: 8, title: "Tahap 8" },
  { level: 9, title: "Tahap 9" },
  { level: 10, title: "Tahap 10" },
];

export function getStageRoadmap(
  totalStages: number,
  _presetId?: string
): { stageNumber: number; title: string }[] {
  const safeCount = Math.min(25, Math.max(3, Math.round(totalStages)));
  return Array.from({ length: safeCount }, (_, idx) => ({
    stageNumber: idx + 1,
    title: `Tahap ${idx + 1}`,
  }));
}

export const PERSONA_OPTIONS = [
  {
    value: "ramah" as const,
    label: "Ramah & Membimbing",
    desc: "Hangat, menenangkan, memberi apresiasi sebelum menggali lebih dalam.",
  },
  {
    value: "sokratik" as const,
    label: "Sokratik & Kritis",
    desc: "Tajam memancing refleksi dan menguji konsistensi logika jawaban.",
  },
  {
    value: "tegas" as const,
    label: "Tegas & Akademis",
    desc: "Formal, terstruktur, menuntut presisi konsep dan argumen ilmiah.",
  },
];

const HISTORY_KEY = "ruang_asari_exam_history_v1";

export function loadExamHistory(): CompletedExamRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveExamHistory(record: CompletedExamRecord): CompletedExamRecord[] {
  const existing = loadExamHistory();
  const updated = [record, ...existing.filter((item) => item.id !== record.id)];
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota failures
  }
  return updated;
}

export function deleteExamHistory(id: string): CompletedExamRecord[] {
  const updated = loadExamHistory().filter((item) => item.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}
