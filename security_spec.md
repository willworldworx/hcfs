# Heritage Commercial Partners — Firestore Security Specification

## Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied (`allow read, write: if false`).
2. **Verified Identity**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Governance**: Only the bootstrapped owner (`webwilla@gmail.com`) or an active `admin` in `teamMembers` can add/remove team seats or publish shared training module video URLs.
4. **PII Isolation**: `teamMembers` documents contain team emails; reads are restricted to the Admin or the user whose verified email/UID matches the seat.
5. **Immutable Ownership & Timestamps**: `callerUid`, `createdByUid`, `userId`, and `createdAt` cannot be forged on create or reassigned on update; server timestamps (`request.time`) are enforced on `createdAt`/`updatedAt`.
6. **Bounded Payloads**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and every string/list has strict `.size()` bounds.

## Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/teamMembers/seat-1`.
2. Non-admin attempting to create a new `/teamMembers/seat-5` with `role: "admin"`.
3. Regular caller attempting to self-escalate their own `/teamMembers/seat-2` role from `"caller"` to `"admin"`.
4. Unverified email spoofing `webwilla@gmail.com` with `email_verified: false`.
5. Shadow field injection (`isAdmin: true`) on `/callLogs/log-1`.
6. Forging another user's `callerUid` on `/callLogs/log-2`.
7. Client-forged `createdAt` timestamp instead of server `request.time`.
8. Non-admin attempting to overwrite `/trainingModules/mod-calls` video URL.
9. Caller reading another caller's `/trainingProgress/otherUid_mod-calls` record.
10. Oversized ID poisoning (`1500` character document ID) on `/accounts/{crmId}`.
11. Unbounded array injection (`completedStepIds` with 50 items) on `/trainingProgress/{id}`.
12. Reassigning immutable `createdByUid` on `/clientIssues/{issueId}` update.
