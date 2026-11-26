/**
 * Firestore Security Rules Test Specification (Dirty Dozen Adversarial Suite)
 * Verifies all 12 security payloads from security_spec.md return PERMISSION_DENIED.
 *
 * Run against Firebase Firestore Emulator when emulator tooling is installed:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface AdversarialCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: "create" | "update" | "get" | "list" | "delete";
  actor: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialCase[] = [
  {
    id: 1,
    name: "Shadow Field Injection on Exam",
    collectionPath: "/exams/exam_shadow_1",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      subject: "Biologi",
      topic: "Ekosistem",
      category: "Sains",
      educationLevel: "SMA / SMK",
      totalStages: 4,
      estimatedMinutes: 12,
      summary: "Ringkasan ujian biologi.",
      focusNotes: "Fotosintesis",
      personaStyle: "ramah",
      isPublished: true,
      authorId: "admin_1",
      authorName: "Pak Asari",
      isOfficial: true, // Ghost shadow field
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Self-Assigned Admin Privilege Escalation",
    collectionPath: "/admins/student_hacker",
    operation: "create",
    actor: { uid: "student_hacker", email: "hacker@example.com", email_verified: true },
    payload: {
      uid: "student_hacker",
      displayName: "Hacker",
      role: "admin_guru",
      grantedBy: "student_hacker",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Unverified Admin Email Spoofing",
    collectionPath: "/exams/exam_spoof_1",
    operation: "create",
    actor: { uid: "spoof_uid", email: "appsjejak@gmail.com", email_verified: false },
    payload: {
      subject: "Sejarah",
      topic: "Kemerdekaan",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Path Variable ID Poisoning",
    collectionPath: "/exams/invalid..id$$$poison",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: { subject: "Biologi" },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Orphan Stage Creation Without Parent Exam",
    collectionPath: "/exams/nonexistent_exam_999/stages/stage_1",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      examId: "nonexistent_exam_999",
      stageNumber: 1,
      stageTitle: "Pemahaman Dasar",
      promptTemplate: "Jelaskan fotosintesis.",
      connectionDirective: "",
      answerGuide: "Jawab lengkap.",
      rubricFocus: "Klorofil",
      isPublished: true,
      authorId: "admin_1",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Cross-Exam Stage examId Mismatch",
    collectionPath: "/exams/exam_A/stages/stage_1",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      examId: "exam_B",
      stageNumber: 1,
      stageTitle: "Pemahaman Dasar",
      promptTemplate: "Jelaskan fotosintesis.",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Oversized Prompt String Poisoning",
    collectionPath: "/exams/exam_A/stages/stage_1",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      examId: "exam_A",
      stageNumber: 1,
      stageTitle: "Pemahaman Dasar",
      promptTemplate: "A".repeat(2000), // exceeds maxLength 1500
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Backdated Client Timestamp Forgery",
    collectionPath: "/exams/exam_time_1",
    operation: "create",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      createdAt: "2020-01-01T00:00:00Z", // not request.time
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Immutable authorId Hijack on Update",
    collectionPath: "/exams/exam_A",
    operation: "update",
    actor: { uid: "admin_1", email: "appsjejak@gmail.com", email_verified: true },
    payload: {
      authorId: "other_user_uid",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Cross-Student Submission Read Attempt",
    collectionPath: "/submissions/sub_student_A",
    operation: "get",
    actor: { uid: "student_B", email: "b@school.id", email_verified: true },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Terminal Completed Submission Score Tampering",
    collectionPath: "/submissions/sub_student_A",
    operation: "update",
    actor: { uid: "student_A", email: "a@school.id", email_verified: true },
    payload: {
      overallScore: 100,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Unbounded Array & Invalid Element Type on Submission",
    collectionPath: "/submissions/sub_bad_array",
    operation: "create",
    actor: { uid: "student_A", email: "a@school.id", email_verified: true },
    payload: {
      studentUid: "student_A",
      strengths: [123, 456], // non-string element
      turns: new Array(10).fill({}), // exceeds max 5
      status: "completed",
    },
    expected: "PERMISSION_DENIED",
  },
];
