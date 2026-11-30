import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  LineChart,
  LogOut,
  Mail,
  Map,
  Menu,
  Moon,
  Phone,
  Sun,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AccountProgress,
  AuditedAccount,
  CallLog,
  CallSprintBlock,
  ClientIssue,
  ClientMood,
  NavTab,
  ROIConfig,
  SiteWalkthrough,
  TeamMember,
  TerritorySlot,
  TerritoryStatus,
  TrainingModuleVideoConfig,
  TrainingProgressRecord,
  WorkProficiency,
} from './types';
import { INITIAL_ACCOUNTS } from './data/accounts88';
import {
  createInitialCallSprints,
  createInitialTerritorySlots,
} from './data/scriptsAndSeeds';
import { CallsWorkspace, type ApprovedIntakeApplication } from './components/CallsWorkspace';
import { TerritoriesWorkspace } from './components/TerritoriesWorkspace';
import { CaptureWorkspace } from './components/CaptureWorkspace';
import { RoiIntakeWorkspace } from './components/RoiIntakeWorkspace';
import { PortfolioWorkspace } from './components/PortfolioWorkspace';
import { TrainingWorkspace } from './components/TrainingWorkspace';
import { TeamManagementWorkspace } from './components/TeamManagementWorkspace';
import { AuthGate } from './components/AuthGate';
import {
  ADMIN_EMAIL,
  connectGmailWorkspace,
  createInitialTeamSeats,
  db,
  getConnectedGmailEmail,
  handleFirestoreError,
  OperationType,
  signInTeamMember,
  signOutTeamMember,
  subscribeAuth,
} from './lib/firebase';

const STORAGE_KEY = 'hcp_field_companion_state_v3';

interface LocalPrefsState {
  sprints: CallSprintBlock[];
  sprintDate: string;
  roi: ROIConfig;
  darkMode: boolean;
}

function getTodayStamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function createDefaultPrefs(): LocalPrefsState {
  return {
    sprints: createInitialCallSprints(),
    sprintDate: getTodayStamp(),
    roi: {
      tier: 'proofPilot',
      avgDealValue: 25000,
      monthlyMeetings: 4,
      closeRatePercent: 25,
      countyCount: 2,
    },
    darkMode: true, // Starts in Dark Mode by default
  };
}

function loadPrefs(): LocalPrefsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPrefs();
    const parsed = JSON.parse(raw) as Partial<LocalPrefsState>;
    const defaults = createDefaultPrefs();
    const today = getTodayStamp();
    const sprints =
      parsed.sprintDate === today && Array.isArray(parsed.sprints) && parsed.sprints.length === 2
        ? parsed.sprints.map((s) =>
            s.status === 'running' ? { ...s, status: 'paused' as const } : s
          )
        : createInitialCallSprints();
    return {
      sprints,
      sprintDate: today,
      roi: parsed.roi ?? defaults.roi,
      darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : true,
    };
  } catch {
    return createDefaultPrefs();
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function numericMapToStringMap(rec: Record<number, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (typeof v === 'string') out[String(k)] = v;
  }
  return out;
}

function stringMapToNumericMap(rec: unknown): Record<number, string> {
  const out: Record<number, string> = {};
  if (!rec || typeof rec !== 'object') return out;
  for (const [k, v] of Object.entries(rec as Record<string, unknown>)) {
    const num = Number(k);
    if (Number.isFinite(num) && typeof v === 'string') {
      out[num] = v;
    }
  }
  return out;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'calls', label: 'Calls & Sprints', shortLabel: 'Calls', icon: Phone },
  { id: 'territories', label: 'Territories', shortLabel: 'Map', icon: Map },
  { id: 'capture', label: 'Field Capture', shortLabel: 'Capture', icon: Video },
  { id: 'roi', label: 'ROI & Intake', shortLabel: 'ROI', icon: LineChart },
  { id: 'training', label: 'Training Academy', shortLabel: 'Training', icon: GraduationCap },
  { id: 'portfolio', label: 'Portfolio', shortLabel: 'Portfolio', icon: Layers },
  { id: 'team', label: 'Team & Access', shortLabel: 'Team', icon: Users },
];

const MOBILE_PRIMARY_TABS: NavTab[] = ['calls', 'territories', 'capture', 'training'];

function fmtMMSS(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  // Authentication & Seat State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamLoaded, setTeamLoaded] = useState(false);

  // Gmail in-memory session state
  const [connectedGmailEmail, setConnectedGmailEmail] = useState<string | null>(() =>
    getConnectedGmailEmail()
  );
  const [isConnectingGmail, setIsConnectingGmail] = useState(false);

  // Local Preferences (dark mode default = true, daily 30m sprints, ROI calculator)
  const [prefs, setPrefs] = useState<LocalPrefsState>(() => loadPrefs());

  // Firestore-backed Operational Data
  const [accountOverrides, setAccountOverrides] = useState<
    Record<string, Partial<AuditedAccount> & { progress?: AccountProgress }>
  >({});
  const [customLeadsFromDb, setCustomLeadsFromDb] = useState<AuditedAccount[]>([]);
  const [territoryOverrides, setTerritoryOverrides] = useState<Record<string, TerritorySlot>>({});
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [issues, setIssues] = useState<ClientIssue[]>([]);
  const [walkthroughs, setWalkthroughs] = useState<SiteWalkthrough[]>([]);
  const [publishedVideos, setPublishedVideos] = useState<
    Record<string, TrainingModuleVideoConfig>
  >({});
  const [allTrainingProgress, setAllTrainingProgress] = useState<TrainingProgressRecord[]>([]);

  // Track which doc IDs already exist in Firestore (for clean setDoc vs updateDoc)
  const syncedAccountIdsRef = useRef<Set<string>>(new Set());
  const syncedTerritoryIdsRef = useRef<Set<string>>(new Set());
  const syncedProgressIdsRef = useRef<Set<string>>(new Set());
  const bootstrappedSeatsRef = useRef(false);

  // UI Navigation State
  const [activeTab, setActiveTab] = useState<NavTab>('calls');
  const [activeSprintId, setActiveSprintId] = useState<'morning' | 'afternoon'>('morning');
  const [callsSearchJump, setCallsSearchJump] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Keep Tailwind v4 .dark class synced on <html> (always starts true)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.darkMode);
  }, [prefs.darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota errors
    }
  }, [prefs]);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setTeamMembers([]);
        setTeamLoaded(false);
        setConnectedGmailEmail(null);
        bootstrappedSeatsRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  const userEmailLower = (authUser?.email || '').toLowerCase();
  const isBootstrappedAdmin = Boolean(authUser && userEmailLower === ADMIN_EMAIL);

  // Subscribe to Team Seats (and auto-bootstrap 4 starter seats on first admin sign-in)
  useEffect(() => {
    if (!authReady || !authUser || !userEmailLower) return;

    const teamCol = collection(db, 'teamMembers');
    const teamQuery = isBootstrappedAdmin
      ? teamCol
      : query(teamCol, where('email', '==', userEmailLower));

    const unsub = onSnapshot(
      teamQuery,
      (snap) => {
        const list: TeamMember[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              seatId: String(data.seatId || d.id),
              name: String(data.name || ''),
              email: String(data.email || ''),
              role: (data.role === 'admin' ? 'admin' : 'caller') as TeamMember['role'],
              status: (data.status === 'active' ? 'active' : 'invited') as TeamMember['status'],
              assignedCounties: String(data.assignedCounties || ''),
              uid: typeof data.uid === 'string' ? data.uid : undefined,
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          })
          .sort((a, b) => a.seatId.localeCompare(b.seatId));

        // Bootstrap the 4 starter seats if admin signs in to an empty team collection
        if (isBootstrappedAdmin && list.length === 0 && !bootstrappedSeatsRef.current) {
          bootstrappedSeatsRef.current = true;
          const starters = createInitialTeamSeats();
          Promise.all(
            starters.map((seat) => {
              const payload = stripUndefined({
                seatId: seat.seatId,
                name: seat.name,
                email: seat.email.toLowerCase(),
                role: seat.role,
                status: seat.email.toLowerCase() === ADMIN_EMAIL ? 'active' : seat.status,
                assignedCounties: seat.assignedCounties,
                uid: seat.email.toLowerCase() === ADMIN_EMAIL ? authUser.uid : undefined,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              return setDoc(doc(db, 'teamMembers', seat.seatId), payload);
            })
          ).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'teamMembers'));
          return;
        }

        // If a matching invited seat signs in, link their uid and mark active automatically
        const mySeat = list.find((s) => s.email.toLowerCase() === userEmailLower);
        if (mySeat && (mySeat.uid !== authUser.uid || mySeat.status !== 'active')) {
          updateDoc(doc(db, 'teamMembers', mySeat.seatId), {
            uid: authUser.uid,
            status: 'active',
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${mySeat.seatId}`)
          );
        }

        setTeamMembers(list);
        setTeamLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teamMembers')
    );

    return () => unsub();
  }, [authReady, authUser, isBootstrappedAdmin, userEmailLower]);

  const currentTeamSeat = useMemo(
    () => teamMembers.find((m) => m.email.toLowerCase() === userEmailLower) ?? null,
    [teamMembers, userEmailLower]
  );

  const isAuthorized = Boolean(authUser && (isBootstrappedAdmin || currentTeamSeat));
  const isAdmin = Boolean(isBootstrappedAdmin || currentTeamSeat?.role === 'admin');

  // Subscribe to all operational Firestore collections ONLY after user is authorized
  useEffect(() => {
    if (!authReady || !authUser || !teamLoaded || !isAuthorized) return;

    const uid = authUser.uid;
    const unsubs: Array<() => void> = [];

    // 1. Accounts (overrides + custom leads + canonical Gmail threads + stage progress)
    const accountsQuery = isBootstrappedAdmin
      ? collection(db, 'accounts')
      : query(collection(db, 'accounts'), where('ownerUid', '==', uid));
    unsubs.push(
      onSnapshot(
        accountsQuery,
        (snap) => {
          const nextOverrides: Record<string, Partial<AuditedAccount> & { progress?: AccountProgress }> = {};
          const nextCustom: AuditedAccount[] = [];
          const nextIds = new Set<string>();

          snap.docs.forEach((d) => {
            const data = d.data();
            const crmId = String(data.crmId || d.id);
            nextIds.add(crmId);

            const progress: AccountProgress | undefined =
              Array.isArray(data.completedStages)
                ? {
                    completedStages: data.completedStages.filter((n): n is number => typeof n === 'number'),
                    notes: stringMapToNumericMap(data.stageNotes),
                    timestamps: stringMapToNumericMap(data.stageTimestamps),
                  }
                : undefined;

            const patch: Partial<AuditedAccount> & { progress?: AccountProgress } = {
              decisionMaker: typeof data.decisionMaker === 'string' ? data.decisionMaker : undefined,
              phone: typeof data.phone === 'string' ? data.phone : undefined,
              email: typeof data.email === 'string' ? data.email : undefined,
              county: typeof data.county === 'string' ? data.county : undefined,
              vertical: typeof data.vertical === 'string' ? data.vertical : undefined,
              auditFinding: typeof data.auditFinding === 'string' ? data.auditFinding : undefined,
              estimatedDealValue:
                typeof data.estimatedDealValue === 'number' ? data.estimatedDealValue : undefined,
              stage: typeof data.stage === 'string' ? (data.stage as AuditedAccount['stage']) : undefined,
              mood: typeof data.mood === 'string' ? (data.mood as ClientMood) : undefined,
              proficiency:
                typeof data.proficiency === 'string'
                  ? (data.proficiency as WorkProficiency)
                  : undefined,
              gmailThreadId: typeof data.gmailThreadId === 'string' ? data.gmailThreadId : undefined,
              lastMessageId: typeof data.lastMessageId === 'string' ? data.lastMessageId : undefined,
              threadSubject: typeof data.threadSubject === 'string' ? data.threadSubject : undefined,
              threadStartedAt:
                typeof data.threadStartedAt === 'string' ? data.threadStartedAt : undefined,
              lastEmailSentAt:
                typeof data.lastEmailSentAt === 'string' ? data.lastEmailSentAt : undefined,
              emailCount: typeof data.emailCount === 'number' ? data.emailCount : undefined,
              exportedToCRM:
                typeof data.exportedToCRM === 'boolean' ? data.exportedToCRM : undefined,
              progress,
            };

            if (data.isCustomLead) {
              nextCustom.push({
                priority: 0,
                crmId,
                company: String(data.company || 'Field Lead'),
                vertical: String(data.vertical || 'Commercial Services'),
                location: String(data.location || `${data.county || 'Marion'} County, IN`),
                county: String(data.county || 'Marion'),
                tier: String(data.tier || 'Tier 1'),
                website: String(data.website || 'Verify on call'),
                siteStatus: String(data.siteStatus || 'Field Intake Lead'),
                lastUpdated: 'Synced',
                track: String(data.track || 'Track D: Direct Outbound Calling'),
                auditFinding: String(data.auditFinding || 'Added via Field Prospect Intake form.'),
                decisionMaker: String(data.decisionMaker || 'Owner'),
                email: String(data.email || ''),
                phone: String(data.phone || ''),
                trackKey: (data.trackKey as AuditedAccount['trackKey']) || 'D',
                preBuildValue: Number(data.preBuildValue) || 0,
                stage: (data.stage as AuditedAccount['stage']) || 'initialContact',
                mood: (data.mood as ClientMood) || 'busy',
                proficiency: (data.proficiency as WorkProficiency) || 'fieldOwnerSimple',
                exportedToCRM: Boolean(data.exportedToCRM),
                isCustomLead: true,
                estimatedDealValue: patch.estimatedDealValue,
                gmailThreadId: patch.gmailThreadId,
                lastMessageId: patch.lastMessageId,
                threadSubject: patch.threadSubject,
                threadStartedAt: patch.threadStartedAt,
                lastEmailSentAt: patch.lastEmailSentAt,
                emailCount: patch.emailCount,
              });
            }
            nextOverrides[crmId] = patch;
          });

          syncedAccountIdsRef.current = nextIds;
          setAccountOverrides(nextOverrides);
          setCustomLeadsFromDb(nextCustom);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'accounts')
      )
    );

    // 2. Call Logs
    const callsQuery = isBootstrappedAdmin
      ? collection(db, 'callLogs')
      : query(collection(db, 'callLogs'), where('callerUid', '==', uid));
    unsubs.push(
      onSnapshot(
        callsQuery,
        (snap) => {
          const logs: CallLog[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: String(data.id || d.id),
                accountCrmId: String(data.accountCrmId || ''),
                company: String(data.company || ''),
                contact: String(data.contact || ''),
                county: String(data.county || ''),
                trade: String(data.trade || ''),
                stage: (data.stage as CallLog['stage']) || 'initialContact',
                startedAt: typeof data.startedAt === 'string' ? data.startedAt : toIsoString(data.createdAt),
                durationSeconds: Number(data.durationSeconds) || 0,
                transcript: String(data.transcript || ''),
                transcriptionMethod: data.transcriptionMethod as CallLog['transcriptionMethod'],
                outcome: (data.outcome as CallLog['outcome']) || 'connected',
                followUpDueAt: Number(data.followUpDueAt) || Date.now(),
                followUpShared: Boolean(data.followUpShared),
                followUpSentAt: typeof data.followUpSentAt === 'string' ? data.followUpSentAt : undefined,
                intakeApproved: typeof data.intakeApproved === 'boolean' ? data.intakeApproved : undefined,
                extractedSummary: typeof data.extractedSummary === 'string' ? data.extractedSummary : undefined,
                followUpDraftSubject:
                  typeof data.followUpDraftSubject === 'string' ? data.followUpDraftSubject : undefined,
                followUpDraftBody:
                  typeof data.followUpDraftBody === 'string' ? data.followUpDraftBody : undefined,
                gmailThreadId: typeof data.gmailThreadId === 'string' ? data.gmailThreadId : undefined,
                gmailMessageId: typeof data.gmailMessageId === 'string' ? data.gmailMessageId : undefined,
                mood: (data.mood as ClientMood) || 'busy',
                proficiency: (data.proficiency as WorkProficiency) || 'fieldOwnerSimple',
                sprintSessionId: data.sprintSessionId as CallLog['sprintSessionId'],
                callerUid: typeof data.callerUid === 'string' ? data.callerUid : undefined,
                callerName: typeof data.callerName === 'string' ? data.callerName : undefined,
              };
            })
            .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
          setCallLogs(logs);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'callLogs')
      )
    );

    // 3. Territory Slots
    const territoryQuery = isBootstrappedAdmin
      ? collection(db, 'territorySlots')
      : query(collection(db, 'territorySlots'), where('updatedByUid', '==', uid));
    unsubs.push(
      onSnapshot(
        territoryQuery,
        (snap) => {
          const map: Record<string, TerritorySlot> = {};
          const ids = new Set<string>();
          snap.docs.forEach((d) => {
            const data = d.data();
            const id = String(data.id || d.id);
            ids.add(id);
            map[id] = {
              id,
              county: String(data.county || ''),
              trade: String(data.trade || ''),
              status: (data.status as TerritoryStatus) || 'open',
              partnerNotes: String(data.partnerNotes || ''),
              updatedAt: toIsoString(data.updatedAt),
            };
          });
          syncedTerritoryIdsRef.current = ids;
          setTerritoryOverrides(map);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'territorySlots')
      )
    );

    // 4. Shared Training Module Videos (all verified users can read)
    unsubs.push(
      onSnapshot(
        collection(db, 'trainingModules'),
        (snap) => {
          const vids: Record<string, TrainingModuleVideoConfig> = {};
          snap.docs.forEach((d) => {
            const data = d.data();
            const moduleId = String(data.moduleId || d.id);
            vids[moduleId] = {
              moduleId,
              videoUrl: String(data.videoUrl || ''),
              videoTitle: String(data.videoTitle || ''),
              updatedAt: toIsoString(data.updatedAt),
            };
          });
          setPublishedVideos(vids);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'trainingModules')
      )
    );

    // 5. Training Progress
    const progressQuery = isBootstrappedAdmin
      ? collection(db, 'trainingProgress')
      : query(collection(db, 'trainingProgress'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        progressQuery,
        (snap) => {
          const records: TrainingProgressRecord[] = [];
          const ids = new Set<string>();
          snap.docs.forEach((d) => {
            const data = d.data();
            ids.add(d.id);
            records.push({
              moduleId: String(data.moduleId || ''),
              completedStepIds: Array.isArray(data.completedStepIds)
                ? data.completedStepIds.filter((s): s is string => typeof s === 'string')
                : [],
              quizPassed: Boolean(data.quizPassed),
              quizScore: typeof data.quizScore === 'number' ? data.quizScore : undefined,
              userId: typeof data.userId === 'string' ? data.userId : undefined,
              userName: typeof data.userName === 'string' ? data.userName : undefined,
              updatedAt: toIsoString(data.updatedAt),
            });
          });
          syncedProgressIdsRef.current = ids;
          setAllTrainingProgress(records);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'trainingProgress')
      )
    );

    // 6. Client Issues
    const issuesQuery = isBootstrappedAdmin
      ? collection(db, 'clientIssues')
      : query(collection(db, 'clientIssues'), where('createdByUid', '==', uid));
    unsubs.push(
      onSnapshot(
        issuesQuery,
        (snap) => {
          const list: ClientIssue[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: String(data.id || d.id),
                category: (data.category as ClientIssue['category']) || 'other',
                headline: String(data.headline || ''),
                transcript: String(data.transcript || ''),
                answers: stringMapToNumericMap(data.answers),
                customNotes: typeof data.customNotes === 'string' ? data.customNotes : undefined,
                createdAt: toIsoString(data.createdAt),
              };
            })
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setIssues(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'clientIssues')
      )
    );

    // 7. Site Walkthroughs
    const wtQuery = isBootstrappedAdmin
      ? collection(db, 'siteWalkthroughs')
      : query(collection(db, 'siteWalkthroughs'), where('createdByUid', '==', uid));
    unsubs.push(
      onSnapshot(
        wtQuery,
        (snap) => {
          const list: SiteWalkthrough[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: String(data.id || d.id),
                location: String(data.location || ''),
                durationSeconds: Number(data.durationSeconds) || 0,
                zones: Array.isArray(data.zones)
                  ? data.zones.filter((z): z is string => typeof z === 'string')
                  : [],
                complexity: (data.complexity as SiteWalkthrough['complexity']) || 'standard',
                estimatedCaptureMinutes: Number(data.estimatedCaptureMinutes) || 60,
                fastPanWarnings: Number(data.fastPanWarnings) || 0,
                createdAt: toIsoString(data.createdAt),
              };
            })
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setWalkthroughs(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'siteWalkthroughs')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, authUser, teamLoaded, isAuthorized, isBootstrappedAdmin]);

  // Merged 88 accounts + custom field leads + synced overrides
  const accounts = useMemo<AuditedAccount[]>(() => {
    const merged88 = INITIAL_ACCOUNTS.map((base) => {
      const ov = accountOverrides[base.crmId];
      if (!ov) return base;
      const cleanOv = stripUndefined({
        decisionMaker: ov.decisionMaker,
        phone: ov.phone,
        email: ov.email,
        county: ov.county,
        vertical: ov.vertical,
        auditFinding: ov.auditFinding,
        estimatedDealValue: ov.estimatedDealValue,
        stage: ov.stage,
        mood: ov.mood,
        proficiency: ov.proficiency,
        gmailThreadId: ov.gmailThreadId,
        lastMessageId: ov.lastMessageId,
        threadSubject: ov.threadSubject,
        threadStartedAt: ov.threadStartedAt,
        lastEmailSentAt: ov.lastEmailSentAt,
        emailCount: ov.emailCount,
        exportedToCRM: ov.exportedToCRM,
      });
      return { ...base, ...cleanOv };
    });
    return [...customLeadsFromDb, ...merged88];
  }, [accountOverrides, customLeadsFromDb]);

  const progressByCrmId = useMemo<Record<string, AccountProgress>>(() => {
    const out: Record<string, AccountProgress> = {};
    for (const [crmId, ov] of Object.entries(accountOverrides)) {
      if (ov.progress) out[crmId] = ov.progress;
    }
    return out;
  }, [accountOverrides]);

  const territorySlots = useMemo<TerritorySlot[]>(() => {
    const base = createInitialTerritorySlots();
    return base.map((slot) => territoryOverrides[slot.id] ?? slot);
  }, [territoryOverrides]);

  const userProgressByModule = useMemo<Record<string, TrainingProgressRecord>>(() => {
    const map: Record<string, TrainingProgressRecord> = {};
    if (!authUser) return map;
    allTrainingProgress.forEach((rec) => {
      if (rec.userId === authUser.uid) {
        map[rec.moduleId] = rec;
      }
    });
    return map;
  }, [allTrainingProgress, authUser]);

  // Live 1-second ticker for any active 30-minute call sprint block
  const hasRunningSprint = prefs.sprints.some((s) => s.status === 'running');
  useEffect(() => {
    if (!hasRunningSprint) return;
    const interval = window.setInterval(() => {
      let finishedLabel: string | null = null;
      setPrefs((prev) => {
        const nextSprints = prev.sprints.map((block) => {
          if (block.status !== 'running') return block;
          const nextElapsed = block.elapsedSeconds + 1;
          if (nextElapsed >= block.durationSeconds) {
            finishedLabel = block.label;
            return {
              ...block,
              elapsedSeconds: block.durationSeconds,
              status: 'completed' as const,
              completedAt: new Date().toISOString(),
            };
          }
          return { ...block, elapsedSeconds: nextElapsed };
        });
        return { ...prev, sprints: nextSprints };
      });
      if (finishedLabel) {
        notify(`${finishedLabel} complete (30:00). Great work!`);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasRunningSprint, notify]);

  const runningSprint = useMemo(
    () => prefs.sprints.find((s) => s.status === 'running') ?? null,
    [prefs.sprints]
  );

  const latestCaptureMinutes = walkthroughs[0]?.estimatedCaptureMinutes ?? 60;

  // --- Auth & Gmail Handlers ---
  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInTeamMember();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutTeamMember();
    setConnectedGmailEmail(null);
    setMobileMenuOpen(false);
  };

  const handleConnectGmail = useCallback(async (): Promise<string | null> => {
    setIsConnectingGmail(true);
    try {
      const { accessToken, email } = await connectGmailWorkspace(authUser?.email);
      setConnectedGmailEmail(email);
      notify(`Connected Gmail (${email}) for same-thread follow-ups.`);
      return accessToken;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not connect Gmail.');
      return null;
    } finally {
      setIsConnectingGmail(false);
    }
  }, [authUser?.email, notify]);

  // --- Helper to upsert an Account document cleanly under Firestore rules ---
  const persistAccountChanges = useCallback(
    async (
      crmId: string,
      mutableFields: Record<string, unknown>,
      baseAccountOverride?: AuditedAccount
    ) => {
      if (!authUser) return;
      const base = baseAccountOverride ?? accounts.find((a) => a.crmId === crmId);
      if (!base) return;
      const ref = doc(db, 'accounts', crmId);
      const cleanMutable = stripUndefined(mutableFields);

      try {
        if (syncedAccountIdsRef.current.has(crmId)) {
          await updateDoc(ref, {
            ...cleanMutable,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(
            ref,
            stripUndefined({
              crmId: base.crmId,
              company: base.company,
              vertical: base.vertical,
              county: base.county,
              location: base.location,
              tier: base.tier,
              website: base.website,
              siteStatus: base.siteStatus,
              track: base.track,
              trackKey: base.trackKey,
              preBuildValue: base.preBuildValue,
              decisionMaker: base.decisionMaker,
              phone: base.phone,
              email: base.email,
              auditFinding: base.auditFinding,
              estimatedDealValue: base.estimatedDealValue,
              stage: base.stage,
              mood: base.mood,
              proficiency: base.proficiency,
              gmailThreadId: base.gmailThreadId,
              lastMessageId: base.lastMessageId,
              threadSubject: base.threadSubject,
              threadStartedAt: base.threadStartedAt,
              lastEmailSentAt: base.lastEmailSentAt,
              emailCount: base.emailCount,
              isCustomLead: Boolean(base.isCustomLead),
              exportedToCRM: Boolean(base.exportedToCRM),
              ...cleanMutable,
              ownerUid: authUser.uid,
              updatedAt: serverTimestamp(),
            })
          );
          syncedAccountIdsRef.current.add(crmId);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `accounts/${crmId}`);
      }
    },
    [accounts, authUser]
  );

  // --- Sprint Controls ---
  const handleStartSprint = useCallback(
    (id: 'morning' | 'afternoon') => {
      setActiveSprintId(id);
      setPrefs((prev) => ({
        ...prev,
        sprints: prev.sprints.map((block) => {
          if (block.id === id) {
            const restarting = block.status === 'completed';
            return {
              ...block,
              elapsedSeconds: restarting ? 0 : block.elapsedSeconds,
              status: 'running',
              startedAt: block.startedAt ?? new Date().toISOString(),
            };
          }
          if (block.status === 'running') {
            return { ...block, status: 'paused' };
          }
          return block;
        }),
      }));
      notify(
        id === 'morning'
          ? 'Morning 30-minute call block running.'
          : 'Afternoon 30-minute call block running.'
      );
    },
    [notify]
  );

  const handlePauseSprint = useCallback((id: 'morning' | 'afternoon') => {
    setPrefs((prev) => ({
      ...prev,
      sprints: prev.sprints.map((b) =>
        b.id === id && b.status === 'running' ? { ...b, status: 'paused' } : b
      ),
    }));
  }, []);

  const handleResetSprint = useCallback(
    (id: 'morning' | 'afternoon') => {
      setPrefs((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) =>
          b.id === id
            ? {
                ...b,
                elapsedSeconds: 0,
                status: 'idle',
                dialsCount: 0,
                connectedCount: 0,
                meetingsBooked: 0,
                startedAt: undefined,
                completedAt: undefined,
              }
            : b
        ),
      }));
      notify('30-minute call block reset.');
    },
    [notify]
  );

  const handleCompleteSprint = useCallback(
    (id: 'morning' | 'afternoon') => {
      setPrefs((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) =>
          b.id === id
            ? { ...b, status: 'completed', completedAt: new Date().toISOString() }
            : b
        ),
      }));
      if (id === 'morning') {
        setActiveSprintId('afternoon');
        notify('Morning 30-minute block finished. Afternoon block ready.');
      } else {
        notify('Both daily 30-minute call blocks complete.');
      }
    },
    [notify]
  );

  const handleUpdateSprintWindow = useCallback(
    (id: 'morning' | 'afternoon', newWindow: string) => {
      setPrefs((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) =>
          b.id === id ? { ...b, scheduledWindow: newWindow } : b
        ),
      }));
      notify(`Updated call window to ${newWindow}.`);
    },
    [notify]
  );

  const handleEnsureSprintRunningOnCall = useCallback((): 'morning' | 'afternoon' => {
    const currentlyRunning = prefs.sprints.find((s) => s.status === 'running');
    if (currentlyRunning) {
      setActiveSprintId(currentlyRunning.id);
      return currentlyRunning.id;
    }
    const morning = prefs.sprints.find((s) => s.id === 'morning');
    const targetId: 'morning' | 'afternoon' =
      morning && morning.status !== 'completed' ? 'morning' : 'afternoon';
    setActiveSprintId(targetId);
    setPrefs((prev) => ({
      ...prev,
      sprints: prev.sprints.map((b) =>
        b.id === targetId
          ? {
              ...b,
              elapsedSeconds: b.status === 'completed' ? 0 : b.elapsedSeconds,
              status: 'running',
              startedAt: b.startedAt ?? new Date().toISOString(),
            }
          : b
      ),
    }));
    notify(
      `${targetId === 'morning' ? 'Morning' : 'Afternoon'} 30-minute call timer started automatically.`
    );
    return targetId;
  }, [prefs.sprints, notify]);

  // --- Account Playbook Handlers ---
  const handleCompleteStage = useCallback(
    (crmId: string, stageIdx: number, note: string) => {
      const timeStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const current = progressByCrmId[crmId] ?? {
        completedStages: [],
        notes: {},
        timestamps: {},
      };
      const completedStages = current.completedStages.includes(stageIdx)
        ? current.completedStages
        : [...current.completedStages, stageIdx];
      const nextNotes = { ...current.notes, [stageIdx]: note || 'Completed playbook step.' };
      const nextTimestamps = { ...current.timestamps, [stageIdx]: timeStr };

      void persistAccountChanges(crmId, {
        completedStages,
        stageNotes: numericMapToStringMap(nextNotes),
        stageTimestamps: numericMapToStringMap(nextTimestamps),
      });

      notify(
        stageIdx < 4
          ? `Stage ${stageIdx + 1} saved. Stage ${stageIdx + 2} unlocked.`
          : 'All 5 outreach stages completed for this account.'
      );
    },
    [progressByCrmId, persistAccountChanges, notify]
  );

  const handleReopenStage = useCallback(
    (crmId: string, stageIdx: number) => {
      const current = progressByCrmId[crmId];
      if (!current) return;
      void persistAccountChanges(crmId, {
        completedStages: current.completedStages.filter((i) => i < stageIdx),
      });
    },
    [progressByCrmId, persistAccountChanges]
  );

  const handleResetAccount = useCallback(
    (crmId: string) => {
      void persistAccountChanges(crmId, {
        completedStages: [],
        stageNotes: {},
        stageTimestamps: {},
      });
      notify('Account progress reset to Stage 1.');
    },
    [persistAccountChanges, notify]
  );

  const handleUpdateAccountProfile = useCallback(
    (
      crmId: string,
      updates: Partial<Pick<AuditedAccount, 'stage' | 'mood' | 'proficiency' | 'email'>>
    ) => {
      void persistAccountChanges(crmId, updates);
    },
    [persistAccountChanges]
  );

  // --- Territory Slot Handler ---
  const handleUpdateTerritorySlot = useCallback(
    (id: string, status: TerritoryStatus, partnerNotes: string) => {
      if (!authUser) return;
      const slot = territorySlots.find((s) => s.id === id);
      if (!slot) return;
      const ref = doc(db, 'territorySlots', id);
      const op = syncedTerritoryIdsRef.current.has(id)
        ? updateDoc(ref, {
            status,
            partnerNotes: partnerNotes.slice(0, 1000),
            updatedByUid: authUser.uid,
            updatedAt: serverTimestamp(),
          })
        : setDoc(ref, {
            id: slot.id,
            county: slot.county,
            trade: slot.trade,
            status,
            partnerNotes: partnerNotes.slice(0, 1000),
            updatedByUid: authUser.uid,
            updatedAt: serverTimestamp(),
          }).then(() => {
            syncedTerritoryIdsRef.current.add(id);
          });

      op.then(() => notify(`Territory slot updated to ${status}.`)).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `territorySlots/${id}`)
      );
    },
    [authUser, territorySlots, notify]
  );

  const handleQuickReserveCountySlot = useCallback(
    (county: string, trade: string, status: TerritoryStatus, company: string) => {
      const match = territorySlots.find(
        (slot) => slot.county.toLowerCase() === county.toLowerCase() && slot.status === 'open'
      );
      if (!match) return;
      handleUpdateTerritorySlot(match.id, status, `${company} (${trade}) held after call.`);
    },
    [territorySlots, handleUpdateTerritorySlot]
  );

  // --- Field Capture Handlers ---
  const handleAddIssue = useCallback(
    (issue: Omit<ClientIssue, 'id' | 'createdAt'>) => {
      if (!authUser) return;
      const id = `issue-${Date.now()}`;
      setDoc(
        doc(db, 'clientIssues', id),
        stripUndefined({
          id,
          category: issue.category,
          headline: issue.headline.slice(0, 240),
          transcript: issue.transcript.slice(0, 4000),
          answers: numericMapToStringMap(issue.answers || {}),
          customNotes: issue.customNotes ? issue.customNotes.slice(0, 1000) : undefined,
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
        })
      ).catch((err) => handleFirestoreError(err, OperationType.CREATE, `clientIssues/${id}`));
    },
    [authUser]
  );

  const handleAnswerIssueQuestion = useCallback(
    (issueId: string, qIdx: number, value: string) => {
      const existing = issues.find((i) => i.id === issueId);
      if (!existing) return;
      const nextAnswers = { ...existing.answers, [qIdx]: value };
      updateDoc(doc(db, 'clientIssues', issueId), {
        answers: numericMapToStringMap(nextAnswers),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `clientIssues/${issueId}`));
    },
    [issues]
  );

  const handleAddWalkthrough = useCallback(
    (wt: Omit<SiteWalkthrough, 'id' | 'createdAt'>) => {
      if (!authUser) return;
      const id = `wt-${Date.now()}`;
      setDoc(doc(db, 'siteWalkthroughs', id), {
        id,
        location: wt.location.slice(0, 200),
        durationSeconds: Math.max(0, Math.round(wt.durationSeconds)),
        zones: wt.zones.slice(0, 30),
        complexity: wt.complexity,
        estimatedCaptureMinutes: wt.estimatedCaptureMinutes,
        fastPanWarnings: wt.fastPanWarnings,
        createdByUid: authUser.uid,
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `siteWalkthroughs/${id}`));
    },
    [authUser]
  );

  const handleApplyDealValueToRoi = useCallback(
    (dealValue: number) => {
      setPrefs((prev) => ({
        ...prev,
        roi: { ...prev.roi, avgDealValue: dealValue },
      }));
      setActiveTab('roi');
      notify(`Applied $${dealValue.toLocaleString()} average job value to ROI Calculator.`);
    },
    [notify]
  );

  // --- Approved Call Intake Routing Handler ---
  const handleApplyApprovedIntake = useCallback(
    (app: ApprovedIntakeApplication) => {
      if (Object.keys(app.accountUpdates).length > 0) {
        void persistAccountChanges(app.accountCrmId, app.accountUpdates);
      }
      if (app.applyDealValueToRoi && app.applyDealValueToRoi >= 500) {
        setPrefs((prev) => ({
          ...prev,
          roi: { ...prev.roi, avgDealValue: app.applyDealValueToRoi! },
        }));
      }
      if (app.holdCountySlotPending) {
        handleQuickReserveCountySlot(
          app.holdCountySlotPending.county,
          app.holdCountySlotPending.trade,
          'pending',
          app.holdCountySlotPending.company
        );
      }
      if (app.createClientIssue) {
        handleAddIssue({
          category: app.createClientIssue.category,
          headline: app.createClientIssue.headline,
          transcript: app.createClientIssue.transcript,
          answers: {},
        });
      }
    },
    [persistAccountChanges, handleQuickReserveCountySlot, handleAddIssue]
  );

  // --- Call Logging & Same-Thread Email Handlers ---
  const handleLogCall = useCallback(
    (log: Omit<CallLog, 'id'>, alsoMarkCountyPending?: boolean): string => {
      const id = `call-${Date.now()}`;
      if (authUser) {
        const callerName = currentTeamSeat?.name || authUser.displayName || authUser.email || 'Caller';
        const payload = stripUndefined({
          id,
          accountCrmId: log.accountCrmId,
          company: log.company.slice(0, 180),
          contact: log.contact.slice(0, 160),
          county: log.county.slice(0, 80),
          trade: log.trade.slice(0, 120),
          stage: log.stage,
          startedAt: log.startedAt,
          durationSeconds: Math.max(0, Math.round(log.durationSeconds)),
          transcript: log.transcript.slice(0, 12000),
          transcriptionMethod: log.transcriptionMethod,
          outcome: log.outcome,
          followUpDueAt: log.followUpDueAt,
          followUpShared: log.followUpShared,
          followUpSentAt: log.followUpSentAt,
          intakeApproved: log.intakeApproved,
          followUpDraftSubject: log.followUpDraftSubject?.slice(0, 240),
          followUpDraftBody: log.followUpDraftBody?.slice(0, 6000),
          gmailThreadId: log.gmailThreadId?.slice(0, 200),
          gmailMessageId: log.gmailMessageId?.slice(0, 300),
          extractedSummary: log.extractedSummary?.slice(0, 1500),
          mood: log.mood,
          proficiency: log.proficiency,
          sprintSessionId: log.sprintSessionId,
          callerUid: authUser.uid,
          callerName: callerName.slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setDoc(doc(db, 'callLogs', id), payload).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, `callLogs/${id}`)
        );
      }

      setPrefs((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) => {
          if (b.id !== (log.sprintSessionId ?? activeSprintId)) return b;
          return {
            ...b,
            dialsCount: b.dialsCount + 1,
            connectedCount:
              b.connectedCount +
              (log.outcome === 'connected' || log.outcome === 'meetingBooked' ? 1 : 0),
            meetingsBooked: b.meetingsBooked + (log.outcome === 'meetingBooked' ? 1 : 0),
          };
        }),
      }));

      if (alsoMarkCountyPending) {
        handleQuickReserveCountySlot(log.county, log.trade, 'pending', log.company);
      }

      notify('Approved call intake routed and 15-minute live follow-up timer started.');
      return id;
    },
    [authUser, currentTeamSeat, activeSprintId, handleQuickReserveCountySlot, notify]
  );

  const handleSaveAccountThread = useCallback(
    (
      crmId: string,
      threadData: {
        email?: string;
        gmailThreadId: string;
        lastMessageId: string;
        threadSubject: string;
        sentAtIso: string;
      }
    ) => {
      const existing = accounts.find((a) => a.crmId === crmId);
      const nextCount = (existing?.emailCount ?? 0) + 1;
      void persistAccountChanges(crmId, {
        email: threadData.email || existing?.email,
        gmailThreadId: threadData.gmailThreadId,
        lastMessageId: threadData.lastMessageId,
        threadSubject: threadData.threadSubject,
        threadStartedAt: existing?.threadStartedAt || threadData.sentAtIso,
        lastEmailSentAt: threadData.sentAtIso,
        emailCount: nextCount,
      });
    },
    [accounts, persistAccountChanges]
  );

  const handleMarkFollowUpShared = useCallback(
    (
      logId: string,
      mood: ClientMood,
      proficiency: WorkProficiency,
      sentMeta?: {
        gmailThreadId?: string;
        gmailMessageId?: string;
        subject?: string;
        body?: string;
      }
    ) => {
      const payload = stripUndefined({
        followUpShared: true,
        followUpSentAt: new Date().toISOString(),
        mood,
        proficiency,
        gmailThreadId: sentMeta?.gmailThreadId,
        gmailMessageId: sentMeta?.gmailMessageId,
        followUpDraftSubject: sentMeta?.subject?.slice(0, 240),
        followUpDraftBody: sentMeta?.body?.slice(0, 6000),
        updatedAt: serverTimestamp(),
      });
      updateDoc(doc(db, 'callLogs', logId), payload).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `callLogs/${logId}`)
      );
    },
    []
  );

  // --- ROI & Field Prospect Intake ---
  const handleAddProspectLead = useCallback(
    (
      lead: {
        company: string;
        decisionMaker: string;
        phone: string;
        email: string;
        county: string;
        vertical: string;
        mood: ClientMood;
        proficiency: WorkProficiency;
      },
      jumpToCall: boolean
    ) => {
      const newCrmId = `field-${Date.now()}`;
      const newAcc: AuditedAccount = {
        priority: 0,
        crmId: newCrmId,
        company: lead.company,
        vertical: lead.vertical,
        location: `${lead.county} County, IN`,
        county: lead.county,
        tier: 'Tier 1',
        website: 'Verify on call',
        siteStatus: 'Field Intake Lead',
        lastUpdated: 'Added Today',
        track: 'Track D: Direct Outbound Calling',
        auditFinding: 'Added via Field Prospect Intake form.',
        decisionMaker: lead.decisionMaker,
        email: lead.email,
        phone: lead.phone,
        trackKey: 'D',
        preBuildValue: 0,
        stage: 'initialContact',
        mood: lead.mood,
        proficiency: lead.proficiency,
        exportedToCRM: false,
        isCustomLead: true,
      };
      void persistAccountChanges(newCrmId, { isCustomLead: true }, newAcc);
      if (jumpToCall) {
        setCallsSearchJump(lead.company);
        setActiveTab('calls');
        notify(`${lead.company} added. Ready to dial in Calls.`);
      } else {
        notify(`${lead.company} added to your Calls queue.`);
      }
    },
    [persistAccountChanges, notify]
  );

  // --- Training Academy Handlers ---
  const handlePublishModuleVideo = useCallback(
    async (moduleId: string, videoUrl: string, videoTitle: string) => {
      if (!authUser || !isAdmin) {
        notify('Only admins can publish shared team training videos.');
        return;
      }
      try {
        await setDoc(doc(db, 'trainingModules', moduleId), {
          moduleId,
          videoUrl: videoUrl.trim().slice(0, 1000),
          videoTitle: videoTitle.trim().slice(0, 200),
          updatedByUid: authUser.uid,
          updatedAt: serverTimestamp(),
        });
        notify(
          videoUrl
            ? 'Published shared training video for your team.'
            : 'Cleared shared training video URL.'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `trainingModules/${moduleId}`);
      }
    },
    [authUser, isAdmin, notify]
  );

  const handleToggleTrainingStep = useCallback(
    async (moduleId: string, stepId: string) => {
      if (!authUser) return;
      const docId = `${authUser.uid}_${moduleId}`;
      const existing = userProgressByModule[moduleId];
      const prevSteps = existing?.completedStepIds ?? [];
      const nextSteps = prevSteps.includes(stepId)
        ? prevSteps.filter((id) => id !== stepId)
        : [...prevSteps, stepId];
      const userName = currentTeamSeat?.name || authUser.displayName || authUser.email || 'Member';

      try {
        if (syncedProgressIdsRef.current.has(docId)) {
          await updateDoc(doc(db, 'trainingProgress', docId), {
            completedStepIds: nextSteps,
            userName: userName.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'trainingProgress', docId), {
            id: docId,
            userId: authUser.uid,
            userName: userName.slice(0, 120),
            moduleId,
            completedStepIds: nextSteps,
            quizPassed: Boolean(existing?.quizPassed),
            quizScore: existing?.quizScore ?? 0,
            updatedAt: serverTimestamp(),
          });
          syncedProgressIdsRef.current.add(docId);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `trainingProgress/${docId}`);
      }
    },
    [authUser, currentTeamSeat, userProgressByModule]
  );

  const handleSubmitTrainingQuiz = useCallback(
    async (moduleId: string, score: number, passed: boolean) => {
      if (!authUser) return;
      const docId = `${authUser.uid}_${moduleId}`;
      const existing = userProgressByModule[moduleId];
      const userName = currentTeamSeat?.name || authUser.displayName || authUser.email || 'Member';

      try {
        if (syncedProgressIdsRef.current.has(docId)) {
          await updateDoc(doc(db, 'trainingProgress', docId), {
            quizPassed: passed || Boolean(existing?.quizPassed),
            quizScore: score,
            userName: userName.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'trainingProgress', docId), {
            id: docId,
            userId: authUser.uid,
            userName: userName.slice(0, 120),
            moduleId,
            completedStepIds: existing?.completedStepIds ?? [],
            quizPassed: passed,
            quizScore: score,
            updatedAt: serverTimestamp(),
          });
          syncedProgressIdsRef.current.add(docId);
        }
        notify(
          passed
            ? 'Module certified! Your progress has been recorded for the team.'
            : 'Quiz submitted. Review the explanations and try again to certify.'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `trainingProgress/${docId}`);
      }
    },
    [authUser, currentTeamSeat, userProgressByModule, notify]
  );

  // --- Team Management Handlers (4 Starter Seats + Easy Add Later) ---
  const handleSaveTeamMember = useCallback(
    async (member: TeamMember) => {
      if (!isAdmin) return;
      const existing = teamMembers.find((m) => m.seatId === member.seatId);
      const ref = doc(db, 'teamMembers', member.seatId);
      try {
        if (existing) {
          await updateDoc(
            ref,
            stripUndefined({
              name: member.name.slice(0, 120),
              email: member.email.toLowerCase().slice(0, 200),
              role: member.role,
              status: member.status,
              assignedCounties: member.assignedCounties.slice(0, 200),
              uid: member.uid,
              updatedAt: serverTimestamp(),
            })
          );
          notify(`Saved team seat for ${member.name}.`);
        } else {
          await setDoc(
            ref,
            stripUndefined({
              seatId: member.seatId,
              name: member.name.slice(0, 120),
              email: member.email.toLowerCase().slice(0, 200),
              role: member.role,
              status: member.status,
              assignedCounties: member.assignedCounties.slice(0, 200),
              uid: member.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          notify(`Added new team seat: ${member.name}.`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `teamMembers/${member.seatId}`);
      }
    },
    [isAdmin, teamMembers, notify]
  );

  const handleDeleteTeamMember = useCallback(
    async (seatId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'teamMembers', seatId));
        notify('Team seat removed.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `teamMembers/${seatId}`);
      }
    },
    [isAdmin, notify]
  );

  // --- CSV Exports ---
  const downloadCsv = (filename: string, rows: string[][]) => {
    const esc = (v: string) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportProspectsCsv = useCallback(() => {
    const custom = accounts.filter((a) => a.isCustomLead);
    const rows = [
      ['Company', 'Decision Maker', 'Phone', 'Email', 'County', 'Trade', 'Stage', 'Mood'],
      ...custom.map((c) => [
        c.company,
        c.decisionMaker,
        c.phone,
        c.email,
        c.county,
        c.vertical,
        c.stage,
        c.mood,
      ]),
    ];
    downloadCsv('heritagecp_field_prospects.csv', rows);
    custom.forEach((c) => {
      void persistAccountChanges(c.crmId, { exportedToCRM: true });
    });
    notify(`Exported ${custom.length} field leads to CSV.`);
  }, [accounts, persistAccountChanges, notify]);

  const handleExportFull88Csv = useCallback(() => {
    const rows = [
      [
        'Priority',
        'CRM ID',
        'Company',
        'County',
        'Track',
        'Stages Completed',
        'Stage 1 Note',
        'Stage 2 Note',
        'Stage 3 Note',
        'Stage 4 Note',
        'Stage 5 Note',
      ],
      ...accounts.map((a) => {
        const p = progressByCrmId[a.crmId];
        return [
          String(a.priority),
          a.crmId,
          a.company,
          a.county,
          a.track,
          `${p?.completedStages.length ?? 0}/5`,
          p?.notes[0] ?? '',
          p?.notes[1] ?? '',
          p?.notes[2] ?? '',
          p?.notes[3] ?? '',
          p?.notes[4] ?? '',
        ];
      }),
    ];
    downloadCsv('heritagecp_88_account_progress.csv', rows);
    notify('Exported 88-account outreach progress CSV.');
  }, [accounts, progressByCrmId, notify]);

  const customLeads = useMemo(() => accounts.filter((a) => a.isCustomLead), [accounts]);
  const pendingFollowUpCount = useMemo(
    () => callLogs.filter((l) => !l.followUpShared).length,
    [callLogs]
  );

  // --- Auth Gate Rendering ---
  if (!authReady) {
    return (
      <AuthGate
        mode="loading"
        isSigningIn={false}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!authUser) {
    return (
      <AuthGate
        mode="signin"
        errorMessage={authError}
        isSigningIn={isSigningIn}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!teamLoaded) {
    return (
      <AuthGate
        mode="loading"
        isSigningIn={false}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!isAuthorized) {
    return (
      <AuthGate
        mode="unauthorized"
        userEmail={authUser.email}
        isSigningIn={false}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  const displayName = currentTeamSeat?.name || authUser.displayName || authUser.email || 'Team Member';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F8] dark:bg-[#110D0D] text-[#171512] dark:text-neutral-100">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex-1 flex">
        {/* Desktop Left Sidebar Navigation */}
        <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between border-r border-red-100 dark:border-neutral-800 bg-white dark:bg-[#140F0F] px-4 py-5 sticky top-0 h-screen overflow-y-auto">
          <div className="space-y-6">
            {/* Brand Wordmark */}
            <div className="px-2 pb-3 border-b-2 border-[#B91C1C]">
              <div className="font-editorial text-lg font-black tracking-tight text-[#B91C1C] dark:text-red-400 leading-tight">
                Heritage Commercial
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                Central Indiana Field Companion
              </div>
            </div>

            {/* Primary Navigation */}
            <nav aria-label="Primary" className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-neutral-700 dark:text-neutral-400 hover:bg-red-50/70 dark:hover:bg-neutral-900 hover:text-[#B91C1C] dark:hover:text-red-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'calls' && pendingFollowUpCount > 0 && (
                      <span
                        className={`text-[11px] font-mono-tabular font-semibold ${
                          isActive ? 'text-red-100' : 'text-[#B91C1C] dark:text-red-400'
                        }`}
                      >
                        {pendingFollowUpCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Live 30-Min Sprint Reminder when browsing another tab */}
            {runningSprint && activeTab !== 'calls' && (
              <button
                type="button"
                onClick={() => setActiveTab('calls')}
                className="w-full text-left rounded-lg border border-[#B91C1C]/35 dark:border-red-500/40 bg-red-50/70 dark:bg-red-950/30 p-3 space-y-1 cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#B91C1C] dark:text-red-300">
                  <span>{runningSprint.label}</span>
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <div className="font-mono-tabular text-lg font-bold text-neutral-900 dark:text-white">
                  {fmtMMSS(runningSprint.durationSeconds - runningSprint.elapsedSeconds)}
                </div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Return to active call block
                </div>
              </button>
            )}
          </div>

          {/* Sidebar Footer: User Profile, Gmail Status, Theme & Sign Out */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
            <div className="px-2 space-y-0.5">
              <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                {authUser.email}
              </div>
              <div className="flex items-center gap-2 pt-1 text-[10px] font-semibold">
                <span className="text-[#B91C1C] dark:text-red-400 uppercase tracking-wide">
                  {isAdmin ? 'Admin Seat' : 'Caller Seat'}
                </span>
                <span className="text-neutral-400">·</span>
                <span
                  className={
                    connectedGmailEmail
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }
                >
                  {connectedGmailEmail ? 'Gmail Ready' : 'Gmail Not Linked'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPrefs((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {prefs.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{prefs.darkMode ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-[#B91C1C] dark:hover:text-red-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Mobile Top Header */}
          <header className="md:hidden sticky top-0 z-30 h-13 px-4 bg-white/95 dark:bg-[#140F0F]/95 backdrop-blur border-b-2 border-[#B91C1C] flex items-center justify-between gap-2">
            <span className="font-editorial text-base font-black text-[#B91C1C] dark:text-red-400 whitespace-nowrap truncate">
              Heritage Commercial
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {runningSprint && (
                <button
                  type="button"
                  onClick={() => setActiveTab('calls')}
                  className="font-mono-tabular text-xs font-bold text-[#B91C1C] dark:text-red-400 inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 dark:bg-red-950/40 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  {fmtMMSS(runningSprint.durationSeconds - runningSprint.elapsedSeconds)}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPrefs((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
                aria-label="Toggle color theme"
                className="w-10 h-10 rounded-lg text-neutral-600 dark:text-neutral-300 inline-flex items-center justify-center cursor-pointer"
              >
                {prefs.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Active Workspace Viewport */}
          <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-10">
            {activeTab === 'calls' && (
              <CallsWorkspace
                accounts={accounts}
                progressByCrmId={progressByCrmId}
                callLogs={callLogs}
                sprints={prefs.sprints}
                activeSprintId={activeSprintId}
                initialSearchQuery={callsSearchJump}
                latestCaptureMinutes={latestCaptureMinutes}
                connectedGmailEmail={connectedGmailEmail}
                isConnectingGmail={isConnectingGmail}
                onConnectGmail={handleConnectGmail}
                onClearInitialSearch={() => setCallsSearchJump('')}
                onSelectSprint={setActiveSprintId}
                onStartSprint={handleStartSprint}
                onPauseSprint={handlePauseSprint}
                onResetSprint={handleResetSprint}
                onCompleteSprint={handleCompleteSprint}
                onUpdateSprintWindow={handleUpdateSprintWindow}
                onEnsureSprintRunningOnCall={handleEnsureSprintRunningOnCall}
                onCompleteStage={handleCompleteStage}
                onReopenStage={handleReopenStage}
                onResetAccount={handleResetAccount}
                onLogCall={handleLogCall}
                onApplyApprovedIntake={handleApplyApprovedIntake}
                onSaveAccountThread={handleSaveAccountThread}
                onMarkFollowUpShared={handleMarkFollowUpShared}
                onUpdateAccountProfile={handleUpdateAccountProfile}
                onNotify={notify}
                onQuickReserveCountySlot={handleQuickReserveCountySlot}
              />
            )}

            {activeTab === 'territories' && (
              <TerritoriesWorkspace
                slots={territorySlots}
                accounts={accounts}
                darkMode={prefs.darkMode}
                onUpdateSlot={handleUpdateTerritorySlot}
                onJumpToCountyCalls={(county) => {
                  setCallsSearchJump(county);
                  setActiveTab('calls');
                  notify(`Filtered Calls queue for ${county} County.`);
                }}
                onJumpToAccountCall={(company) => {
                  setCallsSearchJump(company);
                  setActiveTab('calls');
                  notify(`Opened ${company} in Calls.`);
                }}
              />
            )}

            {activeTab === 'capture' && (
              <CaptureWorkspace
                issues={issues}
                walkthroughs={walkthroughs}
                onAddIssue={handleAddIssue}
                onAnswerIssueQuestion={handleAnswerIssueQuestion}
                onAddWalkthrough={handleAddWalkthrough}
                onApplyDealValueToRoi={handleApplyDealValueToRoi}
                onNotify={notify}
              />
            )}

            {activeTab === 'roi' && (
              <RoiIntakeWorkspace
                roi={prefs.roi}
                customLeads={customLeads}
                onChangeRoi={(next) => setPrefs((prev) => ({ ...prev, roi: next }))}
                onAddProspectLead={handleAddProspectLead}
                onExportProspectsCsv={handleExportProspectsCsv}
                onExportFull88Csv={handleExportFull88Csv}
              />
            )}

            {activeTab === 'training' && (
              <TrainingWorkspace
                isAdmin={isAdmin}
                publishedVideos={publishedVideos}
                userProgressByModule={userProgressByModule}
                onPublishModuleVideo={handlePublishModuleVideo}
                onToggleStep={handleToggleTrainingStep}
                onSubmitQuiz={handleSubmitTrainingQuiz}
                onNavigateTab={setActiveTab}
                onNotify={notify}
              />
            )}

            {activeTab === 'portfolio' && <PortfolioWorkspace onNotify={notify} />}

            {activeTab === 'team' && (
              <TeamManagementWorkspace
                currentUserEmail={authUser.email || ''}
                isAdmin={isAdmin}
                teamMembers={teamMembers}
                callLogs={callLogs}
                allTrainingProgress={allTrainingProgress}
                connectedGmailEmail={connectedGmailEmail}
                isConnectingGmail={isConnectingGmail}
                onConnectGmail={() => void handleConnectGmail()}
                onSaveTeamMember={handleSaveTeamMember}
                onDeleteTeamMember={handleDeleteTeamMember}
              />
            )}
          </main>

          {/* Phone Bottom Navigation Dock (5 Touch-Friendly Targets + More Drawer) */}
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-15 bg-white/95 dark:bg-[#140F0F]/95 backdrop-blur border-t border-red-100 dark:border-neutral-800 grid grid-cols-5"
          >
            {MOBILE_PRIMARY_TABS.map((tabId) => {
              const item = NAV_ITEMS.find((n) => n.id === tabId)!;
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors relative ${
                    isActive
                      ? 'text-[#B91C1C] dark:text-red-400 font-bold'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{item.shortLabel}</span>
                  {item.id === 'calls' && pendingFollowUpCount > 0 && (
                    <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#B91C1C]" />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                mobileMenuOpen || activeTab === 'roi' || activeTab === 'portfolio' || activeTab === 'team'
                  ? 'text-[#B91C1C] dark:text-red-400 font-bold'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>More</span>
            </button>
          </nav>

          {/* Phone "More" Slide-Up Sheet (ROI, Portfolio, Team, Gmail, Sign Out) */}
          {mobileMenuOpen && (
            <div className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end">
              <div className="w-full bg-white dark:bg-[#181212] border-t border-red-200 dark:border-neutral-800 rounded-t-2xl p-5 pb-20 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
                  <div>
                    <div className="text-sm font-bold text-neutral-900 dark:text-white">
                      {displayName}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {authUser.email} · {isAdmin ? 'Admin' : 'Caller'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-9 h-9 rounded-lg text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {(['roi', 'portfolio', 'team'] as NavTab[]).map((tabId) => {
                    const item = NAV_ITEMS.find((n) => n.id === tabId)!;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 cursor-pointer ${
                          activeTab === item.id
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-neutral-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleConnectGmail();
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-red-200 dark:border-neutral-700 text-sm font-semibold text-neutral-800 dark:text-neutral-200 flex items-center justify-between cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3">
                      <Mail className="w-4 h-4 text-[#B91C1C] dark:text-red-400" />
                      <span>{connectedGmailEmail ? 'Reconnect Gmail' : 'Connect Gmail'}</span>
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      {connectedGmailEmail ? 'Linked' : 'Not linked'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-semibold text-[#B91C1C] dark:text-red-400 flex items-center gap-3 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transient Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-6 right-4 sm:right-6 z-50 bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 px-4 py-2.5 rounded-lg shadow-xl border border-red-500/30 text-xs font-semibold inline-flex items-center gap-2 max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
