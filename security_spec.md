# Security Specification — Ruang Asari (Firestore Rules)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied by default.
2. **Admin Guru Authority**: Only verified Admin Guru accounts (`appsjejak@gmail.com` with `email_verified == true`, or UIDs registered in `/admins/{uid}` with `email_verified == true`) can create, edit, publish, or delete `/exams/{examId}` and `/exams/{examId}/stages/{stageId}`.
3. **Master Gate Integrity**: Every `/exams/{examId}/stages/{stageId}` write verifies via `get()` that the parent `/exams/{examId}` document exists and its `authorId` matches the requester (or requester is Admin Guru), and `incoming().examId == examId`.
4. **No Self-Assigned Roles**: Regular users cannot create, modify, or delete documents in `/admins/{adminId}`. Only the bootstrapped admin (`appsjejak@gmail.com`, verified) can grant or revoke teacher admin access.
5. **Submission Ownership & Terminal Locking**: Verified signed-in users can create `/submissions/{submissionId}` only with `studentUid == request.auth.uid`, `status == 'completed'`, and `createdAt == request.time`. Once `status == 'completed'`, regular users cannot mutate the submission (only Admin Guru can manage/delete).
6. **Secure List Queries (Zero Client Delegation)**: Every `allow list` rule enforces security strictly on `resource.data` without calling `get()`/`exists()` (e.g., `resource.data.isPublished == true` for public exams; `resource.data.studentUid == request.auth.uid` for student history; `resource.data.examAuthorId == request.auth.uid` or bootstrapped admin for teacher review).
7. **Temporal & Volumetric Integrity**: Every `createdAt`/`updatedAt` equals `request.time`, every string has explicit `.size()` bounds matching `firebase-blueprint.json`, and every array is bounded with element type checks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Exam**: Creating `/exams/exam1` with an extra ghost field `isOfficial: true` -> MUST FAIL (`hasOnly` rejection).
2. **Privilege Escalation (Self-Admin)**: A regular user attempting to create `/admins/{theirUid}` with `role: "admin_guru"` -> MUST FAIL (`isBootstrappedAdmin()` rejection).
3. **Unverified Admin Email Spoofing**: A token with `email == "appsjejak@gmail.com"` but `email_verified == false` attempting to create an exam -> MUST FAIL.
4. **ID Poisoning**: Creating `/exams/invalid..id$$$with_150_chars...` -> MUST FAIL (`isValidId` rejection).
5. **Orphan Stage Creation**: Creating `/exams/nonexistent_exam/stages/stage_1` -> MUST FAIL (Master Gate `exists`/`get` parent check).
6. **Cross-Exam Stage Mismatch**: Creating `/exams/examA/stages/stage_1` with `examId: "examB"` -> MUST FAIL (`incoming().examId == examId`).
7. **Oversized Prompt Poisoning**: Creating a stage with a 5,000-character `promptTemplate` (> 1500 max) -> MUST FAIL (`.size()` check).
8. **Fake Client Timestamp**: Creating `/exams/exam1` with a backdated `createdAt` instead of `request.time` -> MUST FAIL.
9. **Immutable Owner Hijack on Update**: Updating `/exams/exam1` to change `authorId` or `createdAt` -> MUST FAIL.
10. **Student Reading Another Student's Submission**: User B executing `get` or `list` on User A's `/submissions/{id}` -> MUST FAIL.
11. **Terminal State Tampering**: Student updating their own completed `/submissions/{id}` to change `overallScore` from 65 to 100 -> MUST FAIL (terminal lock + update denied for non-admins).
12. **Unbounded Array / Invalid Element Type**: Creating `/submissions/sub1` with `strengths: [123, 456]` or `turns` of length 10 (> 5) -> MUST FAIL (array size & element type guard).
