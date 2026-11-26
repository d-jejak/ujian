import { User } from "firebase/auth";
import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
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
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from "./firebase";

// Blueprint length limits (verbatim synced with firebase-blueprint.json & firestore.rules)
const LIMITS = {
  id: 128,
  subject: 100,
  topic: 180,
  summary: 500,
  focusNotes: 800,
  authorName: 120,
  stageTitle: 100,
  promptTemplate: 1500,
  connectionDirective: 800,
  answerGuide: 500,
  rubricFocus: 600,
  studentName: 120,
  studentClass: 80,
  predicate: 60,
  closingMessage: 2000,
} as const;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, LIMITS.id);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: string, maxLen: number): string {
  return (val ?? "").trim().slice(0, maxLen);
}

function toIsoDate(ts: unknown): string {
  if (ts && typeof ts === "object" && "toDate" in ts && typeof (ts as { toDate: () => Date }).toDate === "function") {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof ts === "string") return ts;
  return new Date().toISOString();
}

export function isBootstrappedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function checkIsAdminGuru(user: User | null): Promise<{
  isAdmin: boolean;
  isBootstrapped: boolean;
}> {
  if (!user || !user.emailVerified) {
    return { isAdmin: false, isBootstrapped: false };
  }
  if (isBootstrappedAdminUser(user)) {
    return { isAdmin: true, isBootstrapped: true };
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, "admins", user.uid));
    return { isAdmin: snap.exists(), isBootstrapped: false };
  } catch {
    // Non-admins may receive permission denied if doc doesn't exist or rules restrict
    return { isAdmin: false, isBootstrapped: false };
  }
}

function mapDocToExamPreset(id: string, data: Record<string, unknown>): ExamPreset {
  return {
    id,
    subject: String(data.subject ?? ""),
    topic: String(data.topic ?? ""),
    category: (data.category as ExamCategory) || "Pendidikan Pancasila",
    educationLevel: (data.educationLevel as EducationLevel) || "SMP Kelas 7",
    totalStages: Number(data.totalStages) || 5,
    estimatedMinutes: Number(data.estimatedMinutes) || 12,
    summary: String(data.summary ?? ""),
    focusNotes: String(data.focusNotes ?? ""),
    personaStyle: (data.personaStyle as PersonaStyle) || "ramah",
    isPublished: Boolean(data.isPublished),
    authorId: String(data.authorId ?? ""),
    authorName: String(data.authorName ?? "Admin Guru"),
    source: "firebase",
    updatedAt: toIsoDate(data.updatedAt ?? data.createdAt),
  };
}

export function subscribePublishedExams(
  onData: (exams: ExamPreset[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = "exams";
  const q = query(collection(db, path), where("isPublished", "==", true));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapDocToExamPreset(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeAdminExams(
  user: User,
  isBootstrapped: boolean,
  onData: (exams: ExamPreset[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = "exams";
  const q = isBootstrapped
    ? query(collection(db, path))
    : query(collection(db, path), where("authorId", "==", user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapDocToExamPreset(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function fetchExamStages(
  examId: string,
  options: { isAdminView?: boolean; isBootstrapped?: boolean; userUid?: string } = {}
): Promise<TeacherStageBlueprint[]> {
  const safeExamId = sanitizeId(examId, "exam");
  const path = `exams/${safeExamId}/stages`;
  try {
    let q;
    if (options.isAdminView && options.isBootstrapped) {
      q = query(collection(db, "exams", safeExamId, "stages"));
    } else if (options.isAdminView && options.userUid) {
      q = query(
        collection(db, "exams", safeExamId, "stages"),
        where("authorId", "==", options.userUid)
      );
    } else {
      q = query(
        collection(db, "exams", safeExamId, "stages"),
        where("isPublished", "==", true)
      );
    }

    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          examId: String(data.examId ?? safeExamId),
          stageNumber: Number(data.stageNumber) || 1,
          stageTitle: String(data.stageTitle ?? ""),
          promptTemplate: String(data.promptTemplate ?? ""),
          connectionDirective: String(data.connectionDirective ?? ""),
          answerGuide: String(data.answerGuide ?? ""),
          rubricFocus: String(data.rubricFocus ?? ""),
          isPublished: Boolean(data.isPublished),
          authorId: String(data.authorId ?? ""),
        };
      })
      .sort((a, b) => a.stageNumber - b.stageNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveExamInput {
  examId?: string;
  subject: string;
  topic: string;
  category: ExamCategory;
  educationLevel: EducationLevel;
  totalStages: number;
  estimatedMinutes: number;
  summary: string;
  focusNotes: string;
  personaStyle: PersonaStyle;
  isPublished: boolean;
  stages: TeacherStageBlueprint[];
}

export async function saveExamWithStages(
  user: User,
  input: SaveExamInput
): Promise<string> {
  const isEditing = Boolean(input.examId);
  const examId = input.examId
    ? sanitizeId(input.examId, "exam")
    : sanitizeId(`exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, "exam");

  const totalStages = Math.min(25, Math.max(3, Math.round(input.totalStages)));
  const estimatedMinutes = Math.min(180, Math.max(5, Math.round(input.estimatedMinutes || totalStages * 3)));

  const examRef = doc(db, "exams", examId);
  const path = `exams/${examId}`;

  try {
    let existingCreatedAt: unknown = null;
    let existingAuthorId = user.uid;
    let existingStageIds: string[] = [];

    if (isEditing) {
      const existingSnap = await getDoc(examRef);
      if (existingSnap.exists()) {
        const d = existingSnap.data();
        existingCreatedAt = d.createdAt;
        existingAuthorId = String(d.authorId || user.uid);
      }
      const existingStages = await fetchExamStages(examId, {
        isAdminView: true,
        isBootstrapped: isBootstrappedAdminUser(user),
        userUid: user.uid,
      });
      existingStageIds = existingStages.map((s) => s.id || `stage_${s.stageNumber}`);
    }

    const batch = writeBatch(db);

    const examPayload = {
      subject: clampString(input.subject, LIMITS.subject),
      topic: clampString(input.topic, LIMITS.topic),
      category: input.category,
      educationLevel: input.educationLevel,
      totalStages,
      estimatedMinutes,
      summary: clampString(
        input.summary || `Ujian essai berjenjang ${totalStages} tahap topik ${input.topic}.`,
        LIMITS.summary
      ),
      focusNotes: clampString(input.focusNotes || input.topic, LIMITS.focusNotes),
      personaStyle: input.personaStyle,
      isPublished: Boolean(input.isPublished),
      authorId: isEditing ? existingAuthorId : user.uid,
      authorName: clampString(user.displayName || "Admin Guru", LIMITS.authorName),
      createdAt: isEditing && existingCreatedAt ? existingCreatedAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (isEditing) {
      batch.update(examRef, {
        subject: examPayload.subject,
        topic: examPayload.topic,
        category: examPayload.category,
        educationLevel: examPayload.educationLevel,
        totalStages: examPayload.totalStages,
        estimatedMinutes: examPayload.estimatedMinutes,
        summary: examPayload.summary,
        focusNotes: examPayload.focusNotes,
        personaStyle: examPayload.personaStyle,
        isPublished: examPayload.isPublished,
        authorName: examPayload.authorName,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(examRef, examPayload);
    }

    const activeStageIds = new Set<string>();
    const trimmedStages = input.stages.slice(0, totalStages);

    for (let i = 0; i < trimmedStages.length; i++) {
      const st = trimmedStages[i];
      const stageNum = i + 1;
      const stageId = `stage_${stageNum}`;
      activeStageIds.add(stageId);
      const stageRef = doc(db, "exams", examId, "stages", stageId);

      const promptVal = clampString(st.promptTemplate, LIMITS.promptTemplate);
      if (promptVal.length < 5) continue;

      const stageExists = isEditing && existingStageIds.includes(stageId);
      if (stageExists) {
        batch.update(stageRef, {
          stageNumber: stageNum,
          stageTitle: clampString(st.stageTitle || `Tahap ${stageNum}`, LIMITS.stageTitle),
          promptTemplate: promptVal,
          connectionDirective: clampString(st.connectionDirective, LIMITS.connectionDirective),
          answerGuide: clampString(st.answerGuide, LIMITS.answerGuide),
          rubricFocus: clampString(st.rubricFocus, LIMITS.rubricFocus),
          isPublished: Boolean(input.isPublished),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(stageRef, {
          examId,
          stageNumber: stageNum,
          stageTitle: clampString(st.stageTitle || `Tahap ${stageNum}`, LIMITS.stageTitle),
          promptTemplate: promptVal,
          connectionDirective: clampString(st.connectionDirective, LIMITS.connectionDirective),
          answerGuide: clampString(st.answerGuide, LIMITS.answerGuide),
          rubricFocus: clampString(st.rubricFocus, LIMITS.rubricFocus),
          isPublished: Boolean(input.isPublished),
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Remove obsolete stages if stage count was reduced
    for (const oldId of existingStageIds) {
      if (!activeStageIds.has(oldId)) {
        batch.delete(doc(db, "exams", examId, "stages", oldId));
      }
    }

    await batch.commit();
    return examId;
  } catch (error) {
    handleFirestoreError(error, isEditing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleExamPublish(
  user: User,
  examId: string,
  nextPublished: boolean
): Promise<void> {
  const safeExamId = sanitizeId(examId, "exam");
  const path = `exams/${safeExamId}`;
  try {
    const stages = await fetchExamStages(safeExamId, {
      isAdminView: true,
      isBootstrapped: isBootstrappedAdminUser(user),
      userUid: user.uid,
    });
    const batch = writeBatch(db);
    batch.update(doc(db, "exams", safeExamId), {
      isPublished: nextPublished,
      updatedAt: serverTimestamp(),
    });
    for (const st of stages) {
      const stId = st.id || `stage_${st.stageNumber}`;
      batch.update(doc(db, "exams", safeExamId, "stages", stId), {
        isPublished: nextPublished,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExamWithStages(user: User, examId: string): Promise<void> {
  const safeExamId = sanitizeId(examId, "exam");
  const path = `exams/${safeExamId}`;
  try {
    const stages = await fetchExamStages(safeExamId, {
      isAdminView: true,
      isBootstrapped: isBootstrappedAdminUser(user),
      userUid: user.uid,
    });
    const batch = writeBatch(db);
    for (const st of stages) {
      const stId = st.id || `stage_${st.stageNumber}`;
      batch.delete(doc(db, "exams", safeExamId, "stages", stId));
    }
    batch.delete(doc(db, "exams", safeExamId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------
// Student Submissions (Firestore Persistence)
// ---------------------------------------------------------
export async function saveSubmissionToFirestore(
  user: User,
  record: CompletedExamRecord
): Promise<string> {
  const submissionId = sanitizeId(
    `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    "sub"
  );
  const path = `submissions/${submissionId}`;

  try {
    const safeTurns = record.turns.slice(0, 25).map((t) => ({
      stageNumber: t.stageNumber,
      stageTitle: clampString(t.stageTitle, 100),
      pakAsariIntro: clampString(t.pakAsariIntro, 800),
      connectionSummary: clampString(t.connectionSummary || "", 300),
      question: clampString(t.question, 1000),
      answerGuide: clampString(t.answerGuide || "", 400),
      studentAnswer: clampString(t.studentAnswer || "", 1500),
      evaluation: t.evaluation
        ? {
            score: Math.min(100, Math.max(0, Math.round(t.evaluation.score))),
            briefFeedback: clampString(t.evaluation.briefFeedback, 450),
            keyPointExtracted: clampString(t.evaluation.keyPointExtracted, 300),
          }
        : null,
    }));

    const safeRubric = record.report.rubricBreakdown.slice(0, 6).map((r) => ({
      criterion: clampString(r.criterion, 100),
      score: Math.min(100, Math.max(0, Math.round(r.score))),
      note: clampString(r.note, 600),
    }));

    const payload = {
      examId: sanitizeId(record.config.presetId || "default_exam", "exam"),
      examAuthorId: sanitizeId(record.config.examAuthorId || "system", "system"),
      studentUid: user.uid,
      studentName: clampString(record.config.studentName || user.displayName || "Peserta", LIMITS.studentName),
      studentClass: clampString(record.config.studentClass || "", LIMITS.studentClass),
      subject: clampString(record.config.subject, LIMITS.subject),
      topic: clampString(record.config.topic, LIMITS.topic),
      educationLevel: record.config.educationLevel,
      totalStages: Math.min(25, Math.max(1, record.turns.length)),
      durationSeconds: Math.min(86400, Math.max(0, Math.round(record.durationSeconds))),
      overallScore: Math.min(100, Math.max(0, Math.round(record.report.overallScore))),
      predicate: clampString(record.report.predicate || "Baik", LIMITS.predicate),
      closingMessage: clampString(record.report.closingMessage, LIMITS.closingMessage),
      strengths: record.report.strengths.slice(0, 5).map((s) => clampString(s, 300)),
      growthAreas: record.report.growthAreas.slice(0, 5).map((s) => clampString(s, 300)),
      rubricBreakdown: safeRubric,
      turns: safeTurns,
      status: "completed" as const,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, "submissions", submissionId), payload);
    return submissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDocToSubmissionRecord(
  id: string,
  data: Record<string, unknown>
): CompletedExamRecord {
  const rawTurns = Array.isArray(data.turns) ? (data.turns as Record<string, unknown>[]) : [];
  const rawRubric = Array.isArray(data.rubricBreakdown)
    ? (data.rubricBreakdown as { criterion: string; score: number; note: string }[])
    : [];

  return {
    id,
    completedAt: toIsoDate(data.createdAt),
    durationSeconds: Number(data.durationSeconds) || 0,
    source: "firebase",
    studentUid: String(data.studentUid ?? ""),
    config: {
      presetId: String(data.examId ?? ""),
      examAuthorId: String(data.examAuthorId ?? ""),
      studentName: String(data.studentName ?? "Peserta"),
      studentClass: String(data.studentClass ?? ""),
      subject: String(data.subject ?? ""),
      topic: String(data.topic ?? ""),
      educationLevel: (data.educationLevel as EducationLevel) || "SMP Kelas 7",
      totalStages: Number(data.totalStages) || rawTurns.length || 5,
      personaStyle: "ramah",
      focusNotes: "",
    },
    turns: rawTurns.map((t, idx) => ({
      stageNumber: Number(t.stageNumber) || idx + 1,
      stageTitle: String(t.stageTitle ?? `Tahap ${idx + 1}`),
      pakAsariIntro: String(t.pakAsariIntro ?? ""),
      connectionSummary: t.connectionSummary ? String(t.connectionSummary) : undefined,
      question: String(t.question ?? ""),
      answerGuide: String(t.answerGuide ?? ""),
      studentAnswer: String(t.studentAnswer ?? ""),
      evaluation: t.evaluation
        ? {
            score: Number((t.evaluation as Record<string, unknown>).score) || 0,
            briefFeedback: String((t.evaluation as Record<string, unknown>).briefFeedback ?? ""),
            keyPointExtracted: String(
              (t.evaluation as Record<string, unknown>).keyPointExtracted ?? ""
            ),
          }
        : undefined,
    })),
    report: {
      overallScore: Number(data.overallScore) || 0,
      predicate: String(data.predicate ?? "Baik"),
      closingMessage: String(data.closingMessage ?? ""),
      strengths: Array.isArray(data.strengths) ? (data.strengths as string[]) : [],
      growthAreas: Array.isArray(data.growthAreas) ? (data.growthAreas as string[]) : [],
      rubricBreakdown: rawRubric,
    },
  };
}

export function subscribeStudentSubmissions(
  user: User,
  onData: (records: CompletedExamRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = "submissions";
  const q = query(collection(db, path), where("studentUid", "==", user.uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToSubmissionRecord(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeAdminSubmissions(
  user: User,
  isBootstrapped: boolean,
  onData: (records: CompletedExamRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = "submissions";
  const q = isBootstrapped
    ? query(collection(db, path))
    : query(collection(db, path), where("examAuthorId", "==", user.uid));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToSubmissionRecord(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function deleteSubmissionFromFirestore(submissionId: string): Promise<void> {
  const safeId = sanitizeId(submissionId, "sub");
  const path = `submissions/${safeId}`;
  try {
    await deleteDoc(doc(db, "submissions", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------
// Admin Guru Registry Management (Bootstrapped Admin Only)
// ---------------------------------------------------------
export function subscribeAdminUsers(
  onData: (admins: AdminUserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = "admins";
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list: AdminUserRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? "Guru"),
          role: "admin_guru",
          grantedBy: String(data.grantedBy ?? ""),
          createdAt: toIsoDate(data.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function grantAdminAccess(
  currentUser: User,
  targetUid: string,
  displayName: string
): Promise<void> {
  const safeUid = sanitizeId(targetUid, "uid");
  const path = `admins/${safeUid}`;
  try {
    await setDoc(doc(db, "admins", safeUid), {
      uid: safeUid,
      displayName: clampString(displayName, LIMITS.authorName),
      role: "admin_guru",
      grantedBy: currentUser.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeAdminAccess(targetUid: string): Promise<void> {
  const safeUid = sanitizeId(targetUid, "uid");
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, "admins", safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
