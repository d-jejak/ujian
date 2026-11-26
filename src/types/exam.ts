export type EducationLevel =
  | "SMP Kelas 7"
  | "SMP Kelas 8"
  | "SMP Kelas 9"
  | "SMP"
  | "SMA / SMK"
  | "Perguruan Tinggi"
  | "Umum";

export type PersonaStyle = "ramah" | "tegas" | "sokratik";

export type ExamCategory =
  | "Pendidikan Pancasila"
  | "Sains"
  | "Sosial & Sejarah"
  | "Teknologi"
  | "Bahasa & Etika"
  | "Kustom";

export interface TeacherStageBlueprint {
  id?: string;
  examId?: string;
  stageNumber: number;
  stageTitle: string;
  promptTemplate: string;
  connectionDirective: string;
  answerGuide: string;
  rubricFocus: string;
  isPublished?: boolean;
  authorId?: string;
}

export interface ExamPreset {
  id: string;
  subject: string;
  topic: string;
  category: ExamCategory;
  educationLevel: EducationLevel;
  totalStages: number;
  estimatedMinutes: number;
  summary: string;
  focusNotes: string;
  initialQuestion?: string;
  personaStyle: PersonaStyle;
  isPublished?: boolean;
  authorId?: string;
  authorName?: string;
  source?: "firebase" | "default";
  stages?: TeacherStageBlueprint[];
  updatedAt?: string;
}

export interface ExamConfig {
  presetId?: string;
  examAuthorId?: string;
  studentName: string;
  studentClass: string;
  subject: string;
  topic: string;
  educationLevel: EducationLevel;
  totalStages: number;
  personaStyle: PersonaStyle;
  focusNotes: string;
  initialQuestion?: string;
  teacherStages?: TeacherStageBlueprint[];
}

export interface StageEvaluation {
  score: number;
  briefFeedback: string;
  keyPointExtracted: string;
}

export interface ExamTurn {
  stageNumber: number;
  stageTitle: string;
  pakAsariIntro: string;
  connectionSummary?: string;
  question: string;
  answerGuide: string;
  clarification?: string;
  studentAnswer?: string;
  answeredAt?: string;
  evaluation?: StageEvaluation;
}

export interface RubricItem {
  criterion: string;
  score: number;
  note: string;
}

export interface FinalReport {
  overallScore: number;
  predicate: string;
  closingMessage: string;
  strengths: string[];
  growthAreas: string[];
  rubricBreakdown: RubricItem[];
}

export interface CompletedExamRecord {
  id: string;
  completedAt: string;
  durationSeconds: number;
  config: ExamConfig;
  turns: ExamTurn[];
  report: FinalReport;
  source?: "firebase" | "local";
  studentUid?: string;
}

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  role: "admin_guru";
  grantedBy: string;
  createdAt?: string;
}

export type AppView = "home" | "admin" | "exam" | "report" | "history";
