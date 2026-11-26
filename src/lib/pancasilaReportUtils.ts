import { CompletedExamRecord, ExamTurn } from "../types/exam";

export type StudentReligion =
  | "islam"
  | "kristen"
  | "hindu"
  | "buddha"
  | "konghucu"
  | "umum";

export interface ReligiousAdvice {
  religion: StudentReligion;
  religionLabel: string;
  heading: string;
  advice: string;
  principleQuote: string;
}

export interface AchievementBadgeInfo {
  id: "gold" | "emerald" | "pledge" | "tunas";
  title: string;
  subtitle: string;
  tierLabel: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ribbonHex: string;
  bgTintClass: string;
  borderClass: string;
  textClass: string;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectStudentReligionFromTurns(turns: ExamTurn[]): StudentReligion {
  const is25Stage = turns.some((t) => t.stageNumber >= 18);
  const relevantTurns = is25Stage ? turns.filter((t) => t.stageNumber >= 19) : turns;
  const combined = (relevantTurns.length > 0 ? relevantTurns : turns)
    .map((t) => normalize(`${t.studentAnswer || ""} ${t.question || ""}`))
    .join(" ");

  if (
    /\b(islam|muslim|sholat|salat|solat|shlat|mengaji|ngaji|quran|alquran|puasa|masjid|mushola|musholla|dzikir|zikir|subuh|dzuhur|zuhur|duhur|ashar|asar|maghrib|magrib|isya)\b/.test(
      combined
    )
  ) {
    return "islam";
  }
  if (
    /\b(kristen|katolik|katholik|protestan|gereja|alkitab|misa|kebaktian|yesus|kristus|sekolah minggu|pendeta|pastor|rosario|natal|paskah)\b/.test(
      combined
    )
  ) {
    return "kristen";
  }
  if (
    /\b(hindu|pura|tri sandhya|trisandhya|canang|banten|nyepi|galungan|kuningan|widhi|weda)\b/.test(
      combined
    )
  ) {
    return "hindu";
  }
  if (
    /\b(buddha|budha|buddhis|vihara|wihara|puja bakti|pujabakti|tripitaka|paritta|waisak|meditasi|bhikkhu|dharma)\b/.test(
      combined
    )
  ) {
    return "buddha";
  }
  if (
    /\b(konghucu|khonghucu|klenteng|kelenteng|litang|tian|dupa|hio|imlek|kongzi|xiao|si shu|wu jing)\b/.test(
      combined
    )
  ) {
    return "konghucu";
  }
  return "umum";
}

export function getReligiousAdvice(
  religion: StudentReligion,
  isTuntas: boolean,
  studentName: string
): ReligiousAdvice {
  const firstName = studentName.trim().split(/\s+/)[0] || "Nak";

  switch (religion) {
    case "islam":
      return {
        religion,
        religionLabel: "Ajaran Agama Islam",
        heading: "Nasehat Pak Asari Sesuai Ajaran Islam",
        advice: isTuntas
          ? `Alhamdulillah, ${firstName}. Teruslah menjaga sholat wajib lima waktu tepat pada waktunya karena sholat adalah tiang agama sekaligus bukti syukur kita kepada Allah SWT. Biasakan pula membaca Al-Qur'an, berbakti kepada orang tua, dan menghormati teman yang berbeda keyakinan sebagai wujud nyata Sila Pertama Pancasila.`
          : `Nak ${firstName}, tidak ada kata terlambat untuk memperbaiki diri di hadapan Allah SWT. Mulailah membiasakan sholat lima waktu (Subuh, Dzuhur, Ashar, Maghrib, dan Isya) dengan hati yang ikhlas, karena sholat menjaga kita dari perbuatan buruk dan menenangkan hati. Jadikan hari ini titik awal perubahanmu untuk mengamalkan ajaran Islam dan nilai Pancasila.`,
        principleQuote: "“Dirikanlah sholat, sesungguhnya sholat itu mencegah dari perbuatan keji dan mungkar.”",
      };
    case "kristen":
      return {
        religion,
        religionLabel: "Ajaran Agama Kristen / Katolik",
        heading: "Nasehat Pak Asari Sesuai Ajaran Kristen / Katolik",
        advice: isTuntas
          ? `Puji Tuhan, ${firstName}. Pertahankan kesetiaanmu dalam berdoa setiap hari, membaca Alkitab, dan beribadah di gereja. Teruslah memancarkan kasih Kristus melalui tutur kata yang lembut, jujur, serta sikap saling mengasihi dan menghargai sesama di sekolah sebagai teladan Sila Pertama Pancasila.`
          : `Nak ${firstName}, Tuhan selalu membuka pintu bagi setiap anak yang mau bertumbuh dan berubah lebih baik. Biasakanlah meluangkan waktu untuk berdoa setiap hari, rajin mengikuti ibadah di gereja, dan mewujudkan hukum kasih kepada sesama. Mulai hari ini, mari teguhkan imanmu lewat tindakan nyata sehari-hari.`,
        principleQuote: "“Kasihilah Tuhan, Allahmu, dengan segenap hatimu, dan kasihilah sesamamu manusia seperti dirimu sendiri.”",
      };
    case "hindu":
      return {
        religion,
        religionLabel: "Ajaran Agama Hindu",
        heading: "Nasehat Pak Asari Sesuai Ajaran Hindu",
        advice: isTuntas
          ? `Astungkara, ${firstName}. Teruslah tekun melaksanakan Puja Tri Sandhya pagi, siang, dan sore sebagai wujud bhakti kepada Ida Sang Hyang Widhi Wasa. Jaga keharmonisan Tri Hita Karana dengan berbuat dharma, menyayangi sesama, serta merawat alam sekitar sesuai nilai luhur Pancasila.`
          : `Nak ${firstName}, setiap langkah kebaikan dimulai dari niat tulus untuk berubah. Mari biasakan kembali melaksanakan Puja Tri Sandhya tiga kali sehari (pagi, siang, dan sore) dan selalu berpegang pada jalan Dharma. Dengan ketekunan bhakti kepada Ida Sang Hyang Widhi Wasa, hidupmu akan semakin damai dan selaras dengan Pancasila.`,
        principleQuote: "“Tri Kaya Parisudha: berpikir yang baik, berkata yang baik, dan berbuat yang baik.”",
      };
    case "buddha":
      return {
        religion,
        religionLabel: "Ajaran Agama Buddha",
        heading: "Nasehat Pak Asari Sesuai Ajaran Buddha",
        advice: isTuntas
          ? `Sadhu, ${firstName}. Teruslah memupuk kebajikan melalui Puja Bakti, melatih ketenangan batin, serta mengamalkan Pancasila Buddhis dalam pergaulan sehari-hari. Pancarkan cinta kasih universal (Metta) dan toleransi kepada semua teman tanpa membeda-bedakan sebagai wujud nyata nilai Pancasila.`
          : `Nak ${firstName}, kebijaksanaan tumbuh dari kesadaran untuk memperbaiki diri setiap hari. Biasakan meluangkan waktu untuk Puja Bakti, menjaga ucapan dan perbuatan sesuai Pancasila Buddhis, serta menumbuhkan cinta kasih kepada sesama. Mulai hari ini, mari melangkah lebih konsisten di jalan Dharma dan nilai Pancasila.`,
        principleQuote: "“Jangan melakukan segala bentuk kejahatan, perbanyaklah kebajikan, dan sucikan hati serta pikiran.”",
      };
    case "konghucu":
      return {
        religion,
        religionLabel: "Ajaran Agama Konghucu",
        heading: "Nasehat Pak Asari Sesuai Ajaran Konghucu",
        advice: isTuntas
          ? `Wei De Dong Tian, ${firstName}. Pertahankan rasa syukurmu kepada Tian melalui sembahyang yang tulus, sikap bakti (Xiao) kepada orang tua, serta ketulusan cinta kasih (Ren) dan kejujuran (Xin). Sikap berbudi luhurmu adalah cermin nyata pengamalan Sila Pertama Pancasila.`
          : `Nak ${firstName}, seorang yang berbudi luhur tidak takut mengakui kekurangan dan segera memperbaikinya. Mari biasakan bersyukur dan bersembahyang kepada Tian, memperkuat rasa bakti (Xiao) kepada orang tua, serta mempraktikkan cinta kasih (Ren) dan kerukunan di sekolah mulai hari ini.`,
        principleQuote: "“Hanya kebajikanlah yang berkenan kepada Tian; berusahalah memperbaiki diri setiap hari.”",
      };
    case "umum":
    default:
      return {
        religion: "umum",
        religionLabel: "Nilai Ketuhanan & Budi Pekerti",
        heading: "Nasehat Pak Asari Sesuai Nilai Ketuhanan",
        advice: isTuntas
          ? `Luar biasa, ${firstName}. Teruslah menjaga ketaatan beribadah sesuai ajaran agamamu dengan penuh keikhlasan dan disiplin. Jadikan ketakwaan kepada Tuhan Yang Maha Esa sebagai sumber semangat untuk selalu jujur, santun, dan menghormati teman-teman dari berbagai latar belakang agama.`
          : `Nak ${firstName}, setiap perubahan besar dimulai dari tekad kecil hari ini. Mari mulai lebih disiplin menjalankan ibadah wajib sesuai ajaran agamamu sendiri, memperbanyak doa dan rasa syukur kepada Tuhan Yang Maha Esa, serta mengamalkan sikap saling menghormati di rumah maupun di sekolah.`,
        principleQuote: "“Ketuhanan Yang Maha Esa diwujudkan melalui ibadah yang taat dan akhlak mulia kepada sesama.”",
      };
  }
}

export function getAchievementBadge(
  score: number,
  isTuntas: boolean,
  hasPledged: boolean
): AchievementBadgeInfo {
  if (isTuntas && score >= 85) {
    return {
      id: "gold",
      title: "Pelajar Pancasila Teladan",
      subtitle: "Konsisten Beribadah & Menguasai Nilai Pancasila",
      tierLabel: "Lencana Emas · Tuntas Sangat Baik",
      primaryHex: "#D97706",
      secondaryHex: "#F59E0B",
      accentHex: "#1D4ED8",
      ribbonHex: "#1E3A8A",
      bgTintClass: "from-amber-50 via-yellow-50/70 to-sky-50/70",
      borderClass: "border-amber-300",
      textClass: "text-amber-900",
    };
  }
  if (isTuntas) {
    return {
      id: "emerald",
      title: "Pengamal Nilai Pancasila",
      subtitle: "Menerapkan Sila Pertama dalam Keseharian",
      tierLabel: "Lencana Zamrud · Tuntas Baik",
      primaryHex: "#059669",
      secondaryHex: "#10B981",
      accentHex: "#0F766E",
      ribbonHex: "#065F46",
      bgTintClass: "from-emerald-50 via-teal-50/70 to-sky-50/60",
      borderClass: "border-emerald-300",
      textClass: "text-emerald-900",
    };
  }
  if (hasPledged) {
    return {
      id: "pledge",
      title: "Tekad Perubahan Pancasila",
      subtitle: "Berjanji Berubah & Mengamalkan Pancasila Setiap Hari",
      tierLabel: "Lencana Komitmen · Semangat Baru",
      primaryHex: "#4F46E5",
      secondaryHex: "#6366F1",
      accentHex: "#0EA5E9",
      ribbonHex: "#312E81",
      bgTintClass: "from-indigo-50 via-sky-50/80 to-violet-50/70",
      borderClass: "border-indigo-300",
      textClass: "text-indigo-950",
    };
  }
  return {
    id: "tunas",
    title: "Tunas Harapan Pancasila",
    subtitle: "Langkah Awal Memperbaiki Penerapan Nilai Pancasila",
    tierLabel: "Lencana Pembinaan · Perlu Pendalaman",
    primaryHex: "#E11D48",
    secondaryHex: "#F43F5E",
    accentHex: "#FB923C",
    ribbonHex: "#881337",
    bgTintClass: "from-rose-50 via-orange-50/60 to-amber-50/60",
    borderClass: "border-rose-200",
    textClass: "text-rose-950",
  };
}

export function getPledgeStorageKey(recordId: string): string {
  return `ruang_asari_pancasila_pledge_${recordId}`;
}

export function loadPledgeTimestamp(recordId: string): string | null {
  try {
    return localStorage.getItem(getPledgeStorageKey(recordId));
  } catch {
    return null;
  }
}

export function savePledgeTimestamp(recordId: string): string {
  const iso = new Date().toISOString();
  try {
    localStorage.setItem(getPledgeStorageKey(recordId), iso);
  } catch {
    // ignore quota errors
  }
  return iso;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

/**
 * Renders a crisp 1280x900 downloadable PNG Rapor Capaian & Lencana Penghargaan
 * directly in the browser using HTML5 Canvas (100% offline & iframe safe).
 */
export function downloadRaporCapaianPng(params: {
  record: CompletedExamRecord;
  badge: AchievementBadgeInfo;
  advice: ReligiousAdvice;
  isTuntas: boolean;
  pledgedAt: string | null;
  formattedDate: string;
}) {
  const { record, badge, advice, isTuntas, pledgedAt, formattedDate } = params;
  const { config, report } = record;

  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 900;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clean off-white ceremonial paper background
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, 1280, 900);

  // Outer card frame
  drawRoundedRect(ctx, 32, 32, 1216, 836, 24);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E2E8F0";
  ctx.stroke();

  // Top gradient ceremonial banner
  ctx.save();
  drawRoundedRect(ctx, 32, 32, 1216, 152, 24);
  ctx.clip();
  const headerGrad = ctx.createLinearGradient(32, 32, 1248, 184);
  headerGrad.addColorStop(0, "#1E3A8A");
  headerGrad.addColorStop(0.55, "#4338CA");
  headerGrad.addColorStop(1, "#0F766E");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(32, 32, 1216, 152);
  ctx.restore();

  // Banner Typography
  ctx.fillStyle = "#BAE6FD";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("RAPOR CAPAIAN & LENCANA PENGHARGAAN · RUANG ASARI", 76, 82);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 34px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${config.subject} (${config.educationLevel})`, 76, 126);

  ctx.fillStyle = "#E0E7FF";
  ctx.font = "500 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Tanggal Selesai: ${formattedDate}  ·  Penguji: Pak Asari, Robot Guru`, 76, 158);

  // LEFT COLUMN: Drawn Ceremonial Medallion Badge
  drawRoundedRect(ctx, 72, 214, 370, 460, 20);
  const badgeCardGrad = ctx.createLinearGradient(72, 214, 442, 674);
  badgeCardGrad.addColorStop(0, "#FFFFFF");
  badgeCardGrad.addColorStop(1, isTuntas ? "#ECFDF5" : pledgedAt ? "#EEF2FF" : "#FFF1F2");
  ctx.fillStyle = badgeCardGrad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();

  // Ribbon tails behind medal
  const cx = 257;
  const cy = 350;
  ctx.fillStyle = badge.ribbonHex;
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy + 54);
  ctx.lineTo(cx - 64, cy + 150);
  ctx.lineTo(cx - 32, cy + 132);
  ctx.lineTo(cx - 8, cy + 152);
  ctx.lineTo(cx - 2, cy + 54);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 46, cy + 54);
  ctx.lineTo(cx + 64, cy + 150);
  ctx.lineTo(cx + 32, cy + 132);
  ctx.lineTo(cx + 8, cy + 152);
  ctx.lineTo(cx + 2, cy + 54);
  ctx.closePath();
  ctx.fill();

  // Outer scalloped ring
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  const medalGrad = ctx.createLinearGradient(cx - 88, cy - 88, cx + 88, cy + 88);
  medalGrad.addColorStop(0, badge.secondaryHex);
  medalGrad.addColorStop(1, badge.primaryHex);
  ctx.fillStyle = medalGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  // Inner ring
  ctx.beginPath();
  ctx.arc(cx, cy, 68, 0, Math.PI * 2);
  ctx.fillStyle = badge.accentHex;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#FEF3C7";
  ctx.stroke();

  // Sila Pertama Star
  drawStar(ctx, cx, cy - 2, 5, 36, 16);
  ctx.fillStyle = "#FEF08A";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  // Badge Title & Score
  ctx.textAlign = "center";
  ctx.fillStyle = badge.primaryHex;
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(badge.tierLabel.toUpperCase(), cx, 536);

  ctx.fillStyle = "#0F172A";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(badge.title, cx, 568);

  ctx.fillStyle = "#475569";
  ctx.font = "500 14px system-ui, -apple-system, sans-serif";
  wrapCanvasText(ctx, badge.subtitle, cx, 594, 320, 20, 2);

  // Score Pill inside Medal Card
  drawRoundedRect(ctx, 132, 622, 250, 38, 10);
  ctx.fillStyle = isTuntas ? "#059669" : "#E11D48";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `NILAI ${report.overallScore}/100 · ${isTuntas ? "TUNTAS" : "TIDAK TUNTAS"}`,
    cx,
    647
  );
  ctx.textAlign = "left";

  // RIGHT COLUMN: Student Identity + Rubric + Religious Advice
  ctx.fillStyle = "#64748B";
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("NAMA PESERTA DIDIK", 482, 238);

  ctx.fillStyle = "#0F172A";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${config.studentName}${config.studentClass ? ` (${config.studentClass})` : ""}`,
    482,
    276
  );

  ctx.fillStyle = "#475569";
  ctx.font = "500 16px system-ui, -apple-system, sans-serif";
  wrapCanvasText(ctx, `Topik: ${config.topic}`, 482, 304, 720, 22, 2);

  // Divider
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(482, 344);
  ctx.lineTo(1204, 344);
  ctx.stroke();

  // Rubric Breakdown Bars
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 17px system-ui, -apple-system, sans-serif";
  ctx.fillText("Capaian Rubrik Penilaian", 482, 376);

  let rubricY = 408;
  const items = report.rubricBreakdown.slice(0, 4);
  for (const item of items) {
    ctx.fillStyle = "#334155";
    ctx.font = "600 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(item.criterion, 482, rubricY);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 15px monospace";
    ctx.fillText(`${item.score}/100`, 1204, rubricY);
    ctx.textAlign = "left";

    // Bar track
    drawRoundedRect(ctx, 482, rubricY + 8, 722, 10, 5);
    ctx.fillStyle = "#E2E8F0";
    ctx.fill();

    // Bar fill
    const fillWidth = Math.max(12, Math.round((722 * item.score) / 100));
    drawRoundedRect(ctx, 482, rubricY + 8, fillWidth, 10, 5);
    ctx.fillStyle = item.score >= 85 ? "#059669" : item.score > 60 ? "#2563EB" : "#E11D48";
    ctx.fill();

    rubricY += 46;
  }

  // Religious Advice Box
  drawRoundedRect(ctx, 482, 594, 722, 166, 16);
  ctx.fillStyle = "#F0F9FF";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#BAE6FD";
  ctx.stroke();

  ctx.fillStyle = "#0369A1";
  ctx.font = "700 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${advice.heading} (${advice.religionLabel})`, 506, 624);

  ctx.fillStyle = "#1E293B";
  ctx.font = "400 15px system-ui, -apple-system, sans-serif";
  wrapCanvasText(ctx, advice.advice, 506, 652, 674, 22, 4);

  // Bottom Strip: Pledge Status & Signature
  drawRoundedRect(ctx, 72, 704, 370, 128, 16);
  ctx.fillStyle = pledgedAt ? "#EEF2FF" : "#F8FAFC";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pledgedAt ? "#818CF8" : "#E2E8F0";
  ctx.stroke();

  ctx.fillStyle = pledgedAt ? "#3730A3" : "#475569";
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    pledgedAt ? "IKRAR PELAJAR PANCASILA TERCATAT" : "KOMITMEN PENERAPAN PANCASILA",
    94,
    736
  );

  ctx.fillStyle = "#334155";
  ctx.font = "400 13px system-ui, -apple-system, sans-serif";
  const pledgeText = pledgedAt
    ? `${config.studentName} telah berjanji untuk berubah menjadi lebih baik dan menerapkan nilai Pancasila dalam kehidupan sehari-hari.`
    : "Teruslah bersemangat mengamalkan nilai-nilai luhur Pancasila setiap hari.";
  wrapCanvasText(ctx, pledgeText, 94, 760, 326, 19, 3);

  // Footer Signature
  ctx.fillStyle = "#64748B";
  ctx.font = "500 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("Diverifikasi oleh Robot Guru Pak Asari · Ruang Asari Pendidikan Pancasila", 482, 810);

  ctx.textAlign = "right";
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Predikat: ${report.predicate}`, 1204, 810);
  ctx.textAlign = "left";

  const url = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = url;
  const safeName = config.studentName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `rapor-capaian-pancasila-${safeName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Downloads a complete self-contained HTML Rapor Capaian (with Badge, Advice, Pledge & 9-Stage Transcript).
 */
export function downloadRaporLengkapHtml(params: {
  record: CompletedExamRecord;
  badge: AchievementBadgeInfo;
  advice: ReligiousAdvice;
  isTuntas: boolean;
  pledgedAt: string | null;
  formattedDate: string;
  durationLabel: string;
}) {
  const { record, badge, advice, isTuntas, pledgedAt, formattedDate, durationLabel } = params;
  const { config, report, turns } = record;

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Rapor Capaian Pendidikan Pancasila — ${escapeHtml(config.studentName)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; line-height: 1.6; }
  .sheet { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
  .banner { background: linear-gradient(120deg, #1e3a8a, #4338ca, #0f766e); color: #fff; padding: 28px 32px; }
  .banner small { color: #bae6fd; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; font-size: 12px; }
  .banner h1 { margin: 6px 0 4px; font-size: 26px; }
  .banner p { margin: 0; color: #e0e7ff; font-size: 13px; }
  .body { padding: 28px 32px; }
  .grid { display: grid; grid-template-columns: 1fr 1.6fr; gap: 20px; margin-bottom: 24px; }
  @media (max-width: 680px) { .grid { grid-template-columns: 1fr; } }
  .box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; background: #fff; }
  .badge-box { background: ${isTuntas ? "#ecfdf5" : "#fff1f2"}; border-color: ${isTuntas ? "#a7f3d0" : "#fecdd3"}; text-align: center; }
  .score { font-size: 46px; font-weight: 800; font-family: monospace; margin: 4px 0; }
  .status { display: inline-block; padding: 6px 14px; border-radius: 8px; font-weight: 700; font-size: 13px; color: #fff; background: ${isTuntas ? "#059669" : "#e11d48"}; }
  .advice { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 12px; padding: 18px 20px; margin-bottom: 20px; }
  .advice h3 { margin: 0 0 6px; color: #0369a1; font-size: 15px; }
  .pledge { background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px; color: #312e81; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 14px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f8fafc; font-size: 12px; color: #475569; }
  .turn { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .turn h4 { margin: 0 0 6px; font-size: 14px; color: #1d4ed8; }
  .turn p { margin: 4px 0; font-size: 13px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="banner">
      <small>Rapor Capaian Pendidikan Pancasila · Ruang Asari</small>
      <h1>${escapeHtml(config.studentName)}${config.studentClass ? ` (${escapeHtml(config.studentClass)})` : ""}</h1>
      <p>${escapeHtml(config.subject)} · ${escapeHtml(config.educationLevel)} · ${escapeHtml(formattedDate)} · Durasi ${escapeHtml(durationLabel)}</p>
    </div>
    <div class="body">
      <div class="grid">
        <div class="box badge-box">
          <div style="font-size:12px;font-weight:700;color:${badge.primaryHex};text-transform:uppercase;">${escapeHtml(badge.tierLabel)}</div>
          <div style="font-size:19px;font-weight:800;margin-top:6px;">${escapeHtml(badge.title)}</div>
          <div style="font-size:13px;color:#475569;margin-top:4px;">${escapeHtml(badge.subtitle)}</div>
          <div class="score">${report.overallScore}<span style="font-size:16px;color:#64748b;">/100</span></div>
          <span class="status">${escapeHtml(report.predicate)}</span>
        </div>
        <div class="box">
          <h3 style="margin-top:0;font-size:15px;">Catatan Penutup Pak Asari</h3>
          <p style="font-size:14px;color:#334155;">${escapeHtml(report.closingMessage)}</p>
          <p style="font-size:13px;color:#475569;"><strong>Topik:</strong> ${escapeHtml(config.topic)}</p>
        </div>
      </div>

      <div class="advice">
        <h3>${escapeHtml(advice.heading)} (${escapeHtml(advice.religionLabel)})</h3>
        <p style="margin:0 0 8px;font-size:14px;color:#1e293b;">${escapeHtml(advice.advice)}</p>
        <p style="margin:0;font-size:13px;font-style:italic;color:#0369a1;">${escapeHtml(advice.principleQuote)}</p>
      </div>

      ${
        pledgedAt
          ? `<div class="pledge"><strong>Ikrar Pelajar Pancasila Tercatat:</strong> ${escapeHtml(config.studentName)} telah berjanji untuk berubah menjadi lebih baik dan menerapkan nilai Pancasila dalam kehidupan sehari-hari (${escapeHtml(new Date(pledgedAt).toLocaleString("id-ID"))}).</div>`
          : ""
      }

      <h3 style="margin-bottom:8px;">Matriks Rubrik Penilaian</h3>
      <table>
        <thead><tr><th>Kriteria</th><th>Skor</th><th>Catatan</th></tr></thead>
        <tbody>
          ${report.rubricBreakdown
            .map(
              (r) =>
                `<tr><td><strong>${escapeHtml(r.criterion)}</strong></td><td style="font-family:monospace;font-weight:700;">${r.score}/100</td><td>${escapeHtml(r.note)}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>

      <h3 style="margin:24px 0 10px;">Transkrip Ujian Berjenjang (${turns.length} Tahap)</h3>
      ${turns
        .map(
          (t) => `<div class="turn">
            <h4>Tahap ${t.stageNumber} — ${escapeHtml(t.stageTitle)}${t.evaluation ? ` (Skor: ${t.evaluation.score}/100)` : ""}</h4>
            <p><strong>Pertanyaan Pak Asari:</strong> ${escapeHtml(t.question)}</p>
            <p><strong>Jawaban ${escapeHtml(config.studentName)}:</strong> ${escapeHtml(t.studentAnswer || "-")}</p>
            ${t.evaluation ? `<p style="color:#475569;"><strong>Evaluasi:</strong> ${escapeHtml(t.evaluation.briefFeedback)}</p>` : ""}
          </div>`
        )
        .join("")}
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const safeName = config.studentName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `rapor-lengkap-pancasila-${safeName}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
