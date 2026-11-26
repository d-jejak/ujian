import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import {
  buildPancasila25Transition,
  buildResilientPancasilaReport,
  computePancasilaObjectiveSummary,
} from "./src/server/pancasilaCurriculum.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PRIMARY_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODEL = "gemini-4-hydrogen";
const PANCASILA_KELAS7_PRESET_ID = "pancasila-kelas7-sila1";

// Reusable singleton Gemini client
let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum tersedia di lingkungan server.");
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedClient;
}

function safeParseJson<T>(rawText: string | undefined): T {
  const text = (rawText ?? "").trim();
  if (!text) {
    throw new Error("Respons model kosong.");
  }
  const unfenced = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(unfenced) as T;
  } catch {
    const firstBrace = unfenced.indexOf("{");
    const lastBrace = unfenced.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Format JSON dari model tidak valid.");
  }
}

function clampScore(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function isNonRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("GEMINI_API_KEY") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("403")
  );
}

/**
 * Clean sequential Gemini request with bounded timeout and model failover.
 * Uses 1 request at a time (never burns quota with parallel waves),
 * switching to FALLBACK_MODEL only if PRIMARY_MODEL fails or stalls past 16s.
 */
async function generateStructuredJson<T>(params: {
  ai: GoogleGenAI;
  contents: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  validate?: (parsed: T) => boolean;
  preferHydrogenFirst?: boolean;
}): Promise<T> {
  const {
    ai,
    contents,
    systemInstruction,
    responseSchema,
    validate,
    preferHydrogenFirst = false,
  } = params;

  const runSingleAttempt = async (model: string, timeoutMs: number): Promise<T> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const config: Record<string, unknown> = {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema,
        abortSignal: controller.signal,
      };
      if (model === FALLBACK_MODEL) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });

      const parsed = safeParseJson<T>(response.text);
      if (validate && !validate(parsed)) {
        throw new Error("Field respons JSON tidak lengkap.");
      }
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  };

  const attempts: { model: string; timeoutMs: number; delayBeforeMs: number }[] = preferHydrogenFirst
    ? [
        { model: FALLBACK_MODEL, timeoutMs: 22000, delayBeforeMs: 0 },
        { model: PRIMARY_MODEL, timeoutMs: 18000, delayBeforeMs: 1000 },
        { model: FALLBACK_MODEL, timeoutMs: 22000, delayBeforeMs: 2000 },
      ]
    : [
        { model: PRIMARY_MODEL, timeoutMs: 16000, delayBeforeMs: 0 },
        { model: FALLBACK_MODEL, timeoutMs: 22000, delayBeforeMs: 1000 },
        { model: PRIMARY_MODEL, timeoutMs: 16000, delayBeforeMs: 2000 },
      ];

  let lastError: unknown;
  for (const step of attempts) {
    if (step.delayBeforeMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayBeforeMs));
    }
    try {
      return await runSingleAttempt(step.model, step.timeoutMs);
    } catch (err) {
      lastError = err;
      if (isNonRetryableError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

async function generatePlainTextSequential(params: {
  ai: GoogleGenAI;
  contents: string;
  systemInstruction: string;
}): Promise<string> {
  const { ai, contents, systemInstruction } = params;

  const runAttempt = async (model: string, timeoutMs: number): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const config: Record<string, unknown> = {
        systemInstruction,
        abortSignal: controller.signal,
      };
      if (model === FALLBACK_MODEL) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });
      const text = (response.text ?? "").trim();
      if (!text) throw new Error("Penjelasan kosong dari model.");
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await runAttempt(PRIMARY_MODEL, 14000);
  } catch (err) {
    if (isNonRetryableError(err)) throw err;
    await new Promise((r) => setTimeout(r, 1000));
    return await runAttempt(FALLBACK_MODEL, 20000);
  }
}

function getPersonaInstruction(style: string): string {
  switch (style) {
    case "tegas":
      return "Gaya bahasa tegas, terstruktur, akademis, santun, dan menuntut ketepatan argumen ilmiah.";
    case "sokratik":
      return "Gaya bahasa sokratik, analitis, gemar memancing pemikiran kritis dengan pertanyaan reflektif yang menantang asumsi siswa.";
    case "ramah":
    default:
      return "Gaya bahasa ramah, hangat, suportif, seperti guru senior yang akrab dan menenangkan namun tetap menjaga mutu akademis.";
  }
}

const STAGE_TIERS = [
  {
    level: 1,
    title: "Pemahaman Dasar",
    focus: "Menjelaskan konsep inti, definisi, atau gagasan utama dengan bahasa sendiri.",
  },
  {
    level: 2,
    title: "Koneksi & Penalaran",
    focus: "Menghubungkan jawaban pertama dengan sebab-akibat atau mekanisme yang lebih dalam.",
  },
  {
    level: 3,
    title: "Analisis & Aplikasi",
    focus: "Menerapkan gagasan yang sudah diuraikan siswa ke studi kasus atau situasi nyata.",
  },
  {
    level: 4,
    title: "Pendalaman Inti",
    focus: "Menggali praktik nyata dan makna mendalam dari konsep yang telah dijawab.",
  },
  {
    level: 5,
    title: "Konfirmasi Praktik",
    focus: "Memverifikasi konsistensi antara pemahaman teori dan kebiasaan sehari-hari.",
  },
  {
    level: 6,
    title: "Uji Ketepatan I",
    focus: "Menguji ketepatan pengetahuan faktual yang berkaitan dengan jawaban sebelumnya.",
  },
  {
    level: 7,
    title: "Uji Ketepatan II",
    focus: "Meminta rincian konkret yang menunjukkan penguasaan nyata peserta.",
  },
  {
    level: 8,
    title: "Verifikasi Konsistensi",
    focus: "Menguji konsistensi penerapan melalui situasi atau waktu spesifik.",
  },
  {
    level: 9,
    title: "Evaluasi Penerapan",
    focus: "Menutup verifikasi penerapan nilai dalam kehidupan sehari-hari secara menyeluruh.",
  },
  {
    level: 10,
    title: "Sintesis & Refleksi",
    focus: "Merangkai seluruh pembahasan menjadi simpulan utuh dan komitmen pribadi.",
  },
];

function getStageMeta(stageNumber: number, totalStages: number) {
  if (stageNumber === 1) return STAGE_TIERS[0];
  if (totalStages === 3 && stageNumber === 2) return STAGE_TIERS[2];
  if (totalStages === 3 && stageNumber === 3) return STAGE_TIERS[9];
  if (totalStages === 4) {
    const map = [STAGE_TIERS[0], STAGE_TIERS[1], STAGE_TIERS[4], STAGE_TIERS[9]];
    return map[stageNumber - 1] ?? STAGE_TIERS[1];
  }
  return STAGE_TIERS[Math.min(stageNumber - 1, STAGE_TIERS.length - 1)];
}

function isPancasilaKelas7Exam(config: { presetId?: string } | null | undefined): boolean {
  return config?.presetId === PANCASILA_KELAS7_PRESET_ID;
}

// 25-stage Pendidikan Pancasila SMP Kelas 7 curriculum & fair proportional
// rubric engine live in ./src/server/pancasilaCurriculum.ts.

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY")) {
    return {
      status: 500,
      message: "Kunci API Gemini belum terpasang di panel Settings > Secrets.",
    };
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Kunci API Gemini tidak valid atau tidak memiliki izin. Periksa panel Settings > Secrets.",
    };
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Batas kuota permintaan sementara tercapai. Tunggu beberapa detik lalu klik Kirim Ulang (atau gunakan API key berbayar di Settings > Secrets untuk kapasitas lebih besar).",
    };
  }
  if (
    raw.includes("503") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("AbortError") ||
    raw.includes("aborted")
  ) {
    return {
      status: 503,
      message: "Layanan AI sedang sibuk sementara. Silakan klik Kirim Ulang untuk melanjutkan.",
    };
  }
  return {
    status: 500,
    message: "Terjadi gangguan sementara saat memproses jawaban. Silakan klik Kirim Ulang.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // 1. Start Exam — Pak Asari greets the student and delivers Stage 1 question
  app.post("/api/exam/start", async (req, res) => {
    try {
      const {
        presetId,
        studentName,
        studentClass,
        subject,
        topic,
        educationLevel,
        totalStages,
        personaStyle,
        focusNotes,
        initialQuestion,
        teacherStages,
      } = req.body ?? {};

      if (!studentName || !subject || !topic) {
        res
          .status(400)
          .json({ error: "Nama peserta, mata pelajaran, dan topik ujian wajib diisi." });
        return;
      }

      const stagesCount = Math.min(25, Math.max(3, Number(totalStages) || 5));

      // Instant zero-latency Stage 1 for Pendidikan Pancasila Kelas 7 (25 tiered questions)
      if (presetId === PANCASILA_KELAS7_PRESET_ID) {
        const classLabel = studentClass ? ` dari kelas ${studentClass}` : "";
        res.json({
          stageNumber: 1,
          stageTitle: "Tahap 1",
          greeting: `Halo ${studentName}${classLabel}! Selamat datang di ruang ujian Pendidikan Pancasila bersama Pak Asari. Kita akan berbincang santai melalui ${stagesCount} tahap bertingkat yang saling terhubung—mulai dari pemahaman dan penerapan Pancasila sehari-hari hingga pendalaman sila pertama sesuai agamamu.`,
          question: "Sebagai pertanyaan pertama, bagaimana bunyi sila ke-5 dalam Pancasila?",
          answerGuide: "Tuliskan bunyi lengkap sila kelima Pancasila dengan tepat.",
        });
        return;
      }

      const stageMeta = getStageMeta(1, stagesCount);
      const stage1Blueprint = Array.isArray(teacherStages)
        ? teacherStages.find(
            (s: { stageNumber?: number; promptTemplate?: string }) =>
              Number(s.stageNumber) === 1 && s.promptTemplate?.trim()
          )
        : null;

      // Instant Stage 1 when Teacher Admin has authored Stage 1 in Firebase
      if (stage1Blueprint) {
        const classLabel = studentClass ? ` (${studentClass})` : "";
        res.json({
          stageNumber: 1,
          stageTitle: stage1Blueprint.stageTitle || stageMeta.title,
          greeting: `Halo ${studentName}${classLabel}! Selamat datang di ruang ujian ${subject} bersama Pak Asari. Mari kita mulai tahap pertama dari ${stagesCount} tahap soal berjenjang topik "${topic}". Jawablah dengan jujur dan jelas ya!`,
          question: stage1Blueprint.promptTemplate.trim(),
          answerGuide:
            stage1Blueprint.answerGuide?.trim() ||
            "Uraikan jawabanmu dengan jelas menggunakan kalimat yang runtut.",
        });
        return;
      }

      const ai = createGeminiClient();

      const systemInstruction = [
        "Anda adalah Pak Asari, Robot Guru penguji ujian essai online Pendidikan Pancasila berbahasa Indonesia.",
        getPersonaInstruction(personaStyle || "ramah"),
        "Tugas Anda adalah memulai sesi ujian essai berjenjang dengan nuansa percakapan tatap muka yang akrab, fokus, dan profesional.",
        "ATURAN PENTING:",
        "- Sapa peserta ujian dengan namanya secara hangat seperti guru yang sedang berbincang lewat obrolan.",
        "- Hanya berikan SATU pertanyaan essai untuk Tahap 1.",
        "- Semua keluaran WAJIB dalam bahasa Indonesia yang baik, alami, dan bebas karakter markdown berlebihan.",
      ].join("\n");

      const prompt = [
        `Nama Peserta: ${studentName}${studentClass ? ` (${studentClass})` : ""}`,
        `Mata Pelajaran: ${subject}`,
        `Topik Ujian: ${topic}`,
        `Jenjang Pendidikan: ${educationLevel || "SMP Kelas 7"}`,
        `Total Tahap Berjenjang: ${stagesCount} tahap`,
        `Tahap Saat Ini: Tahap 1 — ${stageMeta.title} (${stageMeta.focus})`,
        focusNotes ? `Kisi-kisi / Fokus Materi Guru: ${focusNotes}` : "",
        initialQuestion
          ? `Soal Pemantik dari Guru (gunakan sebagai pertanyaan Tahap 1): ${initialQuestion}`
          : "Rancang pertanyaan Tahap 1 yang memantik konsep inti agar bisa dikembangkan secara berjenjang pada tahap berikutnya.",
      ]
        .filter(Boolean)
        .join("\n");

      const parsed = await generateStructuredJson<{
        greeting: string;
        question: string;
        stageTitle: string;
        answerGuide: string;
      }>({
        ai,
        contents: prompt,
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            greeting: {
              type: Type.STRING,
              description:
                "Sapaan pembuka singkat (2-3 kalimat) dari Pak Asari kepada siswa sebelum masuk ke soal pertama.",
            },
            question: {
              type: Type.STRING,
              description: "Satu pertanyaan essai Tahap 1 yang jelas dan terarah.",
            },
            stageTitle: {
              type: Type.STRING,
              description: "Nama jenjang tahap 1.",
            },
            answerGuide: {
              type: Type.STRING,
              description:
                "Petunjuk singkat 1 kalimat agar siswa tahu aspek apa yang sebaiknya diuraikan (tanpa membocorkan jawaban).",
            },
          },
          required: ["greeting", "question", "stageTitle", "answerGuide"],
        },
        validate: (d) => Boolean(d?.greeting && d?.question),
      });

      res.json({
        stageNumber: 1,
        stageTitle: parsed.stageTitle || stageMeta.title,
        greeting: parsed.greeting,
        question: parsed.question,
        answerGuide: parsed.answerGuide || "Uraikan pemahamanmu dengan jelas dan runtut.",
      });
    } catch (err) {
      console.error("Error /api/exam/start:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Submit Answer & Advance to Next Connected Question OR Generate Final Evaluation Report
  app.post("/api/exam/next", async (req, res) => {
    try {
      const { config, history, currentStage, latestAnswer } = req.body ?? {};

      if (!config || !Array.isArray(history) || !latestAnswer?.trim()) {
        res.status(400).json({ error: "Data jawaban atau riwayat ujian tidak lengkap." });
        return;
      }

      const totalStages = Math.min(25, Math.max(3, Number(config.totalStages) || 5));
      const stageNow = Number(currentStage) || history.length;
      const isFinalStage = stageNow >= totalStages;
      const isPancasila7 = isPancasilaKelas7Exam(config);

      // Fixed-curriculum Pendidikan Pancasila Kelas 7 (Stages 1 -> 24):
      // Instant deterministic curriculum progression (<5ms, zero timeout, scales to 200+ students!)
      if (isPancasila7 && !isFinalStage) {
        const result = buildPancasila25Transition({
          studentName: String(config.studentName || "Siswa"),
          stageNow,
          latestAnswer: String(latestAnswer),
          history,
        });
        res.json(result);
        return;
      }

      const teacherStages = Array.isArray(config.teacherStages) ? config.teacherStages : [];
      const currentBlueprint = teacherStages.find(
        (s: { stageNumber?: number }) => Number(s.stageNumber) === stageNow
      );
      const ai = createGeminiClient();

      const transcriptText = history
        .map(
          (item: {
            stageNumber?: number;
            stageTitle?: string;
            question?: string;
            studentAnswer?: string;
          }) =>
            `[Tahap ${item.stageNumber ?? 1} — ${item.stageTitle ?? "Tahap"}]\nPertanyaan Pak Asari: ${item.question ?? ""}\nJawaban ${config.studentName}: ${item.studentAnswer ?? ""}`
        )
        .join("\n\n");

      if (!isFinalStage) {
        const nextStageNumber = stageNow + 1;
        const nextStageMeta = getStageMeta(nextStageNumber, totalStages);
        const nextBlueprint = teacherStages.find(
          (s: { stageNumber?: number; promptTemplate?: string }) =>
            Number(s.stageNumber) === nextStageNumber && s.promptTemplate?.trim()
        );

        const systemInstruction = [
          "Anda adalah Pak Asari, Robot Guru penguji ujian essai berjenjang Pendidikan Pancasila berbahasa Indonesia.",
          getPersonaInstruction(config.personaStyle || "ramah"),
          "MISI UTAMA ANDA:",
          "1. Baca dan nilai jawaban siswa pada tahap yang baru saja diselesaikan secara objektif.",
          "2. Susun SATU pertanyaan lanjutan untuk tahap berikutnya yang WAJIB TERHUBUNG LANGSUNG dengan isi jawaban siswa sebelumnya.",
          "3. Jika Admin Guru telah menyediakan Soal Resmi untuk tahap berikutnya, WAJIB pertahankan inti soal guru tersebut sambil merajutnya secara mulus dengan jawaban siswa sebelumnya.",
          "4. Tulis jembatan percakapan (pakAsariBridge) bergaya obrolan guru yang hangat, menyebut spesifik poin jawaban siswa barusan, lalu mengantar ke soal berikutnya.",
          "5. JANGAN memberikan lebih dari satu pertanyaan utama. Semua teks dalam bahasa Indonesia alami tanpa markdown bintang-bintang.",
        ].join("\n");

        const prompt = [
          `Peserta: ${config.studentName}`,
          `Mata Pelajaran: ${config.subject} | Topik: ${config.topic} | Jenjang: ${config.educationLevel}`,
          config.focusNotes ? `Fokus Materi Guru: ${config.focusNotes}` : "",
          currentBlueprint?.rubricFocus
            ? `Fokus Rubrik Penilaian Tahap ${stageNow} dari Guru: ${currentBlueprint.rubricFocus}`
            : "",
          "",
          "=== RIWAYAT PERCAKAPAN UJIAN SEJAUH INI ===",
          transcriptText,
          "",
          "=== TUGAS SEKARANG ===",
          `1. Nilai jawaban Tahap ${stageNow} di atas (skor 0-100, umpan balik ringkas 1-2 kalimat, dan intisari poin utama jawaban siswa).`,
          nextBlueprint
            ? [
                `2. Susun pertanyaan Tahap ${nextStageNumber} dari ${totalStages} (${nextBlueprint.stageTitle || nextStageMeta.title}) berdasarkan SOAL RESMI ADMIN GURU berikut sambil mengaitkannya langsung dengan jawaban Tahap ${stageNow}:`,
                `   - Inti Soal Guru Tahap ${nextStageNumber}: ${nextBlueprint.promptTemplate}`,
                nextBlueprint.connectionDirective
                  ? `   - Arahan Keterhubungan dari Guru: ${nextBlueprint.connectionDirective}`
                  : "",
                nextBlueprint.answerGuide
                  ? `   - Petunjuk Menjawab dari Guru: ${nextBlueprint.answerGuide}`
                  : "",
              ]
                .filter(Boolean)
                .join("\n")
            : `2. Buat pertanyaan lanjutan Tahap ${nextStageNumber} dari ${totalStages} dengan level "${nextStageMeta.title}" (${nextStageMeta.focus}) yang terhubung langsung dengan jawaban Tahap ${stageNow}.`,
        ]
          .filter(Boolean)
          .join("\n");

        const parsed = await generateStructuredJson<{
          previousScore: number;
          previousFeedback: string;
          keyPointExtracted: string;
          pakAsariBridge: string;
          connectionSummary: string;
          nextStageTitle: string;
          nextQuestion: string;
          nextAnswerGuide: string;
        }>({
          ai,
          contents: prompt,
          systemInstruction,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              previousScore: {
                type: Type.INTEGER,
                description:
                  "Skor objektif 0 sampai 100 untuk jawaban siswa pada tahap yang baru selesai.",
              },
              previousFeedback: {
                type: Type.STRING,
                description:
                  "Catatan singkat (1-2 kalimat) tentang ketepatan jawaban siswa pada tahap yang baru selesai.",
              },
              keyPointExtracted: {
                type: Type.STRING,
                description:
                  "Ringkasan 1 kalimat pendek tentang poin kunci dari jawaban siswa yang dipakai sebagai pijakan soal berikutnya.",
              },
              pakAsariBridge: {
                type: Type.STRING,
                description:
                  "Tanggapan percakapan hangat dari Pak Asari (2-3 kalimat) yang merujuk jawaban siswa barusan sebagai jembatan menuju soal berikutnya.",
              },
              connectionSummary: {
                type: Type.STRING,
                description:
                  "Label ringkas benang merah (maksimal 14 kata) menjelaskan kaitan soal baru dengan jawaban sebelumnya.",
              },
              nextStageTitle: {
                type: Type.STRING,
                description: `Nama jenjang tahap ${nextStageNumber}.`,
              },
              nextQuestion: {
                type: Type.STRING,
                description:
                  "Satu pertanyaan lanjutan yang jelas dan terhubung erat dengan jawaban sebelumnya.",
              },
              nextAnswerGuide: {
                type: Type.STRING,
                description:
                  "Petunjuk singkat 1 kalimat tanpa membocorkan kunci jawaban.",
              },
            },
            required: [
              "previousScore",
              "previousFeedback",
              "keyPointExtracted",
              "pakAsariBridge",
              "connectionSummary",
              "nextStageTitle",
              "nextQuestion",
              "nextAnswerGuide",
            ],
          },
          validate: (d) => Boolean(d?.nextQuestion && d?.pakAsariBridge),
        });

        res.json({
          isComplete: false,
          previousEvaluation: {
            score: clampScore(parsed.previousScore, 70),
            briefFeedback: parsed.previousFeedback || "Jawaban telah diterima dan dievaluasi.",
            keyPointExtracted: parsed.keyPointExtracted || "Poin utama jawaban siswa tercatat.",
          },
          nextStage: {
            stageNumber: nextStageNumber,
            stageTitle: parsed.nextStageTitle || nextStageMeta.title,
            pakAsariBridge: parsed.pakAsariBridge,
            connectionSummary: parsed.connectionSummary || `Lanjutan dari Tahap ${stageNow}`,
            question: parsed.nextQuestion,
            answerGuide: parsed.nextAnswerGuide || "Tuliskan jawabanmu dengan jelas dan jujur.",
          },
        });
        return;
      }

      // Final stage reached -> Compute mathematically fair objective baselines first,
      // then ask Gemini AI to craft personalized closing notes, religious counsel, & rubric notes!
      const objectiveSummary = isPancasila7
        ? computePancasilaObjectiveSummary(history, String(latestAnswer))
        : null;

      const systemInstruction = isPancasila7 && objectiveSummary
        ? [
            "Anda adalah Pak Asari, Robot Guru penguji Pendidikan Pancasila SMP Kelas 7 berbahasa Indonesia.",
            getPersonaInstruction(config.personaStyle || "ramah"),
            `Sesi ujian bertingkat ${totalStages} tahap telah selesai. Tugas Anda adalah menyusun Rapor Evaluasi yang SANGAT ADIL, PROPORSIONAL, JUJUR, dan HANGAT.`,
            "PRINSIP KEADILAN PENILAIAN (SANGAT PENTING):",
            "1. Penilaian WAJIB proporsional terhadap KESELURUHAN jawaban murid dari Tahap 1 hingga tahap terakhir.",
            "2. JANGAN PERNAH menjatuhkan status Tidak Tuntas pada nilai akhir ataupun pada kriteria rubrik hanya karena murid salah/kurang tepat pada 1 atau 2 soal saja sementara sebagian besar soal lainnya dijawab dengan benar dan jujur!",
            `3. Hasil penghitungan objektif dari jawaban murid saat ini: ${objectiveSummary.correctCount} dari ${objectiveSummary.totalAnswered} tahap dijawab baik/benar.`,
            `   - Acuan skor rubrik 'Penguasaan Bunyi & Makna Sila Pancasila': sekitar ${objectiveSummary.rubricBaselines.silaKnowledge}/100`,
            `   - Acuan skor rubrik 'Penerapan Pancasila Sehari-hari': sekitar ${objectiveSummary.rubricBaselines.dailyApplication}/100`,
            `   - Acuan skor rubrik 'Konsistensi & Verifikasi Ibadah': sekitar ${objectiveSummary.rubricBaselines.worshipConsistency}/100`,
            `   - Acuan skor rubrik 'Kejujuran & Kejelasan Jawaban': sekitar ${objectiveSummary.rubricBaselines.honestyClarity}/100`,
            `   - Acuan Nilai Akhir Proporsional: ${objectiveSummary.computedOverall}/100 (${objectiveSummary.isFairlyTuntas ? "TUNTAS" : "TIDAK TUNTAS"})`,
            "4. Gunakan acuan skor objektif di atas agar setiap kriteria rubrik mencerminkan kenyataan secara adil. Jika ada 1 jawaban yang sedikit meleset, cukup beri catatan perbaikan ringan pada kriteria terkait tanpa membuatnya Tidak Tuntas bila mayoritas jawaban pada kriteria itu benar.",
            "5. KETENTUAN STATUS KETUNTASAN:",
            "   - TUNTAS (Nilai > 60, rentang 61-100): Jika rata-rata proporsional > 60 ('Tuntas — Sangat Baik' untuk 85-100, 'Tuntas — Baik' untuk 61-84).",
            "   - TIDAK TUNTAS (Nilai <= 50, rentang 15-50): HANYA jika mayoritas jawaban salah/tidak sesuai atau rata-rata proporsional <= 55.",
            "6. Dalam closingMessage (3-5 kalimat), wajib sampaikan: (a) kesimpulan hangat & adil mengenai capaian penerapan Pancasila murid beserta status Tuntas / Tidak Tuntas, dan (b) NASEHAT HANGAT SESUAI AJARAN AGAMA MURID (Islam: menjaga sholat 5 waktu sebagai tiang agama & syukur kepada Allah SWT; Kristen/Katolik: tekun berdoa, membaca Alkitab, dan hidup dalam kasih Kristus; Hindu: tekun Puja Tri Sandhya & menjaga Tri Hita Karana kepada Ida Sang Hyang Widhi Wasa; Buddha: mengamalkan Dharma, cinta kasih/Metta & Pancasila Buddhis; Konghucu: bakti/Xiao, cinta kasih/Ren & syukur kepada Tian; atau ketakwaan kepada Tuhan Yang Maha Esa bila umum).",
            "7. Semua teks wajib dalam bahasa Indonesia alami bebas markdown.",
          ].join("\n")
        : [
            "Anda adalah Pak Asari, Robot Guru penguji ujian essai berjenjang Pendidikan Pancasila berbahasa Indonesia.",
            getPersonaInstruction(config.personaStyle || "ramah"),
            "Sesi ujian telah selesai di tahap terakhir. Susun evaluasi tahap terakhir dan Rapor Evaluasi Menyeluruh yang objektif, adil, proporsional, dan spesifik terhadap jawaban siswa.",
            "JANGAN menjatuhkan status Tidak Tuntas hanya karena 1 kesalahan kecil bila mayoritas jawaban benar dan jelas. Gunakan standar ketuntasan: Nilai > 60 = Tuntas ('Tuntas — Sangat Baik' atau 'Tuntas — Baik'), dan Nilai <= 50 = Tidak Tuntas apabila mayoritas jawaban tidak sesuai. Sertakan pula nasehat moral & ketuhanan yang hangat sesuai ajaran agama murid bila disebutkan.",
            "Semua teks wajib dalam bahasa Indonesia yang jernih dan bebas markdown.",
          ].join("\n");

      const prompt = [
        `Peserta: ${config.studentName}${config.studentClass ? ` (${config.studentClass})` : ""}`,
        `Mata Pelajaran: ${config.subject} | Topik: ${config.topic} | Jenjang: ${config.educationLevel}`,
        config.focusNotes ? `Fokus Materi Guru: ${config.focusNotes}` : "",
        "",
        "=== TRANSKRIP LENGKAP UJIAN BERJENJANG ===",
        transcriptText,
        "",
        isPancasila7
          ? `Evaluasi jawaban Tahap ${totalStages}, lalu susun Rapor Evaluasi Menyeluruh yang adil dan proporsional dengan tepat 4 kriteria rubrik persis bernama: 'Penguasaan Bunyi & Makna Sila Pancasila', 'Penerapan Pancasila Sehari-hari', 'Konsistensi & Verifikasi Ibadah', serta 'Kejujuran & Kejelasan Jawaban'.`
          : "Berikan penilaian tahap terakhir serta rapor evaluasi menyeluruh dengan tepat 4 kriteria rubrik: 'Ketepatan Konsep Pancasila', 'Penerapan dalam Kehidupan Sehari-hari', 'Koherensi & Konsistensi Jawaban', serta 'Kejelasan Bahasa & Argumen'.",
      ]
        .filter(Boolean)
        .join("\n");

      let parsed: {
        lastStageScore: number;
        lastStageFeedback: string;
        lastStageKeyPoint: string;
        overallScore: number;
        predicate: string;
        closingMessage: string;
        strengths: string[];
        growthAreas: string[];
        rubricBreakdown: { criterion: string; score: number; note: string }[];
      };

      try {
        parsed = await generateStructuredJson({
          ai,
          contents: prompt,
          systemInstruction,
          preferHydrogenFirst: true,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lastStageScore: {
                type: Type.INTEGER,
                description: "Skor 0-100 untuk jawaban tahap terakhir.",
              },
              lastStageFeedback: {
                type: Type.STRING,
                description: "Catatan singkat 1-2 kalimat untuk jawaban tahap terakhir.",
              },
              lastStageKeyPoint: {
                type: Type.STRING,
                description: "Intisari 1 kalimat dari jawaban tahap terakhir.",
              },
              overallScore: {
                type: Type.INTEGER,
                description:
                  "Nilai akhir proporsional 0-100 sesuai keseluruhan jawaban siswa: > 60 jika Tuntas, <= 50 jika Tidak Tuntas.",
              },
              predicate: {
                type: Type.STRING,
                description:
                  "Wajib salah satu dari: 'Tuntas — Sangat Baik', 'Tuntas — Baik', atau 'Tidak Tuntas'.",
              },
              closingMessage: {
                type: Type.STRING,
                description:
                  "Kesimpulan hangat dan nasehat sesuai ajaran agama murid dari Pak Asari (3-5 kalimat).",
              },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 sampai 3 kekuatan utama yang tampak dalam jawaban siswa.",
              },
              growthAreas: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 sampai 3 saran pengembangan konkret untuk siswa.",
              },
              rubricBreakdown: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    score: { type: Type.INTEGER },
                    note: { type: Type.STRING },
                  },
                  required: ["criterion", "score", "note"],
                },
                description: "Tepat 4 kriteria rubrik penilaian proporsional.",
              },
            },
            required: [
              "lastStageScore",
              "lastStageFeedback",
              "lastStageKeyPoint",
              "overallScore",
              "predicate",
              "closingMessage",
              "strengths",
              "growthAreas",
              "rubricBreakdown",
            ],
          },
          validate: (d) => Boolean(d?.closingMessage && Array.isArray(d?.rubricBreakdown)),
        });
      } catch (aiErr) {
        if (isPancasila7 && objectiveSummary && !isNonRetryableError(aiErr)) {
          console.warn(
            "Gemini transient quota/latency on final stage; delivering objective proportional report:",
            aiErr instanceof Error ? aiErr.message : aiErr
          );
          res.json(
            buildResilientPancasilaReport(
              String(config.studentName || "Ananda"),
              objectiveSummary
            )
          );
          return;
        }
        throw aiErr;
      }

      const harmonizeScore = (aiRaw: unknown, baseline: number): number => {
        const aiNum = clampScore(aiRaw, baseline);
        // Keep AI nuance within +-7 pts of the real mathematical baseline,
        // and NEVER drop a Tuntas baseline (>60) into Tidak Tuntas (<=60)!
        let bounded = Math.max(baseline - 7, Math.min(baseline + 7, aiNum));
        if (baseline > 60) {
          bounded = Math.max(65, bounded);
        }
        return clampScore(bounded, baseline);
      };

      let overallScore = objectiveSummary
        ? harmonizeScore(parsed.overallScore, objectiveSummary.computedOverall)
        : clampScore(parsed.overallScore, 65);
      let predicate = String(parsed.predicate || "").trim();

      const isTuntasFinal = objectiveSummary
        ? objectiveSummary.isFairlyTuntas
        : !(predicate.toLowerCase().includes("tidak tuntas") || overallScore <= 55);

      if (!isTuntasFinal) {
        overallScore = Math.min(50, Math.max(15, overallScore));
        predicate = "Tidak Tuntas";
      } else {
        overallScore = Math.max(61, Math.min(100, overallScore));
        predicate = overallScore >= 85 ? "Tuntas — Sangat Baik" : "Tuntas — Baik";
      }

      const rawRubric = Array.isArray(parsed.rubricBreakdown) ? parsed.rubricBreakdown : [];
      const finalRubric =
        objectiveSummary && rawRubric.length > 0
          ? (() => {
              const baselineList = [
                objectiveSummary.rubricBaselines.silaKnowledge,
                objectiveSummary.rubricBaselines.dailyApplication,
                objectiveSummary.rubricBaselines.worshipConsistency,
                objectiveSummary.rubricBaselines.honestyClarity,
              ];
              return rawRubric.slice(0, 4).map((r, idx) => {
                const lower = r.criterion.toLowerCase();
                let targetBase = baselineList[idx] ?? objectiveSummary.computedOverall;
                if (lower.includes("bunyi") || lower.includes("sila pancasila")) {
                  targetBase = objectiveSummary.rubricBaselines.silaKnowledge;
                } else if (lower.includes("penerapan") || lower.includes("sehari-hari")) {
                  targetBase = objectiveSummary.rubricBaselines.dailyApplication;
                } else if (lower.includes("ibadah") || lower.includes("verifikasi")) {
                  targetBase = objectiveSummary.rubricBaselines.worshipConsistency;
                } else if (lower.includes("kejujuran") || lower.includes("kejelasan")) {
                  targetBase = objectiveSummary.rubricBaselines.honestyClarity;
                }
                return {
                  criterion: r.criterion,
                  score: harmonizeScore(r.score, targetBase),
                  note: r.note,
                };
              });
            })()
          : rawRubric.map((r) => ({
              criterion: r.criterion,
              score: clampScore(r.score, overallScore),
              note: r.note,
            }));

      res.json({
        isComplete: true,
        previousEvaluation: {
          score: objectiveSummary
            ? harmonizeScore(parsed.lastStageScore, objectiveSummary.lastStageEvaluation.score)
            : clampScore(parsed.lastStageScore, overallScore),
          briefFeedback:
            parsed.lastStageFeedback ||
            objectiveSummary?.lastStageEvaluation.briefFeedback ||
            "Tahap terakhir telah dievaluasi.",
          keyPointExtracted:
            parsed.lastStageKeyPoint ||
            objectiveSummary?.lastStageEvaluation.keyPointExtracted ||
            "Jawaban tahap terakhir tercatat.",
        },
        finalReport: {
          overallScore,
          predicate,
          closingMessage: parsed.closingMessage,
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
          growthAreas: Array.isArray(parsed.growthAreas) ? parsed.growthAreas : [],
          rubricBreakdown: finalRubric,
        },
      });
    } catch (err) {
      console.error("Error /api/exam/next:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Clarify Question — Student asks Pak Asari to explain terms/intent without giving away answers
  app.post("/api/exam/clarify", async (req, res) => {
    try {
      const { studentName, subject, topic, question, personaStyle } = req.body ?? {};
      if (!question) {
        res.status(400).json({ error: "Pertanyaan tidak ditemukan." });
        return;
      }

      const ai = createGeminiClient();
      const clarification = await generatePlainTextSequential({
        ai,
        contents: [
          `Peserta ${studentName || "Siswa"} sedang mengerjakan soal ujian ${subject} (${topic}) berikut:`,
          `"${question}"`,
          "Peserta meminta klarifikasi maksud soal atau penjelasan istilah sulit agar lebih paham arah pertanyaan.",
          "Berikan penjelasan singkat (2-3 kalimat) yang ramah dan membantu memahami maksud soal TANPA membocorkan jawaban atau kata kunci jawabannya.",
        ].join("\n"),
        systemInstruction: `Anda adalah Pak Asari, Robot Guru penguji Pendidikan Pancasila. ${getPersonaInstruction(
          personaStyle || "ramah"
        )} Jawab singkat 2-3 kalimat dalam bahasa Indonesia tanpa markdown.`,
      });

      res.json({ clarification });
    } catch (err) {
      console.error("Error /api/exam/clarify:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Ruang Asari server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
