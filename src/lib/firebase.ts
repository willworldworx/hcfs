import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import gmailOAuthConfig from '../../firebase-gmail-oauth-config.json';
import type { TeamMember } from '../types';

export const ADMIN_EMAIL = 'webwilla@gmail.com';

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events',
] as const;

export const WORKSPACE_SCOPES = GMAIL_SCOPES;

// Primary Firebase app (Firestore + Team Sign-In)
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Secondary Firebase app strictly for Gmail Workspace OAuth tokens (enabled on user's OAuth project)
const gmailApp = initializeApp(gmailOAuthConfig, 'gmail-workspace');
export const gmailAuth = getAuth(gmailApp);

const loginProvider = new GoogleAuthProvider();
loginProvider.setCustomParameters({ prompt: 'select_account' });

const gmailProvider = new GoogleAuthProvider();
for (const scope of GMAIL_SCOPES) {
  gmailProvider.addScope(scope);
}
gmailProvider.setCustomParameters({ prompt: 'consent' });

// Keep Gmail OAuth access token strictly in memory (never in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
let cachedGmailEmail: string | null = null;

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function getConnectedGmailEmail(): string | null {
  return cachedGmailEmail;
}

export function clearGmailSession(): void {
  cachedGmailAccessToken = null;
  cachedGmailEmail = null;
}

export async function signInTeamMember(): Promise<User> {
  const result = await signInWithPopup(auth, loginProvider);
  return result.user;
}

export async function connectGmailWorkspace(loginHintEmail?: string | null): Promise<{
  accessToken: string;
  email: string;
}> {
  if (loginHintEmail) {
    gmailProvider.setCustomParameters({
      prompt: 'consent',
      login_hint: loginHintEmail,
    });
  }
  const result = await signInWithPopup(gmailAuth, gmailProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain Gmail access token. Please try connecting Gmail again.');
  }
  cachedGmailAccessToken = credential.accessToken;
  cachedGmailEmail = result.user.email || loginHintEmail || 'Connected Gmail';
  return {
    accessToken: cachedGmailAccessToken,
    email: cachedGmailEmail,
  };
}

export async function signOutTeamMember(): Promise<void> {
  clearGmailSession();
  await Promise.allSettled([signOut(auth), signOut(gmailAuth)]);
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      clearGmailSession();
    }
    callback(user);
  });
}

// Structured Firestore Error Handling (Mandatory per Firebase integration guidelines)
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Firestore connection on initial startup
export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testFirestoreConnection();

export function createInitialTeamSeats(): TeamMember[] {
  const now = new Date().toISOString();
  return [
    {
      seatId: 'seat-1',
      name: 'William Heritage',
      email: ADMIN_EMAIL,
      role: 'admin',
      status: 'active',
      assignedCounties: 'All 7 Central Indiana Counties',
      createdAt: now,
      updatedAt: now,
    },
    {
      seatId: 'seat-2',
      name: 'Team Caller Seat 2',
      email: '',
      role: 'caller',
      status: 'invited',
      assignedCounties: 'Marion, Hamilton',
      createdAt: now,
      updatedAt: now,
    },
    {
      seatId: 'seat-3',
      name: 'Team Caller Seat 3',
      email: '',
      role: 'caller',
      status: 'invited',
      assignedCounties: 'Hendricks, Boone',
      createdAt: now,
      updatedAt: now,
    },
    {
      seatId: 'seat-4',
      name: 'Team Caller Seat 4',
      email: '',
      role: 'caller',
      status: 'invited',
      assignedCounties: 'Johnson, Hancock, Madison',
      createdAt: now,
      updatedAt: now,
    },
  ];
}
