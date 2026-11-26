export type DetectedReligion = "islam" | "kristen" | "hindu" | "buddha" | "konghucu" | "umum";

export interface HistoryTurnInput {
  stageNumber?: number;
  stageTitle?: string;
  question?: string;
  studentAnswer?: string;
}

export interface StageEvaluationResult {
  score: number;
  briefFeedback: string;
  keyPointExtracted: string;
}

export interface StageTransitionResult {
  isComplete: false;
  previousEvaluation: StageEvaluationResult;
  nextStage: {
    stageNumber: number;
    stageTitle: string;
    pakAsariBridge: string;
    connectionSummary: string;
    question: string;
    answerGuide: string;
  };
}

export interface PancasilaObjectiveSummary {
  religion: DetectedReligion;
  totalAnswered: number;
  correctCount: number;
  stageScores: { stageNumber: number; score: number }[];
  rubricBaselines: {
    silaKnowledge: number;
    dailyApplication: number;
    worshipConsistency: number;
    honestyClarity: number;
  };
  computedOverall: number;
  isFairlyTuntas: boolean;
  lastStageEvaluation: StageEvaluationResult;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateQuote(answer: string, maxLen = 72): string {
  const clean = answer.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).trim() + "...";
}

function wordCount(norm: string): number {
  return norm ? norm.split(" ").filter(Boolean).length : 0;
}

function isEvasiveAnswer(norm: string): boolean {
  if (!norm || norm.length <= 2) return true;
  return /^(tidak tahu|ga tau|gak tau|gatau|entah|lupa|skip|kosong|test|tes|asdf|qwerty|abc|123|hmm|idk|\-|\.+)$/.test(
    norm
  );
}

/**
 * Detects student's religion from Sila Pertama stages (Stage 19+ in 25-stage exam,
 * or Stage 4+ in legacy 9-stage exam).
 */
export function detectReligion(history: HistoryTurnInput[]): DetectedReligion {
  const is25Stage = history.some((h) => (h.stageNumber ?? 0) >= 18);
  const startStage = is25Stage ? 19 : 4;

  const relevantText = history
    .filter((h) => (h.stageNumber ?? 0) >= startStage)
    .map((h) => normalizeText(h.studentAnswer || ""))
    .join(" ");

  if (
    /\b(islam|muslim|sholat|salat|solat|shlat|mengaji|ngaji|quran|alquran|puasa|masjid|mushola|musholla|dzikir|zikir|subuh|dzuhur|zuhur|duhur|ashar|asar|maghrib|magrib|isya|adzan|azan|jumat|tarawih|taraweh)\b/.test(
      relevantText
    )
  ) {
    return "islam";
  }
  if (
    /\b(kristen|katolik|katholik|protestan|gereja|alkitab|misa|kebaktian|yesus|kristus|sekolah minggu|pendeta|pastor|rosario|natal|paskah|perjamuan|ekaristi)\b/.test(
      relevantText
    )
  ) {
    return "kristen";
  }
  if (
    /\b(hindu|pura|tri sandhya|trisandhya|canang|banten|nyepi|galungan|kuningan|widhi|wedha|weda|mantram|gayatri)\b/.test(
      relevantText
    )
  ) {
    return "hindu";
  }
  if (
    /\b(buddha|budha|buddhis|vihara|wihara|puja bakti|pujabakti|tripitaka|paritta|waisak|meditasi|bhikkhu|dharma|dhamma)\b/.test(
      relevantText
    )
  ) {
    return "buddha";
  }
  if (
    /\b(konghucu|khonghucu|klenteng|kelenteng|litang|tian|dupa|hio|imlek|kongzi|xiao|si shu|sishu|wu jing|wujing)\b/.test(
      relevantText
    )
  ) {
    return "konghucu";
  }
  return "umum";
}

function scoreReflectiveAnswer(
  norm: string,
  keywords: RegExp,
  strongFeedback: string,
  moderateFeedback: string,
  weakFeedback: string
): { score: number; briefFeedback: string } {
  if (isEvasiveAnswer(norm)) {
    return { score: 25, briefFeedback: weakFeedback };
  }
  const hasKey = keywords.test(norm);
  const words = wordCount(norm);

  if (hasKey && words >= 4) {
    return { score: 95, briefFeedback: strongFeedback };
  }
  if (hasKey && words >= 2) {
    return { score: 85, briefFeedback: strongFeedback };
  }
  if (words >= 5) {
    return { score: 78, briefFeedback: moderateFeedback };
  }
  if (words >= 2) {
    return { score: 65, briefFeedback: moderateFeedback };
  }
  return { score: 35, briefFeedback: weakFeedback };
}

/**
 * Evaluates a single stage answer (1..25) objectively and fairly.
 */
export function evaluatePancasila25Stage(
  stageNumber: number,
  answer: string,
  religion: DetectedReligion
): StageEvaluationResult {
  const norm = normalizeText(answer);
  const quote = truncateQuote(answer);

  switch (stageNumber) {
    case 1: {
      const hasKeadilan = norm.includes("keadilan") && norm.includes("sosial");
      const hasRakyat = norm.includes("rakyat") && norm.includes("indonesia");
      const score = hasKeadilan && hasRakyat ? 100 : hasKeadilan ? 70 : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Tepat sekali! Bunyi sila ke-5 Pancasila disebutkan dengan benar dan lengkap."
            : score >= 65
              ? "Sudah mendekati benar, bunyi lengkapnya 'Keadilan sosial bagi seluruh rakyat Indonesia'."
              : "Jawaban belum sesuai bunyi sila ke-5 ('Keadilan sosial bagi seluruh rakyat Indonesia').",
        keyPointExtracted: `Tahap 1: "${quote}"`,
      };
    }

    case 2: {
      const hasPadi = norm.includes("padi");
      const hasKapas = norm.includes("kapas");
      const score = hasPadi && hasKapas ? 100 : hasPadi || hasKapas ? 65 : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Benar sekali! Lambang sila ke-5 Pancasila adalah Padi dan Kapas."
            : "Lambang sila ke-5 Pancasila yang tepat adalah Padi dan Kapas.",
        keyPointExtracted: `Tahap 2: "${quote}"`,
      };
    }

    case 3: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(adil|hemat|nabung|menabung|boros|antre|antri|berbagi|bagi|hak|kewajiban|karya|teman|bantu|tolong|piket|rata|jujur|kerja keras)\b/,
        "Contoh penerapan sila ke-5 dalam kehidupan sehari-hari sangat baik dan konkret.",
        "Contoh yang diberikan sudah mengarah pada nilai keadilan sosial sehari-hari.",
        "Jawaban belum menggambarkan contoh nyata penerapan sila ke-5 dalam kehidupan sehari-hari."
      );
      return { ...res, keyPointExtracted: `Tahap 3: "${quote}"` };
    }

    case 4: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(adil|rata|bagi|membagi|sama|semua|kerja sama|kerjasama|tanggung jawab|gotong|bantu|tugas|piket|tidak pilih kasih|sesuai)\b/,
        "Sikap adil dalam kerja kelompok dan piket kelas dijelaskan dengan sangat baik.",
        "Sudah menunjukkan niat bersikap adil saat bekerja bersama teman.",
        "Belum menjelaskan sikap adil dalam pembagian tugas kelompok atau piket."
      );
      return { ...res, keyPointExtracted: `Tahap 4: "${quote}"` };
    }

    case 5: {
      const hasKerakyatan = norm.includes("kerakyatan");
      const hasHikmat = norm.includes("hikmat") || norm.includes("kebijaksanaan");
      const hasMusyawarah = norm.includes("permusyawaratan") || norm.includes("musyawarah") || norm.includes("perwakilan");
      const score =
        hasKerakyatan && hasHikmat && hasMusyawarah
          ? 100
          : hasKerakyatan && (hasHikmat || hasMusyawarah)
            ? 75
            : hasKerakyatan || hasMusyawarah
              ? 55
              : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Sangat tepat! Bunyi sila ke-4 Pancasila disebutkan secara lengkap."
            : score >= 65
              ? "Sudah cukup baik, bunyi lengkapnya 'Kerakyatan yang dipimpin oleh hikmat kebijaksanaan dalam permusyawaratan/perwakilan'."
              : "Jawaban belum sesuai bunyi sila ke-4 Pancasila.",
        keyPointExtracted: `Tahap 5: "${quote}"`,
      };
    }

    case 6: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(musyawarah|diskusi|voting|pendapat|menghargai|hargai|ketua kelas|rapat|mufakat|keputusan|tidak memaksakan|dengar|mendengarkan)\b/,
        "Penerapan sila ke-4 di lingkungan kelas/sekolah dijelaskan dengan tepat.",
        "Jawaban sudah mencerminkan semangat menghargai pendapat dalam kebersamaan.",
        "Belum menyebutkan contoh penerapan musyawarah atau menghargai pendapat."
      );
      return { ...res, keyPointExtracted: `Tahap 6: "${quote}"` };
    }

    case 7: {
      const hasNegative = /\b(marah|ngambek|keluar|tidak mau|benci|paksa|memaksakan)\b/.test(norm) && !/\b(tidak marah|jangan marah|tidak ngambek|tidak memaksakan)\b/.test(norm);
      if (hasNegative) {
        return {
          score: 35,
          briefFeedback: "Dalam musyawarah, kita perlu berlapang dada menerima keputusan bersama tanpa marah.",
          keyPointExtracted: `Tahap 7: "${quote}"`,
        };
      }
      const res = scoreReflectiveAnswer(
        norm,
        /\b(terima|menerima|lapang dada|ikhlas|hargai|menghargai|hormati|menghormati|setuju|laksanakan|melaksanakan|mendukung|dukung|tidak marah|legowo|sabar)\b/,
        "Sikap dewasa dan lapang dada menerima hasil musyawarah sangat mencerminkan sila ke-4.",
        "Sudah menunjukkan sikap positif terhadap keputusan musyawarah.",
        "Belum menjelaskan sikap lapang dada saat pendapat tidak terpilih."
      );
      return { ...res, keyPointExtracted: `Tahap 7: "${quote}"` };
    }

    case 8: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(keluarga|orang tua|ibu|ayah|mama|papa|kakak|adik|liburan|makan|rumah|bersih|tugas|diskusi|musyawarah|rencana|berdiskusi|sepakat|menentukan|memilih)\b/,
        "Contoh musyawarah bersama keluarga di rumah sangat konkret dan relevan.",
        "Sudah mencerminkan kebiasaan berdiskusi di lingkungan rumah.",
        "Belum memberikan contoh nyata musyawarah bersama keluarga."
      );
      return { ...res, keyPointExtracted: `Tahap 8: "${quote}"` };
    }

    case 9: {
      const hasPersatuan = norm.includes("persatuan") && norm.includes("indonesia");
      const score = hasPersatuan ? 100 : norm.includes("persatuan") ? 70 : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Benar sekali! Bunyi sila ke-3 Pancasila adalah Persatuan Indonesia."
            : "Bunyi sila ke-3 Pancasila yang tepat adalah 'Persatuan Indonesia'.",
        keyPointExtracted: `Tahap 9: "${quote}"`,
      };
    }

    case 10: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(bersatu|rukun|berteman|teman|suku|daerah|budaya|upacara|bendera|gotong royong|kerja bakti|produk|indonesia|tidak membeda|kompak|damai|cinta tanah air)\b/,
        "Contoh penerapan sila ke-3 di sekolah sangat jelas dan mencerminkan semangat persatuan.",
        "Jawaban sudah menggambarkan sikap menjaga kerukunan dan persatuan.",
        "Belum menjelaskan contoh penerapan sila ke-3 dalam kehidupan sehari-hari."
      );
      return { ...res, keyPointExtracted: `Tahap 10: "${quote}"` };
    }

    case 11: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(lerai|melerai|damai|mendamaikan|nasihat|menasihati|bantu|tolong|lapor|guru|tidak memihak|adil|bicara|baik|tenang|menenangkan|rukun|baikan|saling maaf)\b/,
        "Sikap bijak dalam mendamaikan teman yang berselisih mencerminkan jiwa persatuan.",
        "Sudah menunjukkan kepedulian untuk menjaga kerukunan teman di kelas.",
        "Belum menjelaskan langkah positif untuk mendamaikan perselisihan teman."
      );
      return { ...res, keyPointExtracted: `Tahap 11: "${quote}"` };
    }

    case 12: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(gotong royong|kerja bakti|bersih|membersihkan|piket|kelas|sekolah|selokan|lingkungan|sampah|bantu|membantu|tanam|menanam|masjid|kampung|rumah|bersama)\b/,
        "Contoh kegiatan gotong royong atau kerja bakti sangat nyata dan positif.",
        "Sudah menunjukkan partisipasi dalam kegiatan kebersamaan.",
        "Belum menyebutkan contoh nyata gotong royong di sekolah atau lingkungan rumah."
      );
      return { ...res, keyPointExtracted: `Tahap 12: "${quote}"` };
    }

    case 13: {
      const hasKemanusiaan = norm.includes("kemanusiaan");
      const hasAdilBeradab = norm.includes("adil") && norm.includes("beradab");
      const score = hasKemanusiaan && hasAdilBeradab ? 100 : hasKemanusiaan ? 70 : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Tepat sekali! Bunyi sila ke-2 Pancasila adalah Kemanusiaan yang adil dan beradab."
            : "Bunyi sila ke-2 Pancasila yang tepat adalah 'Kemanusiaan yang adil dan beradab'.",
        keyPointExtracted: `Tahap 13: "${quote}"`,
      };
    }

    case 14: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(tolong|menolong|bantu|membantu|sopan|santun|jenguk|menjenguk|sakit|hormati|menghormati|hargai|menghargai|kasih|sayang|empati|berbagi|tidak mengejek|tidak bully|peduli|ramah)\b/,
        "Contoh penerapan sila ke-2 dalam pergaulan sehari-hari sangat mulia dan tepat.",
        "Sudah mencerminkan sikap kemanusiaan terhadap sesama.",
        "Belum menjelaskan contoh penerapan sila ke-2 dalam keseharian."
      );
      return { ...res, keyPointExtracted: `Tahap 14: "${quote}"` };
    }

    case 15: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(bela|membela|tolong|menolong|bantu|membantu|tegur|menegur|lapor|melapor|guru|hibur|menghibur|temani|menemani|hentikan|menghentikan|larang|melarang|tidak ikut|melindungi)\b/,
        "Sikap berani menolak perundungan dan melindungi teman sangat sesuai nilai kemanusiaan.",
        "Sudah menunjukkan empati terhadap teman yang mengalami perundungan.",
        "Belum menjelaskan tindakan positif untuk mencegah atau menghentikan perundungan."
      );
      return { ...res, keyPointExtracted: `Tahap 15: "${quote}"` };
    }

    case 16: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(salam|salim|cium tangan|sopan|santun|patuh|taat|dengar|mendengarkan|bantu|membantu|ucap|terima kasih|permisi|maaf|tolong|hormat|menghormati|senyum|sapa|tutur kata|lembut|baik)\b/,
        "Kebiasaan sopan santun kepada orang tua dan guru sangat baik dan patut dijaga.",
        "Sudah menggambarkan sikap hormat kepada orang tua dan guru.",
        "Belum menyebutkan contoh nyata sikap sopan santun sehari-hari."
      );
      return { ...res, keyPointExtracted: `Tahap 16: "${quote}"` };
    }

    case 17: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(tuhan|iman|agama|akhlak|moral|ikhlas|kebaikan|berkah|pedoman|dasar|fondasi|penting|baik|damai|rukun|jujur|takwa|hati|nurani|pancasila|sila)\b/,
        "Refleksi tentang hubungan nilai kemanusiaan dan keimanan kepada Tuhan sangat matang.",
        "Sudah memahami pentingnya landasan ketuhanan dalam berbuat baik.",
        "Jawaban refleksi masih terlalu singkat untuk menjelaskan kaitan keimanan dan kebaikan."
      );
      return { ...res, keyPointExtracted: `Tahap 17: "${quote}"` };
    }

    case 18: {
      const hasKetuhanan = norm.includes("ketuhanan") || norm.includes("tuhan");
      const hasMahaEsa =
        norm.includes("maha esa") || (norm.includes("maha") && norm.includes("esa"));
      const score = hasKetuhanan && hasMahaEsa ? 100 : hasKetuhanan ? 70 : 25;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Sangat tepat! Bunyi sila pertama Pancasila adalah Ketuhanan Yang Maha Esa."
            : "Bunyi sila pertama yang tepat adalah 'Ketuhanan Yang Maha Esa'.",
        keyPointExtracted: `Tahap 18: "${quote}"`,
      };
    }

    case 19: {
      const mentionsWorship =
        religion !== "umum" ||
        /\b(ibadah|beribadah|doa|berdoa|sembahyang|toleransi|menghormati|agama|tuhan|syukur|bersyukur|sholat|salat|mengaji|gereja|pura|vihara|klenteng)\b/.test(
          norm
        );
      const score = mentionsWorship ? 95 : wordCount(norm) >= 4 ? 70 : 30;
      return {
        score,
        briefFeedback: mentionsWorship
          ? "Contoh penerapan sila pertama sesuai ajaran agama dijelaskan dengan sangat baik."
          : "Jawaban perlu lebih jelas menyebutkan bentuk ibadah atau penerapan sila pertama.",
        keyPointExtracted: `Tahap 19: "${quote}"`,
      };
    }

    case 20: {
      const saysNo =
        /\b(tidak|nggak|enggak|gak|ga|belum|jarang|malas|tak pernah|tidak pernah)\b/.test(norm);
      const saysSometimes = /\b(kadang|sering lupa|belum rutin|kadang kadang)\b/.test(norm);
      const saysYes =
        /\b(iya|ya|yes|melaksanakan|laksanakan|rutin|sering|selalu|sholat|salat|solat|berdoa|ibadah|sembahyang|alhamdulillah|puji tuhan)\b/.test(
          norm
        );
      const score = saysNo && !saysYes ? 25 : saysSometimes ? 55 : saysYes ? 95 : 50;
      return {
        score,
        briefFeedback:
          score >= 85
            ? "Siswa menyatakan melaksanakan ibadah harian secara rutin."
            : score >= 55
              ? "Siswa sudah mulai melaksanakan ibadah, namun masih perlu lebih konsisten."
              : "Siswa menyatakan belum melaksanakan ibadah harian secara rutin.",
        keyPointExtracted: `Tahap 20: "${quote}"`,
      };
    }

    case 21: {
      if (religion === "islam") {
        const isFive = /\b(5|lima)\b/.test(norm);
        return {
          score: isFive ? 100 : 25,
          briefFeedback: isFive
            ? "Benar! Umat Islam melaksanakan sholat wajib sebanyak 5 kali sehari semalam."
            : "Kurang tepat. Umat Islam melaksanakan sholat wajib sebanyak 5 kali sehari semalam.",
          keyPointExtracted: `Tahap 21: "${quote}"`,
        };
      }
      if (religion === "hindu") {
        const isThree = /\b(3|tiga)\b/.test(norm);
        return {
          score: isThree ? 100 : 25,
          briefFeedback: isThree
            ? "Benar! Puja Tri Sandhya dilaksanakan 3 kali sehari."
            : "Kurang tepat. Puja Tri Sandhya dilaksanakan 3 kali sehari.",
          keyPointExtracted: `Tahap 21: "${quote}"`,
        };
      }
      if (religion === "kristen") {
        const ok = norm.includes("minggu") && norm.includes("alkitab");
        const partial = norm.includes("minggu") || norm.includes("alkitab");
        return {
          score: ok ? 100 : partial ? 70 : 30,
          briefFeedback: ok
            ? "Tepat! Ibadah utama hari Minggu dan kitab sucinya adalah Alkitab."
            : "Ketentuan hari ibadah utama (Minggu) dan kitab suci (Alkitab) perlu dilengkapi.",
          keyPointExtracted: `Tahap 21: "${quote}"`,
        };
      }
      if (religion === "buddha") {
        const ok = norm.includes("tripitaka") && /\b(5|lima)\b/.test(norm);
        const partial = norm.includes("tripitaka") || /\b(5|lima)\b/.test(norm);
        return {
          score: ok ? 100 : partial ? 70 : 30,
          briefFeedback: ok
            ? "Tepat! Kitab suci agama Buddha adalah Tripitaka dan Pancasila Buddhis terdiri dari 5 sila."
            : "Jawaban kitab suci (Tripitaka) atau jumlah Pancasila Buddhis (5) perlu dilengkapi.",
          keyPointExtracted: `Tahap 21: "${quote}"`,
        };
      }
      if (religion === "konghucu") {
        const ok =
          (norm.includes("klenteng") || norm.includes("kelenteng") || norm.includes("litang")) &&
          (norm.includes("sishu") ||
            norm.includes("si shu") ||
            norm.includes("wujing") ||
            norm.includes("wu jing"));
        return {
          score: ok ? 100 : 65,
          briefFeedback: ok
            ? "Tepat! Tempat ibadah dan kitab suci Konghucu disebutkan dengan benar."
            : "Jawaban tempat ibadah dan kitab suci Konghucu dapat dilengkapi lagi.",
          keyPointExtracted: `Tahap 21: "${quote}"`,
        };
      }
      return {
        score: wordCount(norm) >= 3 ? 85 : 50,
        briefFeedback: "Jawaban ketentuan ibadah telah dicatat.",
        keyPointExtracted: `Tahap 21: "${quote}"`,
      };
    }

    case 22: {
      if (religion === "islam") {
        const checks = [
          /\b(subuh|shubuh)\b/.test(norm),
          /\b(dzuhur|zuhur|duhur|dhuhur|lohor|luhur)\b/.test(norm),
          /\b(ashar|asar|ashr)\b/.test(norm),
          /\b(maghrib|magrib)\b/.test(norm),
          /\b(isya|isa|isha)\b/.test(norm),
        ];
        const count = checks.filter(Boolean).length;
        const score = count === 5 ? 100 : count === 4 ? 80 : count === 3 ? 65 : 25;
        return {
          score,
          briefFeedback:
            count === 5
              ? "Lengkap dan benar! Kelima sholat wajib (Subuh, Dzuhur, Ashar, Maghrib, Isya) disebutkan semua."
              : `Sebanyak ${count} dari 5 nama sholat wajib disebutkan dengan benar (lengkapnya: Subuh, Dzuhur, Ashar, Maghrib, Isya).`,
          keyPointExtracted: `Tahap 22: "${quote}"`,
        };
      }
      if (religion === "hindu") {
        const has3 =
          norm.includes("pagi") &&
          norm.includes("siang") &&
          (norm.includes("sore") || norm.includes("petang"));
        return {
          score: has3 ? 100 : 45,
          briefFeedback: has3
            ? "Tepat! Ketiga waktu Puja Tri Sandhya adalah pagi, siang, dan sore/petang."
            : "Waktu Puja Tri Sandhya meliputi pagi, siang, dan sore/petang.",
          keyPointExtracted: `Tahap 22: "${quote}"`,
        };
      }
      const ok = wordCount(norm) >= 4;
      return {
        score: ok ? 90 : 55,
        briefFeedback: ok
          ? "Rincian kegiatan ibadah sudah dijelaskan dengan baik."
          : "Rincian kegiatan ibadah masih cukup singkat.",
        keyPointExtracted: `Tahap 22: "${quote}"`,
      };
    }

    case 23: {
      if (religion === "islam") {
        const isAshar = /\b(ashar|asar|ashr)\b/.test(norm);
        return {
          score: isAshar ? 100 : 25,
          briefFeedback: isAshar
            ? "Benar sekali! Sholat yang dilaksanakan sekitar jam 3 sore adalah Sholat Ashar."
            : "Kurang tepat. Sholat yang dilaksanakan pada jam 3 sore adalah Sholat Ashar.",
          keyPointExtracted: `Tahap 23: "${quote}"`,
        };
      }
      if (religion === "hindu") {
        const isNoon = /\b(12|dua belas|tengah hari|siang)\b/.test(norm);
        return {
          score: isNoon ? 100 : 35,
          briefFeedback: isNoon
            ? "Tepat! Puja Tri Sandhya siang dilaksanakan sekitar pukul 12.00."
            : "Puja Tri Sandhya siang dilaksanakan sekitar pukul 12.00.",
          keyPointExtracted: `Tahap 23: "${quote}"`,
        };
      }
      const ok = wordCount(norm) >= 4;
      return {
        score: ok ? 90 : 55,
        briefFeedback: ok
          ? "Penjelasan penerapan dan konsistensi ibadah sudah jelas."
          : "Jawaban dapat diperjelas dengan contoh yang lebih spesifik.",
        keyPointExtracted: `Tahap 23: "${quote}"`,
      };
    }

    case 24: {
      if (religion === "islam") {
        const isMaghribTime =
          /\b(6|enam|18|18 00|1800|magrib|maghrib|terbenam|sore|petang|senja|jam 6|pukul 6|pukul 18|jam 18|17 5|18 1|18 2)\b/.test(
            norm
          ) && !/\b(pagi|siang|subuh|tengah malam|jam 12|jam 3)\b/.test(norm);
        return {
          score: isMaghribTime ? 100 : 30,
          briefFeedback: isMaghribTime
            ? "Benar sekali! Sholat Maghrib dilaksanakan saat matahari terbenam (sekitar jam 6 sore / 18.00)."
            : "Kurang tepat. Sholat Maghrib dilaksanakan sekitar jam 6 sore (18.00) saat matahari terbenam.",
          keyPointExtracted: `Tahap 24: "${quote}"`,
        };
      }
      if (religion === "hindu") {
        const isEvening = /\b(6|enam|18|sore|petang|senja)\b/.test(norm);
        return {
          score: isEvening ? 100 : 35,
          briefFeedback: isEvening
            ? "Tepat! Puja Tri Sandhya sore dilaksanakan sekitar pukul 18.00 / petang."
            : "Puja Tri Sandhya sore dilaksanakan sekitar pukul 18.00 saat petang.",
          keyPointExtracted: `Tahap 24: "${quote}"`,
        };
      }
      const ok = wordCount(norm) >= 4;
      return {
        score: ok ? 90 : 55,
        briefFeedback: ok
          ? "Jawaban mengenai praktik dan pengetahuan ibadah sudah sangat baik."
          : "Jawaban masih cukup singkat.",
        keyPointExtracted: `Tahap 24: "${quote}"`,
      };
    }

    case 25:
    default: {
      const res = scoreReflectiveAnswer(
        norm,
        /\b(hormat|menghormati|hargai|menghargai|toleransi|tenang|tidak mengganggu|jangan mengganggu|diam|jaga|menjaga|rukun|damai|ucap|mengucapkan|persilakan|mempersilakan|janji|komitmen|ibadah|pancasila|baik)\b/,
        "Sikap toleransi antarumat beragama dan komitmen menerapkan Pancasila sangat terpuji.",
        "Sudah menunjukkan sikap menghormati teman yang berbeda agama.",
        "Jawaban penutup masih terlalu singkat mengenai sikap toleransi beragama."
      );
      return { ...res, keyPointExtracted: `Tahap 25: "${quote}"` };
    }
  }
}

/**
 * Generates instant (<5ms) deterministic connected transitions for Stages 1..24
 * of the 25-stage Pendidikan Pancasila SMP Kelas 7 curriculum.
 */
export function buildPancasila25Transition(params: {
  studentName: string;
  stageNow: number;
  latestAnswer: string;
  history: HistoryTurnInput[];
}): StageTransitionResult {
  const { studentName, stageNow, latestAnswer, history } = params;
  const firstName = studentName.trim().split(/\s+/)[0] || "Nak";
  const quote = truncateQuote(latestAnswer);
  const religion = detectReligion(history);
  const evalResult = evaluatePancasila25Stage(stageNow, latestAnswer, religion);
  const isStrong = evalResult.score >= 80;

  const makeNext = (
    nextStageNumber: number,
    stageTitle: string,
    pakAsariBridge: string,
    connectionSummary: string,
    question: string,
    answerGuide: string
  ): StageTransitionResult => ({
    isComplete: false,
    previousEvaluation: evalResult,
    nextStage: {
      stageNumber: nextStageNumber,
      stageTitle,
      pakAsariBridge,
      connectionSummary,
      question,
      answerGuide,
    },
  });

  switch (stageNow) {
    case 1:
      return makeNext(
        2,
        "Tahap 2",
        isStrong
          ? `Bagus sekali, ${firstName}! Kamu menjawab "${quote}" dan itu tepat sesuai bunyi sila ke-5 Pancasila. Sekarang mari kita lihat apakah kamu juga ingat lambangnya ya.`
          : `Terima kasih sudah menjawab, ${firstName}. Sebagai pengingat, bunyi sila ke-5 adalah Keadilan sosial bagi seluruh rakyat Indonesia. Yuk kita lanjut ke pertanyaan berikutnya!`,
        "Melanjutkan pemahaman sila ke-5 menuju lambangnya pada Garuda Pancasila.",
        "Apa lambang sila ke-5 pada perisai burung Garuda Pancasila?",
        "Sebutkan nama lambang sila kelima Pancasila dengan tepat."
      );

    case 2:
      return makeNext(
        3,
        "Tahap 3",
        isStrong
          ? `Mantap, ${firstName}! Betul sekali, "${quote}" melambangkan kesejahteraan dan keadilan bagi seluruh rakyat. Nah, sekarang Pak Asari ingin tahu penerapannya di kehidupanmu.`
          : `Baik ${firstName}, Pak Asari catat jawabanmu ya (lambang sila ke-5 adalah Padi dan Kapas). Sekarang mari kita kaitkan ke perilaku sehari-hari!`,
        "Menghubungkan makna sila ke-5 dengan penerapannya dalam kehidupan sehari-hari.",
        "Berikan contoh sikap penerapan sila ke-5 Pancasila yang biasa kamu lakukan dalam kehidupan sehari-hari di rumah atau di sekolah!",
        "Ceritakan kebiasaan baik seperti bersikap adil, hidup hemat, antre tertib, atau menghargai hasil karya orang lain."
      );

    case 3:
      return makeNext(
        4,
        "Tahap 4",
        `Terima kasih ceritanya, ${firstName}! Jawabanmu tentang "${quote}" menunjukkan pemahaman yang baik. Sekarang coba bayangkan situasi nyata bersama teman-temanmu di kelas.`,
        "Memperdalam contoh penerapan keadilan sosial ke situasi kerja sama di sekolah.",
        "Saat ada kerja kelompok atau pembagian tugas piket di kelas, bagaimana sikapmu agar semua teman mendapatkan perlakuan yang adil?",
        "Jelaskan cara bersikap adil dan bertanggung jawab saat membagi tugas dengan teman."
      );

    case 4:
      return makeNext(
        5,
        "Tahap 5",
        `Luar biasa, ${firstName}! Pembagian tugas yang adil seperti "${quote}" biasanya akan lebih mudah disepakati lewat musyawarah. Itu membawa kita ke sila ke-4 Pancasila.`,
        "Menyambung prinsip keadilan dalam kerja kelompok menuju sila ke-4 tentang musyawarah.",
        "Bagaimana bunyi sila ke-4 dalam Pancasila?",
        "Tuliskan bunyi lengkap sila keempat Pancasila dengan benar."
      );

    case 5:
      return makeNext(
        6,
        "Tahap 6",
        isStrong
          ? `Hebat sekali, ${firstName}! Hafalan sila ke-4 milikmu tepat ("${quote}"). Sekarang mari kita hubungkan sila tersebut dengan kebiasaan di kelasmu.`
          : `Baik ${firstName}, terima kasih sudah mencoba. Bunyi lengkap sila ke-4 adalah Kerakyatan yang dipimpin oleh hikmat kebijaksanaan dalam permusyawaratan/perwakilan. Yuk kita bahas penerapannya sehari-hari!`,
        "Menerapkan makna sila ke-4 ke aktivitas musyawarah di lingkungan sekolah.",
        "Apa contoh penerapan sila ke-4 Pancasila yang pernah kamu lakukan bersama teman-teman di kelas atau sekolah?",
        "Misalnya memilih ketua kelas, berdiskusi menentukan jadwal piket, atau menghargai pendapat teman."
      );

    case 6:
      return makeNext(
        7,
        "Tahap 7",
        `Bagus, ${firstName}! Kamu menyebutkan "${quote}". Dalam musyawarah, tidak selalu pendapat kita yang terpilih. Pak Asari ingin tahu bagaimana reaksimu di situasi itu.`,
        "Menguji kedewasaan sikap musyawarah saat menghadapi perbedaan pendapat.",
        "Jika dalam musyawarah kelas pendapat atau usulanmu tidak terpilih sebagai keputusan bersama, sikap apa yang seharusnya kamu tunjukkan?",
        "Ceritakan sikap bijak dan lapang dada terhadap keputusan hasil musyawarah."
      );

    case 7:
      return makeNext(
        8,
        "Tahap 8",
        `Sikap yang sangat bijak, ${firstName} ("${quote}"). Kebiasaan bermusyawarah tidak hanya berlaku di sekolah, tetapi juga dimulai dari rumah. Coba ceritakan pengalamanmu di rumah ya.`,
        "Memperluas penerapan musyawarah dari lingkungan sekolah ke lingkungan keluarga.",
        "Berikan satu contoh kegiatan musyawarah atau diskusi bersama keluarga di rumah yang pernah kamu ikuti!",
        "Ceritakan contoh sederhana seperti menentukan menu makan, pembagian tugas rumah, atau rencana kegiatan keluarga."
      );

    case 8:
      return makeNext(
        9,
        "Tahap 9",
        `Senang sekali mendengarnya, ${firstName}! Musyawarah di rumah seperti "${quote}" membuat keluarga semakin kompak dan bersatu. Nah, semangat bersatu ini adalah inti sila ke-3 Pancasila.`,
        "Menghubungkan kekompakan hasil musyawarah menuju sila ke-3 Pancasila.",
        "Bagaimana bunyi sila ke-3 dalam Pancasila?",
        "Tuliskan bunyi sila ketiga Pancasila dengan tepat."
      );

    case 9:
      return makeNext(
        10,
        "Tahap 10",
        isStrong
          ? `Tepat sekali, ${firstName}! "${quote}" adalah sila ketiga yang sangat penting di negara kita yang beragam suku dan budaya. Mari kita lihat wujud nyatanya di sekolah.`
          : `Terima kasih ${firstName}, bunyi sila ke-3 adalah Persatuan Indonesia. Sekarang mari kita lihat bagaimana kamu menerapkannya di sekolah ya!`,
        "Menggali contoh nyata penerapan sila ke-3 di lingkungan sekolah.",
        "Bagaimana cara kamu menerapkan nilai Persatuan Indonesia (sila ke-3) dalam kehidupan sehari-hari di sekolah?",
        "Ceritakan sikap seperti berteman tanpa membeda-bedakan suku, mengikuti upacara dengan khidmat, atau menjaga kerukunan."
      );

    case 10:
      return makeNext(
        11,
        "Tahap 11",
        `Bagus sekali, ${firstName}! Kebiasaan "${quote}" sangat membantu menjaga suasana kelas tetap nyaman. Sekarang bayangkan jika suatu hari muncul perbedaan yang memicu pertengkaran.`,
        "Menguji tindakan nyata menjaga persatuan ketika terjadi perselisihan antar teman.",
        "Jika kamu melihat ada dua teman yang berbeda latar belakang atau suku sedang berselisih di sekolah, tindakan nyata apa yang akan kamu lakukan?",
        "Jelaskan langkah positif yang kamu lakukan untuk menjaga perdamaian dan kerukunan."
      );

    case 11:
      return makeNext(
        12,
        "Tahap 12",
        `Bijaksana sekali, ${firstName} ("${quote}"). Selain menjaga kerukunan, wujud nyata persatuan Indonesia yang sangat terkenal adalah gotong royong. Yuk ceritakan pengalamanmu!`,
        "Menghubungkan kerukunan sosial dengan budaya gotong royong sehari-hari.",
        "Sebutkan contoh kegiatan gotong royong atau kerja bakti di sekolah maupun di lingkungan rumah yang biasa kamu ikuti!",
        "Ceritakan aktivitas kerja sama membersihkan kelas, lingkungan rumah, atau membantu kegiatan bersama."
      );

    case 12:
      return makeNext(
        13,
        "Tahap 13",
        `Keren, ${firstName}! Pengalaman "${quote}" menumbuhkan rasa kepedulian antar sesama manusia. Kepedulian dan adab terhadap sesama adalah inti dari sila ke-2 Pancasila.`,
        "Menyambung nilai kepedulian gotong royong menuju sila ke-2 Pancasila.",
        "Bagaimana bunyi sila ke-2 dalam Pancasila?",
        "Tuliskan bunyi lengkap sila kedua Pancasila dengan benar."
      );

    case 13:
      return makeNext(
        14,
        "Tahap 14",
        isStrong
          ? `Benar sekali, ${firstName}! "${quote}" mengingatkan kita untuk selalu memperlakukan sesama dengan adil dan penuh adab. Coba ceritakan wujudnya dalam keseharianmu ya.`
          : `Baik ${firstName}, pengingat kecil dari Pak Asari: bunyi sila ke-2 adalah Kemanusiaan yang adil dan beradab. Sekarang mari kita bahas contoh penerapannya ya!`,
        "Menghubungkan bunyi sila ke-2 dengan perilaku kemanusiaan sehari-hari.",
        "Sebutkan contoh nyata penerapan sila ke-2 Pancasila terhadap teman atau orang-orang di sekitarmu dalam kehidupan sehari-hari!",
        "Misalnya membantu teman yang kesulitan, menjenguk teman sakit, berbagi, atau berbicara dengan ramah."
      );

    case 14:
      return makeNext(
        15,
        "Tahap 15",
        `Mulia sekali, ${firstName} ("${quote}"). Salah satu ujian nyata sikap kemanusiaan di kalangan pelajar SMP adalah menghadapi perundungan atau ejekan. Bagaimana sikapmu?`,
        "Menguji penerapan nilai kemanusiaan dalam menghadapi kasus perundungan di sekolah.",
        "Jika di sekolah kamu melihat ada teman yang diejek atau dirundung (dibully) oleh teman lain, apa yang akan kamu lakukan?",
        "Tuliskan tindakan nyata untuk menolong teman dan menghentikan perundungan secara bijak."
      );

    case 15:
      return makeNext(
        16,
        "Tahap 16",
        `Pak Asari salut dengan kepedulianmu, ${firstName} ("${quote}"). Selain kepada sesama teman, sikap beradab juga sangat tampak dari cara kita menghormati orang yang lebih tua.`,
        "Memperdalam nilai keberadaban sila ke-2 terhadap orang tua dan guru.",
        "Bagaimana contoh sikap sopan santun dan rasa hormat kepada orang tua serta guru yang biasa kamu lakukan setiap hari?",
        "Ceritakan kebiasaan santun seperti memberi salam, berbicara lembut, patuh, dan membantu orang tua."
      );

    case 16:
      return makeNext(
        17,
        "Tahap 17",
        `Indah sekali kebiasaanmu, ${firstName} ("${quote}"). Dari tahap 1 sampai 16 kamu sudah membahas sikap adil, musyawarah, persatuan, dan sopan santun. Sebelum masuk ke fondasi pertama Pancasila, coba renungkan satu hal ini.`,
        "Menjembatani seluruh pengamalan nilai sosial (Sila 5, 4, 3, 2) menuju fondasi Sila Pertama.",
        "Menurutmu, mengapa semua perbuatan baik seperti bersikap adil, rukun, dan sopan santun kepada sesama perlu dilandasi oleh keimanan kepada Tuhan Yang Maha Esa?",
        "Uraikan pendapatmu secara singkat tentang hubungan iman kepada Tuhan dengan akhlak sehari-hari."
      );

    case 17:
      return makeNext(
        18,
        "Tahap 18",
        `Pemikiran yang sangat baik, ${firstName}! Kamu menuliskan "${quote}". Sekarang kita tiba pada fondasi utama yang menjiwai seluruh sila lainnya, yaitu sila pertama Pancasila.`,
        "Memasuki inti bahasan sila pertama Pancasila setelah memahami penerapan nilai sehari-hari.",
        "Bagaimana bunyi sila pertama (sila ke-1) dalam Pancasila?",
        "Tuliskan bunyi sila pertama Pancasila dengan tepat."
      );

    case 18:
      return makeNext(
        19,
        "Tahap 19",
        isStrong
          ? `Tepat sekali, ${firstName}! "${quote}" adalah fondasi utama kehidupan bangsa kita. Sekarang kita masuk ke pertanyaan inti tentang praktik ibadahmu sehari-hari.`
          : `Terima kasih ${firstName}, bunyi sila pertama adalah Ketuhanan Yang Maha Esa. Sekarang mari kita masuk ke pertanyaan inti tentang penerapannya dalam keseharianmu.`,
        "Menggali praktik nyata penerapan sila pertama Pancasila sesuai agama siswa.",
        "Apa yang kamu lakukan di kehidupan sehari-hari pada penerapan sila Pancasila yang pertama?",
        "Ceritakan ibadah atau sikap ketuhanan yang kamu lakukan sehari-hari sesuai agamamu (misalnya sholat, mengaji, puasa, berdoa, ibadah di gereja, pura, vihara, atau klenteng)."
      );

    case 19: {
      let nextQuestion =
        "Agama apa yang kamu anut, dan apakah kamu rutin melaksanakan ibadah pokok agamamu setiap hari?";
      let bridge = `Terima kasih sudah berbagi cerita, ${firstName}. Pak Asari mencatat jawabanmu "${quote}". Supaya Pak Asari bisa menyesuaikan pertanyaan selanjutnya dengan agamamu, coba jawab pertanyaan berikut dengan jujur ya.`;

      if (religion === "islam") {
        nextQuestion = "Apakah kamu melaksanakan ibadah sholat?";
        bridge = `Bagus sekali, ${firstName}, kamu menyebutkan "${quote}" sebagai penerapan sila pertama! Karena kamu beragama Islam, mari kita fokus pada ibadah pokok yaitu sholat. Jawablah dengan jujur ya.`;
      } else if (religion === "kristen") {
        nextQuestion =
          "Apakah kamu rutin melaksanakan ibadah hari Minggu di gereja dan berdoa setiap hari?";
        bridge = `Bagus sekali, ${firstName}, kamu menyebutkan "${quote}" sebagai wujud penerapan sila pertama! Mari kita dalami konsistensi ibadahmu sehari-hari dengan jujur ya.`;
      } else if (religion === "hindu") {
        nextQuestion =
          "Apakah kamu rutin melaksanakan sembahyang Puja Tri Sandhya dalam kehidupan sehari-hari?";
        bridge = `Bagus sekali, ${firstName}, kamu menyebutkan "${quote}" sebagai penerapan sila pertama! Mari kita dalami kebiasaan sembahyangmu sehari-hari dengan jujur ya.`;
      } else if (religion === "buddha") {
        nextQuestion =
          "Apakah kamu rutin melaksanakan Puja Bakti atau doa harian sesuai ajaran Buddha?";
        bridge = `Bagus sekali, ${firstName}, kamu menyebutkan "${quote}" sebagai penerapan sila pertama! Mari kita dalami praktik Puja Bakti dan ibadah harianmu dengan jujur ya.`;
      } else if (religion === "konghucu") {
        nextQuestion =
          "Apakah kamu rutin melaksanakan sembahyang dan doa syukur kepada Tian setiap hari?";
        bridge = `Bagus sekali, ${firstName}, kamu menyebutkan "${quote}" sebagai penerapan sila pertama! Mari kita dalami kebiasaan sembahyang dan bakti harianmu dengan jujur ya.`;
      }

      return makeNext(
        20,
        "Tahap 20",
        bridge,
        "Menghubungkan penerapan sila pertama dengan konfirmasi praktik ibadah harian sesuai agama.",
        nextQuestion,
        "Jawablah dengan jujur sesuai kebiasaan ibadahmu sehari-hari."
      );
    }

    case 20: {
      let nextQuestion =
        "Berapa kali atau pada hari apa saja ibadah wajib/utama dalam agamamu dilaksanakan, dan apa nama kitab sucinya?";
      let answerGuide = "Tuliskan jawaban singkat dan tepat sesuai ketentuan agamamu.";

      if (religion === "islam") {
        nextQuestion =
          "Ada berapa kali umat Islam melaksanakan ibadah sholat wajib dalam sehari semalam?";
        answerGuide = "Sebutkan jumlah berapa kali sholat wajib dilaksanakan dalam sehari semalam.";
      } else if (religion === "kristen") {
        nextQuestion =
          "Setiap hari apa umat Kristen/Katolik melaksanakan ibadah bersama utama di gereja, dan apa nama kitab suci yang menjadi pedoman iman?";
        answerGuide = "Sebutkan hari ibadah utama di gereja dan nama kitab sucinya.";
      } else if (religion === "hindu") {
        nextQuestion =
          "Berapa kali umat Hindu melaksanakan sembahyang Puja Tri Sandhya dalam sehari?";
        answerGuide = "Sebutkan jumlah pelaksanaan Puja Tri Sandhya dalam sehari.";
      } else if (religion === "buddha") {
        nextQuestion =
          "Apa nama kitab suci agama Buddha dan ada berapa aturan moral dasar dalam Pancasila Buddhis?";
        answerGuide = "Sebutkan nama kitab suci agama Buddha dan jumlah sila dalam Pancasila Buddhis.";
      } else if (religion === "konghucu") {
        nextQuestion =
          "Apa nama tempat ibadah bersama umat Konghucu dan apa nama kitab suci pokoknya?";
        answerGuide = "Sebutkan nama tempat ibadah dan kitab suci agama Konghucu.";
      }

      const bridge = isStrong
        ? `Terima kasih atas jawaban jujurmu, ${firstName} ("${quote}"). Kalau kamu rutin melaksanakannya, tentu kamu paham ketentuannya. Yuk jawab pertanyaan berikut!`
        : `Pak Asari menghargai kejujuranmu, ${firstName} ("${quote}"). Mari kita cek juga pemahamanmu tentang ketentuan dasar ibadah berikut ini ya.`;

      return makeNext(
        21,
        "Tahap 21",
        bridge,
        "Menguji pemahaman ketentuan dasar ibadah yang terhubung dengan pengakuan Tahap 20.",
        nextQuestion,
        answerGuide
      );
    }

    case 21: {
      let nextQuestion =
        "Sebutkan rincian kegiatan utama yang biasa kamu lakukan saat melaksanakan ibadah harianmu!";
      let answerGuide = "Tuliskan rincian ibadahmu dengan jelas dan lengkap.";

      if (religion === "islam") {
        nextQuestion = "Sebutkan sholat wajib apa saja semua yang dilaksanakan umat Islam!";
        answerGuide = "Tuliskan kelima nama sholat wajib sehari semalam secara lengkap.";
      } else if (religion === "kristen") {
        nextQuestion =
          "Sebutkan kegiatan atau unsur utama yang biasa dilakukan saat beribadah di gereja dan saat berdoa pribadi di rumah!";
        answerGuide = "Misalnya memuji Tuhan, membaca Alkitab, mendengarkan firman, dan berdoa.";
      } else if (religion === "hindu") {
        nextQuestion =
          "Sebutkan ketiga waktu pelaksanaan sembahyang Puja Tri Sandhya dalam sehari!";
        answerGuide = "Sebutkan pembagian tiga waktu pelaksanaan Puja Tri Sandhya.";
      } else if (religion === "buddha") {
        nextQuestion =
          "Sebutkan minimal tiga kegiatan utama yang biasa dilakukan saat melaksanakan Puja Bakti!";
        answerGuide = "Sebutkan rangkaian kegiatan saat beribadah Puja Bakti.";
      } else if (religion === "konghucu") {
        nextQuestion =
          "Sebutkan contoh nyata sikap bakti (Xiao) dan doa syukur kepada Tian yang kamu lakukan sehari-hari!";
        answerGuide = "Berikan contoh sikap bakti kepada orang tua dan syukur kepada Tian.";
      }

      const bridge = isStrong
        ? `Tepat sekali, ${firstName}! Kamu menjawab "${quote}". Supaya Pak Asari semakin yakin dengan kebiasaan ibadahmu, sekarang coba sebutkan rinciannya ya.`
        : `Pak Asari mencatat jawabanmu "${quote}", ${firstName}. Mari kita lanjut ke tahap berikutnya untuk mengecek rincian ibadahnya ya.`;

      return makeNext(
        22,
        "Tahap 22",
        bridge,
        "Meminta rincian konkret sebagai lanjutan dari ketentuan ibadah sebelumnya.",
        nextQuestion,
        answerGuide
      );
    }

    case 22: {
      let nextQuestion =
        "Pada waktu atau momen apa saja kamu biasanya melaksanakan ibadah atau doa harian di rumah?";
      let answerGuide = "Ceritakan waktu pelaksanaan ibadah harianmu secara spesifik.";

      if (religion === "islam") {
        nextQuestion = "Sholat apa yang dilaksanakan pada jam 3 sore hari?";
        answerGuide = "Sebutkan nama sholat wajib yang dikerjakan sekitar jam 3 sore (15.00).";
      } else if (religion === "kristen") {
        nextQuestion =
          "Pada momen apa saja kamu membiasakan berdoa setiap hari di rumah, dan berikan satu contoh nyata sikap kasih kepada teman di sekolah!";
        answerGuide = "Sebutkan kebiasaan waktu berdoa harian dan contoh sikap kasih di sekolah.";
      } else if (religion === "hindu") {
        nextQuestion =
          "Pada jam berapa biasanya sembahyang Puja Tri Sandhya waktu siang dilaksanakan?";
        answerGuide = "Sebutkan perkiraan jam pelaksanaan Puja Tri Sandhya siang hari.";
      } else if (religion === "buddha") {
        nextQuestion =
          "Apa arti aturan pertama dalam Pancasila Buddhis dan bagaimana kamu menerapkannya di sekolah?";
        answerGuide = "Jelaskan makna sila pertama Pancasila Buddhis beserta contohnya di sekolah.";
      } else if (religion === "konghucu") {
        nextQuestion =
          "Bagaimana cara kamu menerapkan nilai cinta kasih (Ren) dan kejujuran (Xin) kepada teman-teman di kelas?";
        answerGuide = "Berikan contoh nyata sikap cinta kasih dan kejujuran di sekolah.";
      }

      const bridge = isStrong
        ? `Hebat, ${firstName}! Kamu sudah menyebutkan "${quote}". Sekarang Pak Asari ingin mengecek ketepatan waktu pelaksanaannya ya.`
        : `Baik ${firstName}, jawabanmu "${quote}" sudah Pak Asari catat. Mari kita lanjut ke pertanyaan verifikasi berikutnya.`;

      return makeNext(
        23,
        "Tahap 23",
        bridge,
        "Menguji konsistensi praktik dan ketepatan waktu ibadah dari rincian sebelumnya.",
        nextQuestion,
        answerGuide
      );
    }

    case 23: {
      let nextQuestion =
        "Bagaimana caramu menjaga kedisiplinan agar tidak melupakan waktu ibadah di tengah kesibukan belajar dan bermain?";
      let answerGuide = "Ceritakan caramu mengatur waktu ibadah harian dengan disiplin.";

      if (religion === "islam") {
        nextQuestion = "Sholat Maghrib dilaksanakan pada jam berapa?";
        answerGuide = "Sebutkan perkiraan jam atau waktu pelaksanaan Sholat Maghrib.";
      } else if (religion === "kristen") {
        nextQuestion =
          "Bagaimana caramu menjaga kedisiplinan waktu doa dan membaca Alkitab di tengah jadwal sekolah dan bermain?";
        answerGuide = "Ceritakan kebiasaanmu mengatur waktu doa dan membaca Alkitab.";
      } else if (religion === "hindu") {
        nextQuestion =
          "Pada jam berapa sembahyang Puja Tri Sandhya waktu sore atau petang dilaksanakan?";
        answerGuide = "Sebutkan perkiraan jam pelaksanaan Puja Tri Sandhya sore/petang.";
      } else if (religion === "buddha") {
        nextQuestion =
          "Hari raya besar apa yang diperingati umat Buddha untuk mengenang kelahiran dan pencerahan Sang Buddha?";
        answerGuide = "Sebutkan nama hari raya besar agama Buddha dengan tepat.";
      } else if (religion === "konghucu") {
        nextQuestion =
          "Sebutkan salah satu hari raya besar agama Konghucu dan makna syukur yang biasa dilakukan keluargamu!";
        answerGuide = "Sebutkan hari raya Konghucu beserta maknanya.";
      }

      const bridge = isStrong
        ? `Bagus sekali, ${firstName}! Jawabanmu "${quote}" tepat sekali. Tinggal dua tahap lagi sebelum rapor lengkapmu selesai ya!`
        : `Terima kasih sudah menjawab "${quote}", ${firstName}. Yuk kita lanjut ke pertanyaan berikutnya ya!`;

      return makeNext(
        24,
        "Tahap 24",
        bridge,
        "Melanjutkan verifikasi waktu dan ketepatan praktik ibadah harian.",
        nextQuestion,
        answerGuide
      );
    }

    case 24:
    default: {
      const bridge = isStrong
        ? `Luar biasa, ${firstName}! Jawabanmu "${quote}" sudah sangat tepat. Ini adalah pertanyaan terakhir (Tahap 25) sebelum Pak Asari menyusun Rapor Capaian dan Lencana Penghargaanmu!`
        : `Terima kasih atas jawabanmu "${quote}", ${firstName}. Sekarang kita masuk ke pertanyaan terakhir (Tahap 25) sebagai penutup ujian berjenjang kita!`;

      return makeNext(
        25,
        "Tahap 25",
        bridge,
        "Menutup rangkaian 25 tahap dengan sikap toleransi antarumat beragama dan komitmen penerapan Pancasila.",
        "Sebagai pertanyaan terakhir, bagaimana sikap nyatamu jika ada teman yang berbeda agama sedang beribadah di sekolah, dan apa komitmenmu untuk terus menerapkan nilai Pancasila dalam kehidupan sehari-hari?",
        "Tuliskan sikap nyata menghormati teman berbeda agama beserta komitmenmu sehari-hari."
      );
    }
  }
}

function avg(nums: number[], fallback = 75): number {
  if (nums.length === 0) return fallback;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

/**
 * Computes mathematically fair, proportional objective baselines across ALL stages
 * so 1 minor slip (e.g., 24/25 or 8/9 correct) NEVER unfairly turns a student's
 * rubric or overall score into Tidak Tuntas!
 */
export function computePancasilaObjectiveSummary(
  history: HistoryTurnInput[],
  latestAnswer: string
): PancasilaObjectiveSummary {
  const fullHistory: HistoryTurnInput[] = history.map((item, idx) =>
    idx === history.length - 1
      ? { ...item, studentAnswer: latestAnswer }
      : item
  );

  const religion = detectReligion(fullHistory);
  const stageScores: { stageNumber: number; score: number }[] = [];
  let lastEval: StageEvaluationResult = {
    score: 85,
    briefFeedback: "Tahap terakhir telah dievaluasi dengan baik.",
    keyPointExtracted: `Tahap akhir: "${truncateQuote(latestAnswer)}"`,
  };

  for (const item of fullHistory) {
    const num = Number(item.stageNumber) || stageScores.length + 1;
    const ans = String(item.studentAnswer || "");
    const evaluated = evaluatePancasila25Stage(num, ans, religion);
    stageScores.push({ stageNumber: num, score: evaluated.score });
    if (num === (fullHistory[fullHistory.length - 1]?.stageNumber ?? fullHistory.length)) {
      lastEval = evaluated;
    }
  }

  const getScore = (stageNum: number) =>
    stageScores.find((s) => s.stageNumber === stageNum)?.score;

  const pickScores = (nums: number[]) =>
    nums.map(getScore).filter((v): v is number => typeof v === "number");

  const is25Stage = fullHistory.length >= 15;

  const silaStages = is25Stage ? [1, 2, 5, 9, 13, 18] : [1, 2, 3];
  const dailyStages = is25Stage
    ? [3, 4, 6, 7, 8, 10, 11, 12, 14, 15, 16, 17, 25]
    : [4];
  const worshipStages = is25Stage ? [19, 20, 21, 22, 23, 24] : [4, 5, 6, 7, 8, 9];

  const silaKnowledge = avg(pickScores(silaStages), 75);
  const dailyApplication = avg(pickScores(dailyStages), 75);
  const worshipConsistency = avg(pickScores(worshipStages), 75);

  // Honesty & clarity: evaluated proportionally on sincere, non-evasive answers across all stages
  const clarityScores = fullHistory.map((item) => {
    const norm = normalizeText(String(item.studentAnswer || ""));
    if (isEvasiveAnswer(norm)) return 30;
    const wc = wordCount(norm);
    if (wc >= 4) return 96;
    if (wc >= 2) return 88;
    return 80; // Concise single-word factual answers like "Ashar", "5", "Iya" are honest & clear!
  });
  const clarityRaw = avg(clarityScores, 85);
  // Slight alignment with overall correctness so completely random/wrong answers don't get 96
  const allAvg = avg(
    stageScores.map((s) => s.score),
    75
  );
  const honestyClarity = Math.round(clarityRaw * 0.65 + allAvg * 0.35);

  const computedOverallRaw = Math.round(
    silaKnowledge * 0.25 +
      dailyApplication * 0.35 +
      worshipConsistency * 0.25 +
      honestyClarity * 0.15
  );

  const correctCount = stageScores.filter((s) => s.score >= 65).length;
  const totalAnswered = stageScores.length;

  // Fair Ketuntasan: Tuntas if proportional weighted score > 60 (even with 1-3 minor slips!)
  const isFairlyTuntas = computedOverallRaw > 60;
  const computedOverall = isFairlyTuntas
    ? Math.max(61, Math.min(100, computedOverallRaw))
    : Math.min(50, Math.max(15, computedOverallRaw));

  return {
    religion,
    totalAnswered,
    correctCount,
    stageScores,
    rubricBaselines: {
      silaKnowledge,
      dailyApplication,
      worshipConsistency,
      honestyClarity,
    },
    computedOverall,
    isFairlyTuntas,
    lastStageEvaluation: lastEval,
  };
}

function getReligionClosingCounsel(
  religion: DetectedReligion,
  isTuntas: boolean,
  firstName: string
): string {
  switch (religion) {
    case "islam":
      return isTuntas
        ? `Pertahankanlah ibadah sholat lima waktu dengan tertib karena sholat adalah tiang agama dan bentuk syukur kepada Allah SWT, serta teruslah berakhlak mulia kepada sesama.`
        : `Mulailah membiasakan sholat lima waktu (Subuh, Dzuhur, Ashar, Maghrib, dan Isya) dengan ikhlas karena sholat menjaga hati dan perbuatan kita di hadapan Allah SWT.`;
    case "kristen":
      return isTuntas
        ? `Teruslah setia berdoa setiap hari, membaca Alkitab, beribadah di gereja, dan memancarkan kasih Kristus kepada sesama.`
        : `Biasakanlah meluangkan waktu berdoa setiap hari, rajin beribadah di gereja, dan mengamalkan hukum kasih kepada sesama mulai hari ini, ${firstName}.`;
    case "hindu":
      return isTuntas
        ? `Teruslah tekun melaksanakan Puja Tri Sandhya pagi, siang, dan sore sebagai wujud bhakti kepada Ida Sang Hyang Widhi Wasa serta menjaga keharmonisan Tri Hita Karana.`
        : `Mari biasakan kembali melaksanakan Puja Tri Sandhya tiga kali sehari dan berpegang pada jalan Dharma sebagai wujud bhakti kepada Ida Sang Hyang Widhi Wasa.`;
    case "buddha":
      return isTuntas
        ? `Teruslah memupuk kebajikan melalui Puja Bakti, mengamalkan Pancasila Buddhis, serta memancarkan cinta kasih universal (Metta) kepada semua teman.`
        : `Mari mulai lebih konsisten melaksanakan Puja Bakti, menjaga ucapan dan perbuatan sesuai Pancasila Buddhis, serta menumbuhkan cinta kasih di jalan Dharma.`;
    case "konghucu":
      return isTuntas
        ? `Pertahankanlah rasa syukur kepada Tian melalui sembahyang yang tulus, sikap bakti (Xiao) kepada orang tua, serta cinta kasih (Ren) dan kejujuran (Xin).`
        : `Mari biasakan bersyukur dan bersembahyang kepada Tian, memperkuat bakti (Xiao) kepada orang tua, serta melatih cinta kasih (Ren) mulai hari ini.`;
    default:
      return isTuntas
        ? `Teruslah menjaga ketaatan beribadah sesuai ajaran agamamu dengan ikhlas dan menebarkan kebaikan kepada semua teman di sekolah.`
        : `Mari mulai membiasakan ibadah rutin sesuai ajaran agamamu dan mengamalkan nilai-nilai luhur Pancasila secara nyata setiap hari.`;
  }
}

export function buildResilientPancasilaReport(
  studentName: string,
  summary: PancasilaObjectiveSummary
) {
  const firstName = studentName.trim().split(/\s+/)[0] || "Ananda";
  const predicate = !summary.isFairlyTuntas
    ? "Tidak Tuntas"
    : summary.computedOverall >= 85
      ? "Tuntas — Sangat Baik"
      : "Tuntas — Baik";

  const counsel = getReligionClosingCounsel(
    summary.religion,
    summary.isFairlyTuntas,
    firstName
  );

  const closingMessage = summary.isFairlyTuntas
    ? `Selamat, ${firstName}! Berdasarkan seluruh ${summary.totalAnswered} tahap ujian (${summary.correctCount} tahap dijawab dengan tepat dan jujur), Bapak menyimpulkan bahwa kamu sudah memahami dan menerapkan nilai-nilai Pancasila dalam kehidupan sehari-hari sehingga dinyatakan ${predicate}. ${counsel}`
    : `Terima kasih atas kejujuranmu, ${firstName}. Berdasarkan hasil ${summary.totalAnswered} tahap ujian, capaianmu masih berstatus Tidak Tuntas karena masih banyak bagian penerapan Pancasila dan ibadah harian yang perlu diperbaiki. Jangan berkecil hati—${counsel}`;

  const { silaKnowledge, dailyApplication, worshipConsistency, honestyClarity } =
    summary.rubricBaselines;

  const strengths: string[] = [];
  if (silaKnowledge >= 75) {
    strengths.push("Menguasai bunyi dan makna sila-sila Pancasila dengan baik.");
  }
  if (dailyApplication >= 75) {
    strengths.push("Mampu memberikan contoh nyata penerapan nilai Pancasila di rumah dan sekolah.");
  }
  if (worshipConsistency >= 75) {
    strengths.push("Menunjukkan konsistensi dan pemahaman yang baik terhadap ibadah sesuai ajaran agama.");
  }
  if (honestyClarity >= 75 && strengths.length < 3) {
    strengths.push("Menjawab seluruh rangkaian pertanyaan dengan jujur, sopan, dan jelas.");
  }
  if (strengths.length === 0) {
    strengths.push("Telah berpartisipasi menyelesaikan seluruh rangkaian tahap ujian bersama Pak Asari.");
  }

  const growthAreas: string[] = [];
  if (silaKnowledge < 90) {
    growthAreas.push("Perkuat kembali ketepatan hafalan bunyi dan lambang seluruh sila Pancasila.");
  }
  if (dailyApplication < 90) {
    growthAreas.push("Perkaya penerapan nilai gotong royong, musyawarah, dan adab sopan santun sehari-hari.");
  }
  if (worshipConsistency < 90) {
    growthAreas.push("Perhatikan kembali rincian dan ketepatan waktu pelaksanaan ibadah wajib harian.");
  }
  if (growthAreas.length < 2) {
    growthAreas.push("Pertahankan konsistensi ibadah dan sikap saling menghormati di sekolah maupun di rumah.");
  }

  return {
    isComplete: true as const,
    previousEvaluation: summary.lastStageEvaluation,
    finalReport: {
      overallScore: summary.computedOverall,
      predicate,
      closingMessage,
      strengths: strengths.slice(0, 3),
      growthAreas: growthAreas.slice(0, 3),
      rubricBreakdown: [
        {
          criterion: "Penguasaan Bunyi & Makna Sila Pancasila",
          score: silaKnowledge,
          note:
            silaKnowledge >= 85
              ? "Hafalan bunyi dan lambang sila Pancasila sangat tepat dan akurat."
              : silaKnowledge > 60
                ? "Sebagian besar bunyi sila Pancasila sudah dikuasai dengan baik, tinggal merapikan detail kecil."
                : "Masih perlu mempelajari ulang bunyi dan makna sila-sila Pancasila secara teliti.",
        },
        {
          criterion: "Penerapan Pancasila Sehari-hari",
          score: dailyApplication,
          note:
            dailyApplication >= 85
              ? "Contoh sikap adil, musyawarah, persatuan, sopan santun, dan toleransi sangat konkret."
              : dailyApplication > 60
                ? "Penerapan nilai Pancasila dalam keseharian sudah cukup baik dan dapat terus ditingkatkan."
                : "Perlu lebih banyak membiasakan penerapan nyata nilai Pancasila di rumah dan sekolah.",
        },
        {
          criterion: "Konsistensi & Verifikasi Ibadah",
          score: worshipConsistency,
          note:
            worshipConsistency >= 85
              ? "Pengakuan praktik ibadah dan pemahaman ketentuannya selaras serta konsisten."
              : worshipConsistency > 60
                ? "Sebagian besar verifikasi ibadah dijawab dengan benar; perbaiki sedikit bagian yang sempat meleset."
                : "Konsistensi praktik ibadah dan pemahaman ketentuannya masih perlu dibina lebih rutin.",
        },
        {
          criterion: "Kejujuran & Kejelasan Jawaban",
          score: honestyClarity,
          note:
            honestyClarity >= 85
              ? "Seluruh rangkaian jawaban disampaikan secara jujur, lugas, dan mudah dipahami."
              : honestyClarity > 60
                ? "Jawaban cukup jelas dan jujur; usahakan uraian yang semakin runtut di kesempatan berikutnya."
                : "Jawaban masih banyak yang terlalu singkat atau belum menjawab inti pertanyaan.",
        },
      ],
    },
  };
}

