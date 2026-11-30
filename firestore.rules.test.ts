/**
 * Phase 0 TDD Specification for Firestore Security Rules.
 * Verifies that all 12 Dirty Dozen adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface RuleTestVector {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_VECTORS: RuleTestVector[] = [
  {
    id: 1,
    name: 'Unauthenticated teamMembers read',
    collection: 'teamMembers/seat-1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin creating admin seat',
    collection: 'teamMembers/seat-5',
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { seatId: 'seat-5', name: 'Rogue', email: 'rogue@example.com', role: 'admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Caller self-escalating seat role',
    collection: 'teamMembers/seat-2',
    operation: 'update',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified admin email spoof',
    collection: 'teamMembers/seat-1',
    operation: 'get',
    auth: { uid: 'spoof-1', email: 'webwilla@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on callLogs',
    collection: 'callLogs/log-shadow',
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { id: 'log-shadow', isSuperAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Forging callerUid on callLogs',
    collection: 'callLogs/log-forged',
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { id: 'log-forged', callerUid: 'other-user-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    collection: 'clientIssues/issue-1',
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { id: 'issue-1', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Non-admin overwriting shared training video URL',
    collection: 'trainingModules/mod-calls',
    operation: 'update',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { videoUrl: 'https://evil.example/video.mp4' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Caller reading another user training progress',
    collection: 'trainingProgress/otherUid_mod-calls',
    operation: 'get',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Oversized document ID poisoning',
    collection: `accounts/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded array in trainingProgress',
    collection: 'trainingProgress/caller-2_mod-calls',
    operation: 'create',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { completedStepIds: Array.from({ length: 50 }, (_, i) => `s${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Reassigning immutable createdByUid on clientIssues',
    collection: 'clientIssues/issue-1',
    operation: 'update',
    auth: { uid: 'caller-2', email: 'rep@example.com', email_verified: true },
    payload: { createdByUid: 'someone-else' },
    expected: 'PERMISSION_DENIED',
  },
];
