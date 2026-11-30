import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  Link2,
  Loader2,
  Lock,
  Mail,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  AccountProgress,
  AuditedAccount,
  CallLog,
  CallSprintBlock,
  ClientMood,
  ExtractedCallIntake,
  IssueCategoryKey,
  SalesStage,
  TerritoryStatus,
  TrackKey,
  WorkProficiency,
} from '../types';
import { TRACK_PROCESSES } from '../data/accounts88';
import {
  buildPersonalizedFollowUp,
  COUNTIES,
  MOOD_OPTIONS,
  PROFICIENCY_OPTIONS,
  STAGE_SCRIPTS,
} from '../data/scriptsAndSeeds';
import { CallSprintBanner } from './CallSprintBanner';
import { CallingScriptHelper } from './CallingScriptHelper';
import { CallLogDetailPanel } from './CallLogDetailPanel';
import { SprintPerformanceDashboard } from './SprintPerformanceDashboard';
import { CrmExportModal } from './CrmExportModal';
import { FollowUpTemplateLibrary } from './FollowUpTemplateLibrary';
import { MeetingSchedulerPanel } from './MeetingSchedulerPanel';
import type { FollowUpTemplateCategory } from '../data/followUpEmailTemplates';
import { getFirebaseIdToken, getGmailAccessToken } from '../lib/firebase';
import {
  findExistingThreadForProspect,
  sendThreadedFollowUpEmail,
} from '../lib/gmailThread';
import {
  formatMeetingDateRange,
  upsertInviteIntoEmailBody,
  type ScheduledMeetingInvite,
} from '../lib/googleCalendar';

export interface ApprovedIntakeApplication {
  accountCrmId: string;
  accountUpdates: Partial<
    Pick<
      AuditedAccount,
      | 'decisionMaker'
      | 'phone'
      | 'email'
      | 'county'
      | 'vertical'
      | 'auditFinding'
      | 'estimatedDealValue'
      | 'mood'
      | 'proficiency'
      | 'stage'
    >
  >;
  applyDealValueToRoi?: number;
  holdCountySlotPending?: {
    county: string;
    trade: string;
    company: string;
  };
  createClientIssue?: {
    category: IssueCategoryKey;
    headline: string;
    transcript: string;
  };
}

interface CallsWorkspaceProps {
  accounts: AuditedAccount[];
  progressByCrmId: Record<string, AccountProgress>;
  callLogs: CallLog[];
  sprints: CallSprintBlock[];
  activeSprintId: 'morning' | 'afternoon';
  darkMode: boolean;
  initialSearchQuery?: string;
  latestCaptureMinutes: number;
  connectedGmailEmail: string | null;
  isConnectingGmail: boolean;
  onConnectGmail: () => Promise<string | null>;
  onClearInitialSearch?: () => void;
  onSelectSprint: (id: 'morning' | 'afternoon') => void;
  onStartSprint: (id: 'morning' | 'afternoon') => void;
  onPauseSprint: (id: 'morning' | 'afternoon') => void;
  onResetSprint: (id: 'morning' | 'afternoon') => void;
  onCompleteSprint: (id: 'morning' | 'afternoon') => void;
  onUpdateSprintWindow: (id: 'morning' | 'afternoon', newWindow: string) => void;
  onEnsureSprintRunningOnCall: () => 'morning' | 'afternoon';
  onCompleteStage: (crmId: string, stageIdx: number, note: string) => void;
  onReopenStage: (crmId: string, stageIdx: number) => void;
  onResetAccount: (crmId: string) => void;
  onLogCall: (log: Omit<CallLog, 'id'>, alsoMarkCountyPending?: boolean) => string;
  onApplyApprovedIntake: (application: ApprovedIntakeApplication) => void;
  onSaveAccountThread: (
    crmId: string,
    threadData: {
      email?: string;
      gmailThreadId: string;
      lastMessageId: string;
      threadSubject: string;
      sentAtIso: string;
    }
  ) => void;
  onMarkFollowUpShared: (
    logId: string,
    mood: ClientMood,
    proficiency: WorkProficiency,
    sentMeta?: {
      gmailThreadId?: string;
      gmailMessageId?: string;
      subject?: string;
      body?: string;
    }
  ) => void;
  onUpdateCallLogSummary: (logId: string, extractedSummary: string) => Promise<void>;
  onUpdateAccountProfile: (
    crmId: string,
    updates: Partial<Pick<AuditedAccount, 'stage' | 'mood' | 'proficiency' | 'email'>>
  ) => void;
  onSyncAccountNotes: (crmId: string, notes: string) => Promise<void>;
  onNotify: (message: string) => void;
  onMarkAccountsExported?: (crmIds: string[]) => void;
  onQuickReserveCountySlot: (
    county: string,
    trade: string,
    status: TerritoryStatus,
    company: string
  ) => void;
}

interface PendingApprovalSession {
  account: AuditedAccount;
  stage: SalesStage;
  startedAt: string;
  durationSeconds: number;
  sprintSessionId: 'morning' | 'afternoon';
  transcript: string;
  transcriptionMethod: 'gemini-audio' | 'live-speech' | 'manual';
  outcome: CallLog['outcome'];
  summary: string;
  // Editable extracted fields
  decisionMaker: string;
  phone: string;
  email: string;
  county: string;
  vertical: string;
  estimatedDealValue: number;
  mood: ClientMood;
  proficiency: WorkProficiency;
  auditNoteToAppend: string;
  holdCountySlotPending: boolean;
  issueHasIssue: boolean;
  issueCategory: IssueCategoryKey;
  issueHeadline: string;
  followUpSubject: string;
  followUpBody: string;
  scheduledInvite?: ScheduledMeetingInvite | null;
  // Per-field routing checkboxes
  applyDecisionMaker: boolean;
  applyPhone: boolean;
  applyEmail: boolean;
  applyCounty: boolean;
  applyVertical: boolean;
  applyDealValue: boolean;
  applyAuditNote: boolean;
  applyHoldCounty: boolean;
  applyCreateIssue: boolean;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativeElapsed(iso: string | undefined, nowMs: number): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ${diffSec % 60}s ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ${diffMin % 60}m ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio data.'));
    reader.readAsDataURL(blob);
  });
}

function stripEmDashes(text: string): string {
  return text.replaceAll('—', ', ').replaceAll('–', '-');
}

function defaultTemplateCategoryForStage(stage: SalesStage): FollowUpTemplateCategory {
  switch (stage) {
    case 'proofPilotPitch':
    case 'followUp':
      return 'Budget Discussion';
    case 'onboarding':
      return 'Site Visit Scheduled';
    case 'initialContact':
    case 'discovery':
    default:
      return 'Initial Outreach';
  }
}

function trackToneClass(trackKey: TrackKey): string {
  switch (trackKey) {
    case 'A':
      return 'text-emerald-700 dark:text-white';
    case 'B':
      return 'text-[#B91C1C] dark:text-zinc-200';
    case 'C':
      return 'text-amber-700 dark:text-zinc-300';
    case 'D':
      return 'text-neutral-600 dark:text-zinc-400';
    case 'X':
      return 'text-rose-700 dark:text-zinc-500';
  }
}

function trackShortLabel(trackKey: TrackKey): string {
  switch (trackKey) {
    case 'A':
      return 'Track A · $1,500';
    case 'B':
      return 'Track B · $950';
    case 'C':
      return 'Track C · Hook';
    case 'D':
      return 'Track D · Outbound';
    case 'X':
      return 'Out of Territory';
  }
}

export const CallsWorkspace: React.FC<CallsWorkspaceProps> = ({
  accounts,
  progressByCrmId,
  callLogs,
  sprints,
  activeSprintId,
  darkMode,
  initialSearchQuery,
  latestCaptureMinutes,
  connectedGmailEmail,
  isConnectingGmail,
  onConnectGmail,
  onClearInitialSearch,
  onSelectSprint,
  onStartSprint,
  onPauseSprint,
  onResetSprint,
  onCompleteSprint,
  onUpdateSprintWindow,
  onEnsureSprintRunningOnCall,
  onCompleteStage,
  onReopenStage,
  onResetAccount,
  onLogCall,
  onApplyApprovedIntake,
  onSaveAccountThread,
  onMarkFollowUpShared,
  onUpdateCallLogSummary,
  onUpdateAccountProfile,
  onSyncAccountNotes,
  onNotify,
  onMarkAccountsExported,
}) => {
  const [subView, setSubView] = useState<'queue' | 'logs' | 'analytics'>('queue');
  const [crmExportOpen, setCrmExportOpen] = useState(false);
  const [selectedCallLogId, setSelectedCallLogId] = useState<string>('');
  const [search, setSearch] = useState(initialSearchQuery ?? '');
  const [trackFilter, setTrackFilter] = useState<'ALL' | TrackKey>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [selectedCrmId, setSelectedCrmId] = useState<string>(accounts[0]?.crmId ?? '');
  const [stageNoteDraft, setStageNoteDraft] = useState('');
  const [accountNotesDraft, setAccountNotesDraft] = useState('');
  const [syncingNotesCrmIds, setSyncingNotesCrmIds] = useState<Record<string, boolean>>({});
  const [syncedNotesCrmIds, setSyncedNotesCrmIds] = useState<Record<string, boolean>>({});
  const [showMessageHelper, setShowMessageHelper] = useState(false);

  // Active live call state
  const [activeCallAccount, setActiveCallAccount] = useState<AuditedAccount | null>(null);
  const [activeCallStage, setActiveCallStage] = useState<SalesStage>('initialContact');
  const [activeCallSec, setActiveCallSec] = useState(0);
  const [activeCallStartedAt, setActiveCallStartedAt] = useState<string>('');
  const [activeCallSprintId, setActiveCallSprintId] = useState<'morning' | 'afternoon'>('morning');
  const [checkedPoints, setCheckedPoints] = useState<Record<string, boolean>>({});
  const [callDebriefNote, setCallDebriefNote] = useState('');
  const [callOutcome, setCallOutcome] = useState<CallLog['outcome']>('connected');
  const [markSlotPendingOnEnd, setMarkSlotPendingOnEnd] = useState(false);

  // Real audio recorder + live captioning state
  const [audioRecordState, setAudioRecordState] = useState<
    'idle' | 'recording' | 'denied' | 'unavailable'
  >('idle');
  const [recordedBytes, setRecordedBytes] = useState(0);
  const [uploadedAudioFile, setUploadedAudioFile] = useState<File | null>(null);
  const [isDictating, setIsDictating] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Post-call processing & Intake Approval Drawer state
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApprovalSession | null>(null);
  const [retranscribing, setRetranscribing] = useState(false);

  // Same-Thread Gmail Follow-Up Composer Modal state
  const [shareModalLogId, setShareModalLogId] = useState<string | null>(null);
  const [shareToEmail, setShareToEmail] = useState('');
  const [shareSubject, setShareSubject] = useState('');
  const [shareMood, setShareMood] = useState<ClientMood>('busy');
  const [shareProficiency, setShareProficiency] = useState<WorkProficiency>('fieldOwnerSimple');
  const [shareTextDraft, setShareTextDraft] = useState('');
  const [shareScheduledInvite, setShareScheduledInvite] = useState<ScheduledMeetingInvite | null>(null);
  const [resolvedThread, setResolvedThread] = useState<{
    threadId: string;
    lastMessageId: string;
    subject: string;
    source: 'account' | 'gmail-search';
  } | null>(null);
  const [lookingUpThread, setLookingUpThread] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendEmailError, setSendEmailError] = useState<string | null>(null);

  // Live 1-second clock for 15-min SLA countdown & thread elapsed timing
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (initialSearchQuery) {
      const q = initialSearchQuery.trim().toLowerCase();
      setTrackFilter('ALL');
      setTierFilter('ALL');
      setSearch(initialSearchQuery);
      setSubView('queue');
      const exactMatch =
        accounts.find((a) => a.company.toLowerCase() === q) ??
        accounts.find(
          (a) =>
            a.company.toLowerCase().includes(q) ||
            a.county.toLowerCase() === q ||
            a.location.toLowerCase().includes(q)
        );
      if (exactMatch) {
        setSelectedCrmId(exactMatch.crmId);
      }
      onClearInitialSearch?.();
    }
  }, [initialSearchQuery, accounts, onClearInitialSearch]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Live call duration timer (starts immediately on Start Call)
  useEffect(() => {
    if (!activeCallAccount) return;
    const id = window.setInterval(() => {
      setActiveCallSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeCallAccount]);

  // Cleanup microphone & speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (trackFilter !== 'ALL' && acc.trackKey !== trackFilter) return false;
      if (tierFilter !== 'ALL' && acc.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        acc.company.toLowerCase().includes(q) ||
        acc.vertical.toLowerCase().includes(q) ||
        acc.location.toLowerCase().includes(q) ||
        acc.county.toLowerCase().includes(q) ||
        acc.decisionMaker.toLowerCase().includes(q) ||
        acc.auditFinding.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, trackFilter, tierFilter]);

  const selectedAccount =
    accounts.find((a) => a.crmId === selectedCrmId) ?? filteredAccounts[0] ?? accounts[0];

  const selectedProgress: AccountProgress = selectedAccount
    ? progressByCrmId[selectedAccount.crmId] ?? {
        completedStages: [],
        notes: {},
        timestamps: {},
      }
    : { completedStages: [], notes: {}, timestamps: {} };

  const outreachStats = useMemo(() => {
    let started = 0;
    let stagesDone = 0;
    let preBuildPipeline = 0;
    accounts.forEach((a) => {
      if (a.trackKey === 'X') return;
      const p = progressByCrmId[a.crmId];
      if (!p || p.completedStages.length === 0) return;
      started += 1;
      stagesDone += p.completedStages.length;
      if (p.completedStages.includes(3) && a.preBuildValue > 0) {
        preBuildPipeline += a.preBuildValue;
      }
    });
    const activeTotal = accounts.filter((a) => a.trackKey !== 'X').length;
    const pendingFollowUps = callLogs.filter((c) => !c.followUpShared).length;
    return { started, activeTotal, stagesDone, preBuildPipeline, pendingFollowUps };
  }, [accounts, progressByCrmId, callLogs]);

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
  };

  const startSpeechRecognition = (silentIfUnavailable = false) => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      if (!silentIfUnavailable) {
        onNotify('Live browser captions unavailable; your call audio is still recording for Gemini transcription.');
      }
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
        }
        setCallDebriefNote(combined.trim());
      };
      rec.onerror = () => setIsDictating(false);
      rec.onend = () => setIsDictating(false);
      rec.start();
      recognitionRef.current = rec;
      setIsDictating(true);
    } catch {
      setIsDictating(false);
    }
  };

  const startAudioRecording = async () => {
    recordedChunksRef.current = [];
    setRecordedBytes(0);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setAudioRecordState('unavailable');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const chosenType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
          setRecordedBytes((prev) => prev + ev.data.size);
        }
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setAudioRecordState('recording');
    } catch {
      setAudioRecordState('denied');
    }
  };

  const stopAudioRecordingAndGetBlob = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      const stream = mediaStreamRef.current;

      const cleanupStream = () => {
        if (stream) {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        mediaRecorderRef.current = null;
        setAudioRecordState('idle');
      };

      if (!recorder || recorder.state === 'inactive') {
        cleanupStream();
        if (recordedChunksRef.current.length > 0) {
          const mime = recordedChunksRef.current[0]?.type || 'audio/webm';
          resolve(new Blob(recordedChunksRef.current, { type: mime }));
        } else {
          resolve(null);
        }
        return;
      }

      recorder.onstop = () => {
        const mime = recorder.mimeType || recordedChunksRef.current[0]?.type || 'audio/webm';
        const blob =
          recordedChunksRef.current.length > 0
            ? new Blob(recordedChunksRef.current, { type: mime })
            : null;
        cleanupStream();
        resolve(blob);
      };

      try {
        recorder.stop();
      } catch {
        cleanupStream();
        resolve(null);
      }
    });
  };

  const startLiveCall = (acc: AuditedAccount, overrideStage?: SalesStage) => {
    if (acc.trackKey === 'X') {
      onNotify('Flagged out-of-territory account (Arizona). Do not dial.');
      return;
    }
    const runningSprintId = onEnsureSprintRunningOnCall();
    setActiveCallSprintId(runningSprintId);
    setActiveCallAccount(acc);
    setActiveCallStage(overrideStage ?? acc.stage);
    setActiveCallSec(0);
    setActiveCallStartedAt(new Date().toISOString());
    setCheckedPoints({});
    setCallDebriefNote('');
    setCallOutcome('connected');
    setMarkSlotPendingOnEnd(false);
    setUploadedAudioFile(null);
    setProcessingError(null);
    void startAudioRecording();
    startSpeechRecognition(true);
  };

  const cancelLiveCall = async () => {
    stopSpeechRecognition();
    await stopAudioRecordingAndGetBlob();
    setActiveCallAccount(null);
  };

  const runServerTranscribe = async (audioBlob: Blob): Promise<string> => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) {
      throw new Error('Sign in required for server-side call transcription.');
    }
    const audioBase64 = await blobToBase64(audioBlob);
    const res = await fetch('/api/calls/transcribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
      }),
    });
    const data = (await res.json()) as { transcript?: string; error?: string };
    if (!res.ok || !data.transcript) {
      throw new Error(data.error || 'Could not transcribe audio.');
    }
    return data.transcript.trim();
  };

  const runServerExtractAndDraft = async (
    transcript: string,
    acc: AuditedAccount,
    stage: SalesStage
  ): Promise<ExtractedCallIntake> => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) {
      throw new Error('Sign in required to route intake fields.');
    }
    const res = await fetch('/api/calls/extract-and-draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        transcript,
        account: {
          company: acc.company,
          decisionMaker: acc.decisionMaker,
          phone: acc.phone,
          email: acc.email,
          county: acc.county,
          vertical: acc.vertical,
          stage,
          auditFinding: acc.auditFinding,
          threadSubject: acc.threadSubject,
          hasExistingThread: Boolean(acc.gmailThreadId || acc.threadSubject),
        },
        latestCaptureMinutes,
      }),
    });
    const data = (await res.json()) as { extracted?: ExtractedCallIntake; error?: string };
    if (!res.ok || !data.extracted) {
      throw new Error(data.error || 'Could not extract intake fields from transcript.');
    }
    return data.extracted;
  };

  const buildApprovalSessionFromExtraction = (
    acc: AuditedAccount,
    stage: SalesStage,
    startedAt: string,
    durationSeconds: number,
    sprintSessionId: 'morning' | 'afternoon',
    transcript: string,
    transcriptionMethod: 'gemini-audio' | 'live-speech' | 'manual',
    fallbackOutcome: CallLog['outcome'],
    fallbackHoldCounty: boolean,
    extracted: ExtractedCallIntake | null
  ): PendingApprovalSession => {
    const fallbackDraft = buildPersonalizedFollowUp({
      contactName: extracted?.decisionMaker || acc.decisionMaker,
      companyName: acc.company,
      countyName: extracted?.county || acc.county,
      tradeName: extracted?.vertical || acc.vertical,
      stage,
      auditFinding: acc.auditFinding,
      mood: extracted?.mood || acc.mood,
      proficiency: extracted?.proficiency || acc.proficiency,
      estimatedCaptureMinutes: latestCaptureMinutes,
    });

    const lockedSubject =
      acc.threadSubject ||
      stripEmDashes(extracted?.followUpSubject || fallbackDraft.subject);

    const dm = (extracted?.decisionMaker || '').trim();
    const ph = (extracted?.phone || '').trim();
    const em = (extracted?.email || '').trim();
    const co = (extracted?.county || '').trim();
    const vt = (extracted?.vertical || '').trim();
    const dealVal = Number(extracted?.estimatedDealValue) || 0;
    const note = (extracted?.auditNoteToAppend || '').trim();
    const holdCounty = Boolean(extracted?.holdCountySlotPending || fallbackHoldCounty);
    const hasIssue = Boolean(extracted?.detectedIssue?.hasIssue && extracted?.detectedIssue?.headline);

    return {
      account: acc,
      stage,
      startedAt,
      durationSeconds,
      sprintSessionId,
      transcript,
      transcriptionMethod,
      outcome: extracted?.outcome || fallbackOutcome,
      summary:
        extracted?.summary ||
        `Completed ${STAGE_SCRIPTS[stage].label} call with ${acc.decisionMaker} (${acc.county} County).`,
      decisionMaker: dm,
      phone: ph,
      email: em,
      county: co,
      vertical: vt,
      estimatedDealValue: dealVal,
      mood: extracted?.mood || acc.mood,
      proficiency: extracted?.proficiency || acc.proficiency,
      auditNoteToAppend: note,
      holdCountySlotPending: holdCounty,
      issueHasIssue: hasIssue,
      issueCategory: extracted?.detectedIssue?.category || 'other',
      issueHeadline: extracted?.detectedIssue?.headline || '',
      followUpSubject: lockedSubject,
      followUpBody: stripEmDashes(extracted?.followUpBody || fallbackDraft.body),
      applyDecisionMaker: Boolean(dm && dm.toLowerCase() !== acc.decisionMaker.toLowerCase()),
      applyPhone: Boolean(ph && ph !== acc.phone),
      applyEmail: Boolean(em && em.toLowerCase() !== acc.email.toLowerCase()),
      applyCounty: Boolean(co && co.toLowerCase() !== acc.county.toLowerCase()),
      applyVertical: Boolean(vt && vt.toLowerCase() !== acc.vertical.toLowerCase()),
      applyDealValue: dealVal >= 500,
      applyAuditNote: Boolean(note),
      applyHoldCounty: holdCounty,
      applyCreateIssue: hasIssue,
    };
  };

  const handleEndCallAndProcess = async () => {
    if (!activeCallAccount) return;
    const acc = activeCallAccount;
    const stage = activeCallStage;
    const startedAt = activeCallStartedAt || new Date().toISOString();
    const durationSeconds = Math.max(activeCallSec, 10);
    const sprintId = activeCallSprintId;
    const fallbackNote = callDebriefNote.trim();
    const outcomeChoice = callOutcome;
    const holdChoice = markSlotPendingOnEnd;
    const attachedFile = uploadedAudioFile;

    stopSpeechRecognition();
    setProcessingError(null);
    setProcessingStatus('Finalizing recorded call audio...');

    const recordedBlob = await stopAudioRecordingAndGetBlob();
    setActiveCallAccount(null);

    const audioSource: Blob | null = attachedFile || (recordedBlob && recordedBlob.size > 600 ? recordedBlob : null);

    let finalTranscript = fallbackNote;
    let method: 'gemini-audio' | 'live-speech' | 'manual' = fallbackNote ? 'live-speech' : 'manual';
    let transcribeNotice: string | null = null;

    if (audioSource) {
      setProcessingStatus('Transcribing call audio with Gemini...');
      try {
        finalTranscript = await runServerTranscribe(audioSource);
        method = 'gemini-audio';
      } catch (err) {
        transcribeNotice =
          err instanceof Error
            ? err.message
            : 'Audio transcription unavailable; falling back to live notes.';
      }
    }

    if (!finalTranscript) {
      finalTranscript = `Completed ${STAGE_SCRIPTS[stage].label} call with ${acc.decisionMaker} at ${acc.company} (${acc.county} County ${acc.vertical}).`;
      method = 'manual';
    }

    setProcessingStatus('Routing intake fields & drafting approval follow-up...');
    let extracted: ExtractedCallIntake | null = null;
    try {
      extracted = await runServerExtractAndDraft(finalTranscript, acc, stage);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Structured extraction failed.';
      setProcessingError(transcribeNotice ? `${transcribeNotice} ${msg}` : msg);
    }

    if (transcribeNotice && !processingError) {
      setProcessingError(transcribeNotice);
    }

    const session = buildApprovalSessionFromExtraction(
      acc,
      stage,
      startedAt,
      durationSeconds,
      sprintId,
      finalTranscript,
      method,
      outcomeChoice,
      holdChoice,
      extracted
    );

    setProcessingStatus(null);
    setPendingApproval(session);
  };

  const handleUploadAudioForApproval = async (file: File) => {
    if (!pendingApproval) return;
    setRetranscribing(true);
    setProcessingError(null);
    try {
      const newTranscript = await runServerTranscribe(file);
      const extracted = await runServerExtractAndDraft(
        newTranscript,
        pendingApproval.account,
        pendingApproval.stage
      );
      setPendingApproval(
        buildApprovalSessionFromExtraction(
          pendingApproval.account,
          pendingApproval.stage,
          pendingApproval.startedAt,
          pendingApproval.durationSeconds,
          pendingApproval.sprintSessionId,
          newTranscript,
          'gemini-audio',
          pendingApproval.outcome,
          pendingApproval.holdCountySlotPending,
          extracted
        )
      );
      onNotify('Call audio transcribed and intake fields refreshed for approval.');
    } catch (err) {
      setProcessingError(err instanceof Error ? err.message : 'Could not transcribe uploaded audio.');
    } finally {
      setRetranscribing(false);
    }
  };

  const handleReExtractFromEditedTranscript = async () => {
    if (!pendingApproval || !pendingApproval.transcript.trim()) return;
    setRetranscribing(true);
    setProcessingError(null);
    try {
      const extracted = await runServerExtractAndDraft(
        pendingApproval.transcript,
        pendingApproval.account,
        pendingApproval.stage
      );
      setPendingApproval(
        buildApprovalSessionFromExtraction(
          pendingApproval.account,
          pendingApproval.stage,
          pendingApproval.startedAt,
          pendingApproval.durationSeconds,
          pendingApproval.sprintSessionId,
          pendingApproval.transcript,
          pendingApproval.transcriptionMethod,
          pendingApproval.outcome,
          pendingApproval.holdCountySlotPending,
          extracted
        )
      );
      onNotify('Intake fields and follow-up draft refreshed from transcript.');
    } catch (err) {
      setProcessingError(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setRetranscribing(false);
    }
  };

  const commitApprovedIntake = (openGmailComposerAfter: boolean) => {
    if (!pendingApproval) return;
    const p = pendingApproval;
    const acc = p.account;

    // 1. Build approved intake field updates
    const accountUpdates: ApprovedIntakeApplication['accountUpdates'] = {
      mood: p.mood,
      proficiency: p.proficiency,
      stage: p.outcome === 'meetingBooked' ? 'discovery' : p.stage,
    };
    if (p.applyDecisionMaker && p.decisionMaker.trim()) {
      accountUpdates.decisionMaker = p.decisionMaker.trim();
    }
    if (p.applyPhone && p.phone.trim()) {
      accountUpdates.phone = p.phone.trim();
    }
    if (p.applyEmail && p.email.trim()) {
      accountUpdates.email = p.email.trim();
    }
    if (p.applyCounty && p.county.trim()) {
      accountUpdates.county = p.county.trim();
    }
    if (p.applyVertical && p.vertical.trim()) {
      accountUpdates.vertical = p.vertical.trim();
    }
    if (p.applyDealValue && p.estimatedDealValue >= 500) {
      accountUpdates.estimatedDealValue = p.estimatedDealValue;
    }
    if (p.applyAuditNote && p.auditNoteToAppend.trim()) {
      const existingAudit = acc.auditFinding?.trim() || '';
      const dateTag = new Date().toLocaleDateString();
      accountUpdates.auditFinding = existingAudit
        ? `${existingAudit} | [${dateTag} Call] ${p.auditNoteToAppend.trim()}`
        : `[${dateTag} Call] ${p.auditNoteToAppend.trim()}`;
    }

    onApplyApprovedIntake({
      accountCrmId: acc.crmId,
      accountUpdates,
      applyDealValueToRoi: p.applyDealValue && p.estimatedDealValue >= 500 ? p.estimatedDealValue : undefined,
      holdCountySlotPending: p.applyHoldCounty
        ? {
            county: accountUpdates.county || acc.county,
            trade: accountUpdates.vertical || acc.vertical,
            company: acc.company,
          }
        : undefined,
      createClientIssue:
        p.applyCreateIssue && p.issueHeadline.trim()
          ? {
              category: p.issueCategory,
              headline: p.issueHeadline.trim(),
              transcript: p.transcript,
            }
          : undefined,
    });

    // 2. Log the approved call with 15-minute live SLA timer starting right now
    const finalSubject = stripEmDashes(p.followUpSubject.trim());
    const finalBody = stripEmDashes(p.followUpBody.trim());

    const newLogId = onLogCall(
      {
        accountCrmId: acc.crmId,
        company: acc.company,
        contact: accountUpdates.decisionMaker || acc.decisionMaker,
        county: accountUpdates.county || acc.county,
        trade: accountUpdates.vertical || acc.vertical,
        stage: p.stage,
        startedAt: p.startedAt,
        durationSeconds: p.durationSeconds,
        transcript: p.transcript,
        transcriptionMethod: p.transcriptionMethod,
        outcome: p.outcome,
        followUpDueAt: Date.now() + 15 * 60 * 1000,
        followUpShared: false,
        intakeApproved: true,
        extractedSummary: p.summary,
        followUpDraftSubject: finalSubject,
        followUpDraftBody: finalBody,
        gmailThreadId: acc.gmailThreadId,
        mood: p.mood,
        proficiency: p.proficiency,
        sprintSessionId: p.sprintSessionId,
      },
      false
    );

    const updatedEmail = accountUpdates.email || acc.email;
    const updatedAcc: AuditedAccount = { ...acc, ...accountUpdates };

    setPendingApproval(null);
    setSelectedCallLogId(newLogId);
    setSubView('logs');

    if (openGmailComposerAfter) {
      openFollowUpComposerWithData(
        newLogId,
        updatedAcc,
        updatedEmail,
        finalSubject,
        finalBody,
        p.mood,
        p.proficiency,
        p.scheduledInvite ?? null
      );
    }
  };

  const resolveExistingThreadIfConnected = async (acc: AuditedAccount | undefined, email: string) => {
    if (acc?.gmailThreadId) {
      setResolvedThread({
        threadId: acc.gmailThreadId,
        lastMessageId: acc.lastMessageId || '',
        subject: acc.threadSubject || shareSubject,
        source: 'account',
      });
      if (acc.threadSubject) {
        setShareSubject(acc.threadSubject);
      }
      return;
    }

    const token = getGmailAccessToken();
    const cleanEmail = email.trim();
    if (!token || !cleanEmail.includes('@')) {
      setResolvedThread(null);
      return;
    }

    setLookingUpThread(true);
    try {
      const found = await findExistingThreadForProspect(token, cleanEmail);
      if (found) {
        setResolvedThread({
          threadId: found.threadId,
          lastMessageId: found.lastMessageId,
          subject: found.subject,
          source: 'gmail-search',
        });
        if (found.subject) {
          setShareSubject(found.subject);
        }
      } else {
        setResolvedThread(null);
      }
    } catch {
      setResolvedThread(null);
    } finally {
      setLookingUpThread(false);
    }
  };

  const openFollowUpComposerWithData = (
    logId: string,
    acc: AuditedAccount | undefined,
    emailValue: string,
    subjectValue: string,
    bodyValue: string,
    moodValue: ClientMood,
    profValue: WorkProficiency,
    scheduledInvite?: ScheduledMeetingInvite | null
  ) => {
    const cleanEmail = emailValue && emailValue.includes('@') ? emailValue : '';
    setShareModalLogId(logId);
    setShareToEmail(cleanEmail);
    setShareSubject(acc?.threadSubject || stripEmDashes(subjectValue));
    setShareTextDraft(stripEmDashes(bodyValue));
    setShareScheduledInvite(scheduledInvite ?? null);
    setShareMood(moodValue);
    setShareProficiency(profValue);
    setSendEmailError(null);
    setConfirmSendOpen(false);
    setResolvedThread(
      acc?.gmailThreadId
        ? {
            threadId: acc.gmailThreadId,
            lastMessageId: acc.lastMessageId || '',
            subject: acc.threadSubject || subjectValue,
            source: 'account',
          }
        : null
    );
    void resolveExistingThreadIfConnected(acc, cleanEmail);
  };

  const openFollowUpComposer = (log: CallLog) => {
    const acc = accounts.find((a) => a.crmId === log.accountCrmId);
    const fallback = buildPersonalizedFollowUp({
      contactName: log.contact,
      companyName: log.company,
      countyName: log.county,
      tradeName: log.trade,
      stage: log.stage,
      auditFinding: acc?.auditFinding,
      mood: log.mood,
      proficiency: log.proficiency,
      estimatedCaptureMinutes: latestCaptureMinutes,
    });
    openFollowUpComposerWithData(
      log.id,
      acc,
      acc?.email || '',
      acc?.threadSubject || log.followUpDraftSubject || fallback.subject,
      log.followUpDraftBody || fallback.body,
      log.mood,
      log.proficiency
    );
  };

  const regenerateShareDraft = (log: CallLog, nextMood: ClientMood, nextProf: WorkProficiency) => {
    setShareMood(nextMood);
    setShareProficiency(nextProf);
    const acc = accounts.find((a) => a.crmId === log.accountCrmId);
    const generated = buildPersonalizedFollowUp({
      contactName: log.contact,
      companyName: log.company,
      countyName: log.county,
      tradeName: log.trade,
      stage: log.stage,
      auditFinding: acc?.auditFinding,
      mood: nextMood,
      proficiency: nextProf,
      estimatedCaptureMinutes: latestCaptureMinutes,
    });
    // Keep existing thread subject locked if present
    if (!resolvedThread && !acc?.threadSubject) {
      setShareSubject(stripEmDashes(generated.subject));
    }
    const nextBody = shareScheduledInvite
      ? upsertInviteIntoEmailBody(generated.body, shareScheduledInvite)
      : generated.body;
    setShareTextDraft(stripEmDashes(nextBody));
  };

  const handleConnectGmailFromComposer = async (): Promise<string | null> => {
    setSendEmailError(null);
    const token = await onConnectGmail();
    if (token && shareModalLog) {
      const acc = accounts.find((a) => a.crmId === shareModalLog.accountCrmId);
      await resolveExistingThreadIfConnected(acc, shareToEmail);
    }
    return token;
  };

  const handleConfirmedGmailSend = async () => {
    if (!shareModalLog) return;
    const accessToken = getGmailAccessToken();
    if (!accessToken) {
      setConfirmSendOpen(false);
      setSendEmailError('Connect Gmail first to send directly inside the same thread.');
      return;
    }

    setSendingEmail(true);
    setSendEmailError(null);
    try {
      const acc = accounts.find((a) => a.crmId === shareModalLog.accountCrmId);
      let threadId = resolvedThread?.threadId || acc?.gmailThreadId || '';
      let lastMessageId = resolvedThread?.lastMessageId || acc?.lastMessageId || '';
      let canonicalSubject = resolvedThread?.subject || acc?.threadSubject || shareSubject.trim();

      // Double-check Gmail for an existing thread if none stored yet
      if (!threadId && shareToEmail.includes('@')) {
        const discovered = await findExistingThreadForProspect(accessToken, shareToEmail);
        if (discovered) {
          threadId = discovered.threadId;
          lastMessageId = discovered.lastMessageId;
          if (discovered.subject) canonicalSubject = discovered.subject;
        }
      }

      const result = await sendThreadedFollowUpEmail({
        accessToken,
        toEmail: shareToEmail.trim(),
        subject: canonicalSubject || `${shareModalLog.company} Commercial Follow-Up`,
        body: stripEmDashes(shareTextDraft),
        threadId: threadId || undefined,
        lastMessageId: lastMessageId || undefined,
        calendarInvite: shareScheduledInvite ?? undefined,
        organizerEmail: connectedGmailEmail,
      });

      const sentAtIso = new Date().toISOString();

      onSaveAccountThread(shareModalLog.accountCrmId, {
        email: shareToEmail.trim(),
        gmailThreadId: result.threadId,
        lastMessageId: result.rfcMessageId,
        threadSubject: result.subject,
        sentAtIso,
      });

      onMarkFollowUpShared(shareModalLog.id, shareMood, shareProficiency, {
        gmailThreadId: result.threadId,
        gmailMessageId: result.gmailMessageId,
        subject: result.subject,
        body: stripEmDashes(shareTextDraft),
      });

      onNotify(
        shareScheduledInvite
          ? threadId
            ? `Sent follow-up + calendar invite inside existing Gmail thread for ${shareModalLog.company}.`
            : `Sent follow-up + calendar invite & locked Gmail thread for ${shareModalLog.company}.`
          : threadId
            ? `Sent follow-up inside existing Gmail thread for ${shareModalLog.company}.`
            : `Sent & locked new Gmail thread for ${shareModalLog.company}.`
      );
      setConfirmSendOpen(false);
      setShareScheduledInvite(null);
      setShareModalLogId(null);
    } catch (err) {
      setConfirmSendOpen(false);
      setSendEmailError(err instanceof Error ? err.message : 'Failed to send via Gmail.');
    } finally {
      setSendingEmail(false);
    }
  };

  const copyText = async (text: string, feedback: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(feedback);
    } catch {
      onNotify(feedback);
    }
  };

  useEffect(() => {
    setAccountNotesDraft(selectedAccount?.notes ?? '');
  }, [selectedAccount?.crmId, selectedAccount?.notes]);

  const triggerBackgroundNotesSync = (
    account: AuditedAccount,
    rawNotes: string,
    sourceLabel = 'call notes'
  ) => {
    const crmId = account.crmId;
    const trimmed = stripEmDashes(rawNotes).trim().slice(0, 6000);
    setSyncingNotesCrmIds((prev) => ({ ...prev, [crmId]: true }));
    setSyncedNotesCrmIds((prev) => ({ ...prev, [crmId]: false }));

    // Launch non-blocking background sync to Firestore account 'notes' field
    void onSyncAccountNotes(crmId, trimmed)
      .then(() => {
        setSyncedNotesCrmIds((prev) => ({ ...prev, [crmId]: true }));
        onNotify(`Synced ${sourceLabel} to ${account.company} database record.`);
        window.setTimeout(() => {
          setSyncedNotesCrmIds((prev) => ({ ...prev, [crmId]: false }));
        }, 2600);
      })
      .catch(() => {
        onNotify(`Could not sync notes for ${account.company}. Please retry.`);
      })
      .finally(() => {
        setSyncingNotesCrmIds((prev) => ({ ...prev, [crmId]: false }));
      });
  };

  const pullLatestCallNotesForSelected = () => {
    if (!selectedAccount) return;
    const matchingLogs = callLogs.filter((l) => l.accountCrmId === selectedAccount.crmId);
    const latestLog = matchingLogs[0];
    const segments: string[] = [];
    if (stageNoteDraft.trim()) {
      segments.push(stageNoteDraft.trim());
    }
    if (latestLog?.extractedSummary?.trim()) {
      segments.push(latestLog.extractedSummary.trim());
    } else if (latestLog?.transcript?.trim()) {
      segments.push(latestLog.transcript.trim());
    }
    const existingText = accountNotesDraft.trim();
    const pulled = segments.join('\n\n');
    if (!pulled) {
      onNotify('No recent call log or stage note found to pull for this account.');
      return;
    }
    const merged = existingText && !existingText.includes(pulled)
      ? `${existingText}\n\n${pulled}`
      : pulled;
    setAccountNotesDraft(merged.slice(0, 6000));
    onNotify('Pulled latest call notes into editor. Click Sync Notes to push to database.');
  };

  const getStagesForAccount = (acc: AuditedAccount) => {
    const p = TRACK_PROCESSES[acc.trackKey] ?? TRACK_PROCESSES.D;
    return [
      {
        idx: 0,
        title: 'Stage 1: Day 1 - First Touch',
        action: p.day1,
        placeholder: 'Log LinkedIn connect, email sent, or Chrome spot-check finding...',
      },
      {
        idx: 1,
        title: 'Stage 2: Day 3 - Value Drop',
        action: p.day3,
        placeholder: 'Paste preview URL, Loom walkthrough note, or commercial buyer list sent...',
      },
      {
        idx: 2,
        title: 'Stage 3: Day 5 - Local (317) Call',
        action: p.day5,
        placeholder: 'Log call outcome, decision-maker response, or debrief note...',
      },
      {
        idx: 3,
        title: 'Stage 4: Day 8-12 - Follow-Up & Close',
        action: p.day8,
        placeholder: 'Log follow-up sent, close status, or next calendar date...',
      },
      {
        idx: 4,
        title: 'Stage 5: Upsell Bridge (Proof Pilot / Retainer)',
        action: p.upsell,
        placeholder: 'Log transition into $1,250/mo 30-Day Proof Pilot or $2,200/mo Growth...',
      },
    ];
  };

  const shareModalLog = callLogs.find((l) => l.id === shareModalLogId) ?? null;
  const shareModalAccount = shareModalLog
    ? accounts.find((a) => a.crmId === shareModalLog.accountCrmId)
    : undefined;

  const selectedCallLog =
    callLogs.find((l) => l.id === selectedCallLogId) ?? callLogs[0] ?? null;
  const selectedCallLogAccount = selectedCallLog
    ? accounts.find((a) => a.crmId === selectedCallLog.accountCrmId)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Sub-View Switcher & One-Click Partner CRM Export */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-full">
        <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-lg dark:rounded-xs max-w-full overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSubView('queue')}
              className={`px-3.5 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subView === 'queue'
                  ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black shadow-xs'
                  : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Call Queue ({outreachStats.activeTotal})
            </button>
            <button
              type="button"
              onClick={() => setSubView('logs')}
              className={`px-3.5 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subView === 'logs'
                  ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black shadow-xs'
                  : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Call Logs &amp; 15m Threads ({callLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('analytics')}
              className={`px-3.5 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subView === 'analytics'
                  ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black shadow-xs'
                  : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Sprint Analytics (30d)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCrmExportOpen(true)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-white dark:bg-[#0E0E0E] text-xs font-semibold text-[#B91C1C] dark:text-white hover:bg-red-50/70 dark:hover:bg-zinc-900 dark:hover:border-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CRM CSV Export</span>
          </button>
      </div>

      {/* Twice-Daily 30-Minute Call Sprint Timeline */}
      <CallSprintBanner
        sprints={sprints}
        activeSprintId={activeSprintId}
        onSelectSprint={onSelectSprint}
        onStartSprint={onStartSprint}
        onPauseSprint={onPauseSprint}
        onResetSprint={onResetSprint}
        onCompleteSprint={onCompleteSprint}
        onUpdateWindow={onUpdateSprintWindow}
      />

      {/* Quiet Pipeline Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Accounts Worked
          </div>
          <div className="text-xl font-bold font-mono-tabular text-neutral-900 dark:text-white mt-0.5">
            {outreachStats.started}{' '}
            <span className="text-xs font-normal text-neutral-500 dark:text-zinc-500">/ {outreachStats.activeTotal}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Stages Completed
          </div>
          <div className="text-xl font-bold font-mono-tabular text-neutral-900 dark:text-white mt-0.5">
            {outreachStats.stagesDone}{' '}
            <span className="text-xs font-normal text-neutral-500 dark:text-zinc-500">
              / {outreachStats.activeTotal * 5}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Pre-Build Closed
          </div>
          <div className="text-xl font-bold font-mono-tabular text-emerald-700 dark:text-white mt-0.5">
            ${outreachStats.preBuildPipeline.toLocaleString()}{' '}
            <span className="text-xs font-normal text-neutral-500 dark:text-zinc-500">of $22,150</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            15-Min Follow-Ups Due
          </div>
          <div className="text-xl font-bold font-mono-tabular text-[#B91C1C] dark:text-white mt-0.5">
            {outreachStats.pendingFollowUps}
          </div>
        </div>
      </div>

      {subView === 'queue' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Search, Filters & 88-Account Queue */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden flex flex-col">
            <div className="p-3.5 space-y-2.5 border-b border-red-100 dark:border-zinc-800">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, county, trade, decision maker..."
                  className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] pl-9 pr-8 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Track Filter Buttons */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    ['ALL', `All (${accounts.length})`],
                    ['A', `Track A (${accounts.filter((a) => a.trackKey === 'A').length})`],
                    ['B', `Track B (${accounts.filter((a) => a.trackKey === 'B').length})`],
                    ['C', `Track C (${accounts.filter((a) => a.trackKey === 'C').length})`],
                    ['D', `Track D (${accounts.filter((a) => a.trackKey === 'D').length})`],
                    ['X', `Flagged AZ (${accounts.filter((a) => a.trackKey === 'X').length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTrackFilter(key)}
                    className={`px-2.5 py-1.5 rounded-md dark:rounded-xs text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      trackFilter === key
                        ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                        : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Tier Filter Buttons */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {['ALL', 'Tier 0 - Mid-Market', 'Tier 1', 'Tier 2', 'Tier 3'].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      tierFilter === tier
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-black dark:font-semibold'
                        : 'text-neutral-600 dark:text-zinc-400 hover:bg-neutral-100 dark:hover:bg-[#141414] dark:hover:text-white'
                    }`}
                  >
                    {tier === 'ALL' ? 'All Tiers' : tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3.5 py-2 border-b border-neutral-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
              <span>
                Showing {filteredAccounts.length} of {accounts.length} accounts
              </span>
              <span>Select an account to dial</span>
            </div>

            {/* Scrollable Account Rows */}
            <div className="divide-y divide-neutral-100 dark:divide-zinc-800/80 max-h-[560px] lg:max-h-[640px] overflow-y-auto">
              {filteredAccounts.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-500 dark:text-zinc-400">
                  No accounts match this filter.
                </div>
              ) : (
                filteredAccounts.map((acc) => {
                  const prog = progressByCrmId[acc.crmId]?.completedStages ?? [];
                  const isSelected = selectedAccount?.crmId === acc.crmId;
                  return (
                    <button
                      key={acc.crmId}
                      type="button"
                      onClick={() => {
                        setSelectedCrmId(acc.crmId);
                        setStageNoteDraft('');
                        setShowMessageHelper(false);
                      }}
                      className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-red-50/80 dark:bg-[#171717] border-l-2 border-[#B91C1C] dark:border-white'
                          : 'hover:bg-neutral-50 dark:hover:bg-[#141414]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                            <span className="font-mono-tabular text-neutral-400 dark:text-zinc-500 mr-1.5">
                              #{acc.priority}
                            </span>
                            {acc.company}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-zinc-400 truncate mt-0.5">
                            {acc.vertical} · {acc.county} Co.
                            {acc.gmailThreadId && (
                              <span className="ml-1.5 text-[#B91C1C] dark:text-white font-semibold">
                                · Thread Locked
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold dark:font-mono-tabular shrink-0 whitespace-nowrap ${trackToneClass(
                            acc.trackKey
                          )}`}
                        >
                          {trackShortLabel(acc.trackKey)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1" aria-label="Stage progress">
                          {[0, 1, 2, 3, 4].map((step) => (
                            <span
                              key={step}
                              className={`h-1.5 w-4 rounded-full dark:rounded-none ${
                                acc.trackKey === 'X'
                                  ? 'bg-rose-200 dark:bg-zinc-800'
                                  : prog.includes(step)
                                    ? 'bg-emerald-600 dark:bg-white'
                                    : step === prog.length
                                      ? 'bg-[#B91C1C] dark:bg-zinc-400'
                                      : 'bg-neutral-200 dark:bg-zinc-800'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
                          {acc.trackKey === 'X' ? 'Skip AZ' : `${prog.length}/5 stages`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Selected Account Header, Direct Call CTA & 5-Stage Playbook */}
          {selectedAccount && (
            <div className="lg:col-span-7 space-y-4">
              {/* Account Profile Card */}
              <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
                      <span className="font-mono-tabular font-semibold text-neutral-700 dark:text-zinc-200">
                        Priority #{selectedAccount.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="dark:font-mono-tabular">CRM #{selectedAccount.crmId}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${trackToneClass(selectedAccount.trackKey)}`}>
                        {selectedAccount.track}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedAccount.tier}</span>
                    </div>

                    <h2 className="font-editorial text-xl font-black text-neutral-900 dark:text-white">
                      {selectedAccount.company}
                    </h2>
                    <p className="text-sm text-neutral-600 dark:text-zinc-400">
                      {selectedAccount.vertical} · {selectedAccount.location} ({selectedAccount.county}{' '}
                      County)
                    </p>
                  </div>

                  {/* Primary Action: One-Click Start Call & Auto-Transcribe */}
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedAccount.trackKey !== 'X' ? (
                      <button
                        type="button"
                        onClick={() => startLiveCall(selectedAccount)}
                        className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors shadow-xs"
                      >
                        <PhoneCall className="w-4 h-4" />
                        Start Call &amp; Transcribe
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-zinc-400">
                        <Ban className="w-4 h-4" /> Out of Territory
                      </span>
                    )}
                  </div>
                </div>

                {/* Canonical Gmail Thread Status Strip */}
                {(selectedAccount.gmailThreadId || selectedAccount.threadSubject) && (
                  <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/70 dark:bg-[#141414] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="w-4 h-4 text-[#B91C1C] dark:text-white shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-neutral-900 dark:text-white">
                          Same-Thread Lock Active:
                        </span>{' '}
                        <span className="text-neutral-700 dark:text-zinc-300 truncate">
                          {selectedAccount.threadSubject || 'Tracked Thread'}
                        </span>
                      </div>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-zinc-300 shrink-0">
                      {selectedAccount.emailCount || 1} email{(selectedAccount.emailCount || 1) === 1 ? '' : 's'}
                      {selectedAccount.lastEmailSentAt &&
                        ` · Last sent ${formatRelativeElapsed(selectedAccount.lastEmailSentAt, nowMs)}`}
                    </div>
                  </div>
                )}

                {/* Contact & Verified Audit Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200 dark:border-zinc-800 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
                      Decision Maker &amp; Direct Line
                    </div>
                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {selectedAccount.decisionMaker}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-neutral-600 dark:text-zinc-300">
                      <a
                        href={`tel:${selectedAccount.phone.replace(/[^\d+]/g, '')}`}
                        onClick={(e) => {
                          if (selectedAccount.trackKey === 'X') {
                            e.preventDefault();
                            onNotify('Blocked Arizona dial.');
                          }
                        }}
                        className="hover:underline text-[#B91C1C] dark:text-white font-semibold"
                      >
                        {selectedAccount.phone}
                      </a>
                      <span aria-hidden="true">·</span>
                      <span className="break-all">{selectedAccount.email}</span>
                    </div>
                    {selectedAccount.estimatedDealValue && selectedAccount.estimatedDealValue > 0 && (
                      <div className="text-[11px] font-mono-tabular text-emerald-700 dark:text-zinc-200 pt-0.5">
                        Avg Commercial Job: ${selectedAccount.estimatedDealValue.toLocaleString()}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
                      Site Audit ({selectedAccount.siteStatus})
                    </div>
                    <div>
                      {selectedAccount.website.startsWith('http') ? (
                        <a
                          href={selectedAccount.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-white font-medium hover:underline break-all"
                        >
                          <span>{selectedAccount.website}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="font-semibold text-amber-700 dark:text-zinc-300">
                          {selectedAccount.website || 'None (Verified)'}
                        </span>
                      )}
                    </div>
                    <p className="text-neutral-600 dark:text-zinc-400 leading-relaxed">
                      {selectedAccount.auditFinding}
                    </p>
                  </div>
                </div>

                {/* Progress Bar & Stage Reset */}
                {selectedAccount.trackKey !== 'X' && (
                  <div className="pt-3 border-t border-neutral-100 dark:border-zinc-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-600 dark:text-zinc-400">
                        Outreach Playbook Progress
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-semibold text-neutral-900 dark:text-white">
                          {selectedProgress.completedStages.length} of 5 stages unlocked
                        </span>
                        {selectedProgress.completedStages.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onResetAccount(selectedAccount.crmId)}
                            className="text-neutral-500 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full dark:rounded-none bg-neutral-100 dark:bg-zinc-900 dark:border dark:border-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-[#B91C1C] dark:bg-white transition-all duration-300"
                        style={{
                          width: `${(selectedProgress.completedStages.length / 5) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Connected Account Call Notes with Manual Real-Time Background Sync */}
              <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-900 dark:text-white dark:font-mono-tabular dark:uppercase dark:tracking-wider">
                      Account Call Notes
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-zinc-400 font-mono-tabular mt-0.5">
                      {selectedAccount.notesSyncedAt
                        ? `Last synced ${formatRelativeElapsed(selectedAccount.notesSyncedAt, nowMs)}`
                        : 'Not yet synced to database record'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={pullLatestCallNotesForSelected}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#141414] text-[11px] font-semibold text-neutral-700 dark:text-zinc-300 hover:bg-neutral-100 dark:hover:bg-zinc-900 dark:hover:border-white cursor-pointer transition-colors"
                    >
                      Pull Latest Call
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(syncingNotesCrmIds[selectedAccount.crmId])}
                      onClick={() =>
                        triggerBackgroundNotesSync(
                          selectedAccount,
                          accountNotesDraft || stageNoteDraft,
                          'call notes'
                        )
                      }
                      className="min-h-[34px] px-3.5 py-1 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer transition-colors"
                    >
                      {syncingNotesCrmIds[selectedAccount.crmId] ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : syncedNotesCrmIds[selectedAccount.crmId] ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {syncingNotesCrmIds[selectedAccount.crmId]
                          ? 'Syncing...'
                          : syncedNotesCrmIds[selectedAccount.crmId]
                            ? 'Notes Synced'
                            : 'Sync Notes'}
                      </span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  maxLength={6000}
                  value={accountNotesDraft}
                  onChange={(e) => setAccountNotesDraft(e.target.value)}
                  placeholder="Enter or paste current call notes for this account, then click Sync Notes to update the connected database record and Portfolio in real time..."
                  className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50/70 dark:bg-[#070707] px-3 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                />
                <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-zinc-500 font-mono-tabular">
                  <span>Pushes directly to connected account notes &amp; Portfolio</span>
                  <span>{accountNotesDraft.length} / 6000</span>
                </div>
              </div>

              {/* Automated Context-Aware Calling Script Helper (Stage × Industry × Brand Voice) */}
              {selectedAccount.trackKey !== 'X' && (
                <CallingScriptHelper
                  account={selectedAccount}
                  stage={selectedAccount.stage}
                  latestCaptureMinutes={latestCaptureMinutes}
                  mode="desk"
                  onSelectStage={(nextStage) =>
                    onUpdateAccountProfile(selectedAccount.crmId, { stage: nextStage })
                  }
                  onStartCallWithStage={(selectedStage) =>
                    startLiveCall(selectedAccount, selectedStage)
                  }
                  onCopyFeedback={onNotify}
                />
              )}

              {/* 5-Stage Progressive Playbook Steps */}
              {selectedAccount.trackKey === 'X' ? (
                <div className="bg-white dark:bg-[#0E0E0E] border border-red-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-6 text-center space-y-2">
                  <Ban className="w-7 h-7 text-red-600 dark:text-zinc-400 mx-auto" />
                  <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    Out of Territory (Avondale, AZ)
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-zinc-400 max-w-md mx-auto">
                    Keep this account flagged so callers stay focused strictly on the 7 Central
                    Indiana counties.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {getStagesForAccount(selectedAccount).map((st) => {
                    const isDone = selectedProgress.completedStages.includes(st.idx);
                    const isUnlocked =
                      st.idx === 0 || selectedProgress.completedStages.includes(st.idx - 1);
                    const procInfo = TRACK_PROCESSES[selectedAccount.trackKey] ?? TRACK_PROCESSES.D;

                    if (!isUnlocked && !isDone) {
                      return (
                        <div
                          key={st.idx}
                          className="border border-dashed border-neutral-300 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3.5 flex items-center justify-between gap-3 opacity-75"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Lock className="w-4 h-4 text-neutral-400 dark:text-zinc-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-neutral-500 dark:text-zinc-400 truncate">
                                {st.title}
                              </div>
                              <div className="text-xs text-neutral-400 dark:text-zinc-500">
                                Complete Stage {st.idx} to unlock this step.
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-neutral-400 dark:text-zinc-500 dark:font-mono-tabular shrink-0">
                            Locked
                          </span>
                        </div>
                      );
                    }

                    if (isDone) {
                      return (
                        <div
                          key={st.idx}
                          className="bg-white dark:bg-[#0E0E0E] border border-emerald-200 dark:border-zinc-700 rounded-xl dark:rounded-xs p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-white shrink-0" />
                              <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                                {st.title}
                              </span>
                              {selectedProgress.timestamps[st.idx] && (
                                <span className="text-xs font-mono-tabular text-neutral-500 dark:text-zinc-400">
                                  · {selectedProgress.timestamps[st.idx]}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onReopenStage(selectedAccount.crmId, st.idx)}
                              className="text-xs font-medium text-neutral-500 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white underline cursor-pointer"
                            >
                              Reopen
                            </button>
                          </div>
                          <p className="text-xs text-neutral-600 dark:text-zinc-300 leading-relaxed pl-6">
                            {selectedProgress.notes[st.idx] || 'Completed playbook step.'}
                          </p>
                        </div>
                      );
                    }

                    const draftMsg = buildPersonalizedFollowUp({
                      contactName: selectedAccount.decisionMaker,
                      companyName: selectedAccount.company,
                      countyName: selectedAccount.county,
                      tradeName: selectedAccount.vertical,
                      stage: selectedAccount.stage,
                      auditFinding: selectedAccount.auditFinding,
                      mood: selectedAccount.mood,
                      proficiency: selectedAccount.proficiency,
                      estimatedCaptureMinutes: latestCaptureMinutes,
                    });

                    return (
                      <div
                        key={st.idx}
                        className="bg-white dark:bg-[#0E0E0E] border border-[#B91C1C]/40 dark:border-white rounded-xl dark:rounded-xs p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#B91C1C] dark:text-zinc-300 dark:font-mono-tabular dark:uppercase">
                              Active Step · {procInfo.offer}
                            </div>
                            <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white mt-0.5">
                              {st.title}
                            </h3>
                          </div>
                          {st.idx === 2 && (
                            <button
                              type="button"
                              onClick={() => startLiveCall(selectedAccount)}
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              Dial Now
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-neutral-700 dark:text-zinc-300 leading-relaxed">
                          {st.action}
                        </p>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="activeStageNoteInput"
                            className="block text-xs font-semibold text-neutral-700 dark:text-zinc-300"
                          >
                            Log Completed Work
                          </label>
                          <textarea
                            id="activeStageNoteInput"
                            rows={3}
                            value={stageNoteDraft}
                            onChange={(e) => setStageNoteDraft(e.target.value)}
                            placeholder={st.placeholder}
                            className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-sm text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                          />
                        </div>

                        {/* Expandable Message Helper (Mood x Proficiency) */}
                        <div className="border-t border-neutral-200 dark:border-zinc-800 pt-3">
                          <button
                            type="button"
                            onClick={() => setShowMessageHelper((v) => !v)}
                            className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform ${
                                showMessageHelper ? 'rotate-90' : ''
                              }`}
                            />
                            Tailored Outreach Draft (Client Mood &amp; Proficiency)
                          </button>

                          {showMessageHelper && (
                            <div className="mt-3 space-y-3">
                              <div className="flex flex-wrap gap-1.5">
                                {MOOD_OPTIONS.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() =>
                                      onUpdateAccountProfile(selectedAccount.crmId, { mood: m.id })
                                    }
                                    className={`px-2.5 py-1 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                                      selectedAccount.mood === m.id
                                        ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black dark:font-semibold'
                                        : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                ))}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {PROFICIENCY_OPTIONS.map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                      onUpdateAccountProfile(selectedAccount.crmId, {
                                        proficiency: p.id,
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                                      selectedAccount.proficiency === p.id
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-black dark:font-semibold'
                                        : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                  >
                                    {p.label}
                                  </button>
                                ))}
                              </div>
                              <div className="rounded-lg dark:rounded-xs bg-neutral-50 dark:bg-[#070707] border border-neutral-200 dark:border-zinc-800 p-3 text-xs text-neutral-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed">
                                <div className="font-semibold text-neutral-900 dark:text-white mb-1.5">
                                  Subject: {selectedAccount.threadSubject || draftMsg.subject}
                                </div>
                                {draftMsg.body}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    `Subject: ${selectedAccount.threadSubject || draftMsg.subject}\n\n${draftMsg.body}`,
                                    'Tailored outreach draft copied.'
                                  )
                                }
                                className="min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" /> Copy Draft
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              onCompleteStage(selectedAccount.crmId, st.idx, stageNoteDraft.trim());
                              setStageNoteDraft('');
                            }}
                            className="min-h-[44px] px-5 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <Unlock className="w-4 h-4" />
                            {st.idx < 4
                              ? `Save & Unlock Stage ${st.idx + 2}`
                              : 'Complete Final Stage'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : subView === 'analytics' ? (
        /* Sub-View 3: 30-Day Daily Sprint Performance Visual Dashboard (Recharts) */
        <SprintPerformanceDashboard
          callLogs={callLogs}
          sprints={sprints}
          darkMode={darkMode}
          onJumpToQueue={() => setSubView('queue')}
        />
      ) : (
        /* Sub-View 2: Transcribed Call Logs & Same-Thread 15-Minute Follow-Up Queue */
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-[#B91C1C] dark:text-white shrink-0" />
              <div>
                <div className="text-sm font-bold text-neutral-900 dark:text-white">
                  Same-Thread Gmail Follow-Up Engine
                </div>
                <div className="text-xs text-neutral-600 dark:text-zinc-400">
                  {connectedGmailEmail
                    ? `Connected to ${connectedGmailEmail}. Replies stay locked inside the same prospect Gmail thread.`
                    : 'Connect your Gmail account to automatically reply inside each prospect’s existing email thread.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={isConnectingGmail}
              onClick={() => void onConnectGmail()}
              className={`min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                connectedGmailEmail
                  ? 'border border-emerald-300 dark:border-zinc-600 text-emerald-700 dark:text-white hover:bg-emerald-50 dark:hover:bg-zinc-900 dark:hover:border-white'
                  : 'bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              {isConnectingGmail
                ? 'Connecting Gmail...'
                : connectedGmailEmail
                  ? 'Reconnect Gmail'
                  : 'Connect Gmail'}
            </button>
          </div>

          {callLogs.length === 0 ? (
            <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-red-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    Call Transcripts &amp; Live 15-Minute Follow-Up SLA
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-zinc-400 mt-0.5">
                    Timers tick live every second so no post-call recap slips past 15 minutes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubView('queue')}
                  className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline self-start sm:self-auto cursor-pointer"
                >
                  Back to 88-Account Queue
                </button>
              </div>
              <div className="p-10 text-center space-y-2">
                <PhoneCall className="w-7 h-7 text-neutral-400 dark:text-zinc-600 mx-auto" />
                <div className="text-sm font-semibold text-neutral-800 dark:text-zinc-200">
                  No calls recorded yet
                </div>
                <p className="text-xs text-neutral-500 dark:text-zinc-400">
                  Start any call from your 88-account queue to auto-record, transcribe, generate AI takeaways, and queue a same-thread follow-up.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Call Logs & Live 15-Minute SLA Queue */}
              <div className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
                <div className="px-4 py-3.5 border-b border-red-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-editorial text-sm sm:text-base font-bold text-neutral-900 dark:text-white">
                      Call Logs ({callLogs.length})
                    </h2>
                    <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                      Select a call to inspect transcript &amp; generate AI summary
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubView('queue')}
                    className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline shrink-0 cursor-pointer"
                  >
                    Queue
                  </button>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-zinc-800 max-h-[680px] overflow-y-auto">
                  {callLogs.map((log) => {
                    const acc = accounts.find((a) => a.crmId === log.accountCrmId);
                    const remainingSec = Math.ceil((log.followUpDueAt - nowMs) / 1000);
                    const isOverdue = !log.followUpShared && remainingSec <= 0;
                    const threadId = log.gmailThreadId || acc?.gmailThreadId;
                    const isSelected = selectedCallLog?.id === log.id;
                    const hasCategorizedSummary = Boolean(
                      log.extractedSummary &&
                        log.extractedSummary.includes('Project Interest') &&
                        log.extractedSummary.includes('Budget Status')
                    );

                    return (
                      <div
                        key={log.id}
                        className={`p-4 space-y-2.5 transition-colors ${
                          isSelected
                            ? 'bg-red-50/80 dark:bg-[#171717]'
                            : 'hover:bg-neutral-50 dark:hover:bg-[#141414]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCallLogId(log.id)}
                          className="w-full text-left space-y-1.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-editorial font-bold text-sm text-neutral-900 dark:text-white truncate">
                                {log.company}
                              </div>
                              <div className="text-[11px] text-neutral-500 dark:text-zinc-400 truncate">
                                {log.contact} · {log.county} Co. ·{' '}
                                <span className="font-mono-tabular">
                                  {formatDuration(log.durationSeconds)}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-[#B91C1C] dark:text-white dark:font-mono-tabular shrink-0 whitespace-nowrap">
                              {STAGE_SCRIPTS[log.stage]?.label ?? log.stage}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-500 dark:text-zinc-400">
                            <span>Outcome: {log.outcome}</span>
                            {hasCategorizedSummary ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 dark:text-white font-semibold inline-flex items-center gap-1">
                                  <Sparkles className="w-3 h-3" />
                                  AI Categorized
                                </span>
                              </>
                            ) : (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#B91C1C] dark:text-zinc-300 font-medium">
                                  Ready for AI Summary
                                </span>
                              </>
                            )}
                            {threadId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 text-neutral-700 dark:text-zinc-300">
                                  <Link2 className="w-3 h-3" />
                                  Thread Locked
                                </span>
                              </>
                            )}
                          </div>

                          {log.extractedSummary && (
                            <p className="text-xs text-neutral-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                              {log.extractedSummary}
                            </p>
                          )}
                        </button>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-zinc-800/80">
                          {log.followUpShared ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-white">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Sent{' '}
                              {log.followUpSentAt
                                ? formatRelativeElapsed(log.followUpSentAt, nowMs)
                                : ''}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-mono-tabular font-bold ${
                                isOverdue
                                  ? 'text-[#B91C1C] dark:text-white'
                                  : 'text-amber-700 dark:text-zinc-300'
                              }`}
                            >
                              <Bell
                                className={`w-3.5 h-3.5 ${isOverdue ? 'animate-pulse' : ''}`}
                              />
                              {isOverdue
                                ? `Overdue ${formatDuration(Math.abs(remainingSec))}`
                                : `Send in ${formatDuration(remainingSec)}`}
                            </span>
                          )}

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCallLogId(log.id)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                                  : 'border border-neutral-300 dark:border-zinc-700 text-neutral-700 dark:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-900'
                              }`}
                            >
                              {isSelected ? 'Viewing' : 'Details'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openFollowUpComposer(log)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                                log.followUpShared
                                  ? 'border border-neutral-300 dark:border-zinc-700 text-neutral-700 dark:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-900'
                                  : 'bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black'
                              }`}
                            >
                              <Send className="w-3 h-3" />
                              {log.followUpShared ? 'Reply' : 'Send'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Call Log Detail View & AI Summary Generator */}
              <div className="lg:col-span-7">
                {selectedCallLog && (
                  <CallLogDetailPanel
                    log={selectedCallLog}
                    account={selectedCallLogAccount}
                    onUpdateSummary={onUpdateCallLogSummary}
                    onOpenFollowUpComposer={openFollowUpComposer}
                    onNotify={onNotify}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIVE CALL FULL-SCREEN MODAL (Auto-Recording Audio + Live Script + Timing) */}
      {activeCallAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live call with ${activeCallAccount.company}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#0B0B0B] border border-red-200 dark:border-zinc-700 sm:rounded-2xl dark:sm:rounded-xs w-full max-w-5xl min-h-screen sm:min-h-0 sm:max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Live Call Top Bar */}
            <div className="px-4 sm:px-6 py-4 bg-[#991B1B] dark:bg-[#090909] dark:border-b-2 dark:border-white text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-red-100 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    Live Call Active
                  </span>
                  <span>·</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {formatDuration(activeCallSec)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-semibold dark:text-zinc-200">
                    <Mic className="w-3.5 h-3.5" />
                    {audioRecordState === 'recording'
                      ? `Recording Audio (${Math.max(1, Math.round(recordedBytes / 1024))} KB)`
                      : audioRecordState === 'denied'
                        ? 'Mic Blocked (Type or Upload Audio)'
                        : 'Audio Capture Ready'}
                  </span>
                </div>
                <h2 className="font-editorial text-lg sm:text-xl font-black mt-0.5 truncate text-white">
                  {activeCallAccount.company}{' '}
                  <span className="font-sans font-normal text-red-100 dark:text-zinc-400 text-sm">
                    · {activeCallAccount.decisionMaker}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${activeCallAccount.phone.replace(/[^\d+]/g, '')}`}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg dark:rounded-xs bg-white/15 hover:bg-white/25 dark:bg-[#171717] dark:border dark:border-zinc-700 dark:hover:border-white text-white text-xs font-mono-tabular font-semibold inline-flex items-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {activeCallAccount.phone}
                </a>
                <button
                  type="button"
                  onClick={() => void cancelLiveCall()}
                  aria-label="Close without logging"
                  className="w-10 h-10 rounded-lg dark:rounded-xs bg-white/15 hover:bg-white/25 dark:bg-[#171717] dark:border dark:border-zinc-700 dark:hover:border-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Stage Script Selector Strip */}
            <div className="px-4 sm:px-6 py-2.5 bg-neutral-50 dark:bg-[#0E0E0E] border-b border-neutral-200 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {(Object.keys(STAGE_SCRIPTS) as SalesStage[]).map((stKey) => (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => {
                    setActiveCallStage(stKey);
                    setCheckedPoints({});
                  }}
                  className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCallStage === stKey
                      ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                      : 'text-neutral-600 dark:text-zinc-400 hover:bg-neutral-200/70 dark:hover:bg-[#171717] dark:hover:text-white'
                  }`}
                >
                  {STAGE_SCRIPTS[stKey].label}
                </button>
              ))}
            </div>

            {/* Live Call Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Automated Context-Aware Calling Script Helper (Live Mode) */}
              <div className="lg:col-span-7">
                <CallingScriptHelper
                  account={activeCallAccount}
                  stage={activeCallStage}
                  latestCaptureMinutes={latestCaptureMinutes}
                  mode="live"
                  checkedPoints={checkedPoints}
                  onTogglePoint={(pointId) =>
                    setCheckedPoints((prev) => ({
                      ...prev,
                      [pointId]: !prev[pointId],
                    }))
                  }
                  onSelectStage={(nextStage) => {
                    setActiveCallStage(nextStage);
                    setCheckedPoints({});
                  }}
                  onCopyFeedback={onNotify}
                />
              </div>

              {/* Right: Live Call Recording, Transcript Captions & Outcome */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/50 dark:bg-[#0E0E0E] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          audioRecordState === 'recording'
                            ? 'bg-[#B91C1C] dark:bg-white animate-pulse'
                            : 'bg-amber-500 dark:bg-zinc-500'
                        }`}
                      />
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">
                        {audioRecordState === 'recording'
                          ? 'Call Audio Recording Active'
                          : 'Audio Recorder Paused / Unavailable'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={
                          Boolean(syncingNotesCrmIds[activeCallAccount.crmId]) ||
                          !callDebriefNote.trim()
                        }
                        onClick={() => {
                          setAccountNotesDraft(callDebriefNote);
                          triggerBackgroundNotesSync(
                            activeCallAccount,
                            callDebriefNote,
                            'live call notes'
                          );
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-md dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-white dark:bg-[#171717] text-[11px] font-semibold text-[#B91C1C] dark:text-white hover:bg-red-50 dark:hover:bg-zinc-900 dark:hover:border-white disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {syncingNotesCrmIds[activeCallAccount.crmId] ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : syncedNotesCrmIds[activeCallAccount.crmId] ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <RefreshCw className="w-3 h-3" />
                        )}
                        <span>
                          {syncingNotesCrmIds[activeCallAccount.crmId]
                            ? 'Syncing...'
                            : syncedNotesCrmIds[activeCallAccount.crmId]
                              ? 'Synced'
                              : 'Sync Notes'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          isDictating ? stopSpeechRecognition() : startSpeechRecognition(false)
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          isDictating
                            ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                            : 'bg-white dark:bg-[#171717] border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-neutral-700 dark:text-zinc-200'
                        }`}
                      >
                        {isDictating ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                        {isDictating ? 'Stop Live Captions' : 'Live Captions'}
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-relaxed">
                    When you end this call, your recorded audio is transcribed on the server and spoken details (contact name, email, phone, county, trade, job value, issues) are automatically routed into an Approval Screen before updating records or sending email.
                  </p>

                  <textarea
                    rows={6}
                    value={callDebriefNote}
                    onChange={(e) => setCallDebriefNote(e.target.value)}
                    placeholder="Live speech captions appear here automatically, or type notes while talking (e.g., spoke with Sarah Miller, sarah@company.com, avg job $32,000, interested in Hamilton County hold)..."
                    className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-3 py-2 text-xs sm:text-sm text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                  />

                  {/* Optional Audio Upload for Phone Call Recordings */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="text-[11px] font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadedAudioFile
                          ? `Attached: ${uploadedAudioFile.name}`
                          : 'Attach Phone Call Audio (.m4a / .mp3 / .wav)'}
                      </span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setUploadedAudioFile(file);
                          if (file) onNotify(`Attached ${file.name} for transcription.`);
                        }}
                      />
                    </label>
                    {uploadedAudioFile && (
                      <button
                        type="button"
                        onClick={() => setUploadedAudioFile(null)}
                        className="text-[11px] text-neutral-500 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Call Outcome */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular dark:uppercase dark:text-[11px]">
                    Call Outcome
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['connected', 'Connected'],
                        ['meetingBooked', 'Meeting Booked'],
                        ['callback', 'Callback Needed'],
                        ['voicemail', 'Left Voicemail'],
                        ['notInterested', 'Not a Fit'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCallOutcome(key)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs text-xs font-semibold text-left cursor-pointer border transition-colors ${
                          callOutcome === key
                            ? 'bg-[#B91C1C] border-[#B91C1C] text-white dark:bg-white dark:border-white dark:text-black'
                            : 'bg-neutral-50 dark:bg-[#0E0E0E] border-neutral-200 dark:border-zinc-800 text-neutral-700 dark:text-zinc-300 dark:hover:border-zinc-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Territory Hold Checkbox */}
                <label className="flex items-start gap-2.5 p-3 rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 dark:bg-[#0E0E0E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markSlotPendingOnEnd}
                    onChange={(e) => setMarkSlotPendingOnEnd(e.target.checked)}
                    className="mt-0.5 accent-[#B91C1C] dark:accent-white"
                  />
                  <span className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                    Mark an open <strong>{activeCallAccount.county} County</strong> exclusive slot
                    as <strong>Pending</strong> in Territory Map (reviewed in Approval Drawer).
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => void handleEndCallAndProcess()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call, Transcribe &amp; Route Intake
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POST-CALL PROCESSING OVERLAY */}
      {processingStatus && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#0E0E0E] border border-red-200 dark:border-zinc-700 rounded-2xl dark:rounded-xs max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <Loader2 className="w-8 h-8 text-[#B91C1C] dark:text-white animate-spin mx-auto" />
            <div className="space-y-1">
              <h3 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
                {processingStatus}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-zinc-400">
                Verifying transcript, routing spoken intake details into CRM/ROI/Territory fields, and preparing your follow-up email for approval.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* INTAKE ROUTING & FOLLOW-UP APPROVAL DRAWER / MODAL */}
      {pendingApproval && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Approve Call Intake and Follow-Up"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#0B0B0B] border border-red-200 dark:border-zinc-700 sm:rounded-2xl dark:sm:rounded-xs w-full max-w-5xl min-h-screen sm:min-h-0 sm:max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#991B1B] dark:bg-[#090909] dark:border-b-2 dark:border-white text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-red-100 dark:text-zinc-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Post-Call Intake Routing &amp; Follow-Up Approval</span>
                  <span>·</span>
                  <span className="font-mono-tabular">
                    {formatDuration(pendingApproval.durationSeconds)}
                  </span>
                </div>
                <h3 className="font-editorial text-lg font-black truncate mt-0.5 text-white">
                  {pendingApproval.account.company}
                </h3>
              </div>
              <span className="text-[11px] font-semibold dark:font-mono-tabular px-2.5 py-1 rounded dark:rounded-xs bg-white/15 dark:bg-[#171717] dark:border dark:border-zinc-700 whitespace-nowrap">
                {pendingApproval.transcriptionMethod === 'gemini-audio'
                  ? 'Verified Audio Transcript'
                  : pendingApproval.transcriptionMethod === 'live-speech'
                    ? 'Live Speech Transcript'
                    : 'Manual Notes'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {processingError && (
                <div className="rounded-lg dark:rounded-xs border border-amber-300 dark:border-zinc-700 bg-amber-50 dark:bg-[#141414] px-4 py-3 text-xs text-amber-900 dark:text-zinc-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{processingError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Verified Transcript + Destination Intake Fields */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-neutral-600 dark:text-zinc-400 dark:font-mono-tabular">
                        Verified Call Transcript
                      </label>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer">
                          <FileAudio className="w-3.5 h-3.5" />
                          <span>Upload Audio</span>
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            disabled={retranscribing}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadAudioForApproval(file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={retranscribing}
                          onClick={() => void handleReExtractFromEditedTranscript()}
                          className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 hover:text-[#B91C1C] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${retranscribing ? 'animate-spin' : ''}`}
                          />
                          Re-Route Fields
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      value={pendingApproval.transcript}
                      onChange={(e) =>
                        setPendingApproval((prev) =>
                          prev ? { ...prev, transcript: e.target.value } : null
                        )
                      }
                      className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-xs text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C] dark:focus:border-white"
                    />
                  </div>

                  {/* Auto-Routed Intake Fields Checklist */}
                  <div className="rounded-xl dark:rounded-xs border border-red-100 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0E0E0E] p-4 space-y-3">
                    <div>
                      <div className="text-xs font-bold text-neutral-900 dark:text-white">
                        Auto-Routed Intake Fields (Review Before Applying)
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                        Checked fields automatically update the destination CRM, ROI Calculator, Territory Map, or Field Capture card.
                      </p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      {/* Decision Maker */}
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyDecisionMaker}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyDecisionMaker: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-zinc-400">
                          Decision Maker
                        </span>
                        <input
                          type="text"
                          value={pendingApproval.decisionMaker}
                          placeholder={pendingApproval.account.decisionMaker}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    decisionMaker: e.target.value,
                                    applyDecisionMaker: Boolean(e.target.value.trim()),
                                  }
                                : null
                            )
                          }
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        />
                      </div>

                      {/* Phone */}
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyPhone}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyPhone: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-zinc-400">
                          Phone (CRM)
                        </span>
                        <input
                          type="text"
                          value={pendingApproval.phone}
                          placeholder={pendingApproval.account.phone}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    phone: e.target.value,
                                    applyPhone: Boolean(e.target.value.trim()),
                                  }
                                : null
                            )
                          }
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 font-mono-tabular text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        />
                      </div>

                      {/* Email */}
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyEmail}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyEmail: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-zinc-400">
                          Email (CRM/Gmail)
                        </span>
                        <input
                          type="email"
                          value={pendingApproval.email}
                          placeholder={pendingApproval.account.email}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    email: e.target.value,
                                    applyEmail: Boolean(e.target.value.trim()),
                                  }
                                : null
                            )
                          }
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        />
                      </div>

                      {/* County */}
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyCounty}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyCounty: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-zinc-400">
                          County (CRM)
                        </span>
                        <select
                          value={pendingApproval.county}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    county: e.target.value,
                                    applyCounty: Boolean(e.target.value),
                                  }
                                : null
                            )
                          }
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        >
                          <option value="">Keep ({pendingApproval.account.county})</option>
                          {COUNTIES.map((c) => (
                            <option key={c} value={c}>
                              {c} County
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Average Deal Value -> ROI Calculator */}
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyDealValue}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyDealValue: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-zinc-400">
                          Avg Job $ (ROI)
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={pendingApproval.estimatedDealValue || ''}
                          placeholder="e.g. 25000"
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    estimatedDealValue: val,
                                    applyDealValue: val >= 500,
                                  }
                                : null
                            );
                          }}
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 font-mono-tabular text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        />
                      </div>

                      {/* Account Audit Note */}
                      <div className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyAuditNote}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyAuditNote: e.target.checked } : null
                            )
                          }
                          className="mt-1 accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="w-28 shrink-0 pt-1 text-neutral-500 dark:text-zinc-400">
                          Audit Note
                        </span>
                        <input
                          type="text"
                          value={pendingApproval.auditNoteToAppend}
                          placeholder="Append intake finding to account audit..."
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    auditNoteToAppend: e.target.value,
                                    applyAuditNote: Boolean(e.target.value.trim()),
                                  }
                                : null
                            )
                          }
                          className="flex-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                        />
                      </div>

                      {/* Territory Pending Hold */}
                      <label className="flex items-center gap-2 pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pendingApproval.applyHoldCounty}
                          onChange={(e) =>
                            setPendingApproval((prev) =>
                              prev ? { ...prev, applyHoldCounty: e.target.checked } : null
                            )
                          }
                          className="accent-[#B91C1C] dark:accent-white"
                        />
                        <span className="text-neutral-700 dark:text-zinc-200">
                          Hold open <strong>{pendingApproval.county || pendingApproval.account.county} County</strong> slot as <strong>Pending</strong> in Territory Map
                        </span>
                      </label>

                      {/* Client Issue Card -> Field Capture */}
                      <div className="space-y-1.5 pt-1">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pendingApproval.applyCreateIssue}
                            onChange={(e) =>
                              setPendingApproval((prev) =>
                                prev ? { ...prev, applyCreateIssue: e.target.checked } : null
                              )
                            }
                            className="accent-[#B91C1C] dark:accent-white"
                          />
                          <span className="text-neutral-700 dark:text-zinc-200">
                            Route Pain Point into <strong>Field Capture Issue Card</strong>
                          </span>
                        </label>
                        {pendingApproval.applyCreateIssue && (
                          <input
                            type="text"
                            value={pendingApproval.issueHeadline}
                            placeholder="Client issue headline..."
                            onChange={(e) =>
                              setPendingApproval((prev) =>
                                prev ? { ...prev, issueHeadline: e.target.value } : null
                              )
                            }
                            className="w-full rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Prepared Same-Thread Follow-Up Email for Approval */}
                <div className="lg:col-span-6 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#B91C1C] dark:text-white dark:font-mono-tabular">
                      Prepared Follow-Up Email (Awaiting Approval)
                    </span>
                    <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
                      Zero Em Dashes
                    </span>
                  </div>

                  {pendingApproval.account.gmailThreadId || pendingApproval.account.threadSubject ? (
                    <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/70 dark:bg-[#141414] px-3 py-2 text-xs text-[#991B1B] dark:text-zinc-200 flex items-center gap-2">
                      <Link2 className="w-4 h-4 shrink-0 dark:text-white" />
                      <span>
                        Thread locked: will reply inside existing thread{' '}
                        <strong>“{pendingApproval.account.threadSubject}”</strong>
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0E0E0E] px-3 py-2 text-xs text-neutral-600 dark:text-zinc-400">
                      This subject will become the permanent canonical Gmail thread for{' '}
                      <strong>{pendingApproval.account.company}</strong>.
                    </div>
                  )}

                  <FollowUpTemplateLibrary
                    context={{
                      contactName: pendingApproval.decisionMaker || pendingApproval.account.decisionMaker,
                      companyName: pendingApproval.account.company,
                      county: pendingApproval.county || pendingApproval.account.county,
                      trade: pendingApproval.vertical || pendingApproval.account.vertical,
                      auditFinding: pendingApproval.account.auditFinding,
                      estimatedDealValue:
                        pendingApproval.estimatedDealValue ||
                        pendingApproval.account.estimatedDealValue ||
                        pendingApproval.account.preBuildValue,
                      captureMinutes: latestCaptureMinutes,
                    }}
                    currentSubject={pendingApproval.followUpSubject}
                    currentBody={pendingApproval.followUpBody}
                    isThreadLocked={Boolean(pendingApproval.account.threadSubject)}
                    defaultCategory={defaultTemplateCategoryForStage(pendingApproval.stage)}
                    compact
                    onApplyTemplate={({ subject, body }) => {
                      setPendingApproval((prev) =>
                        prev
                          ? {
                              ...prev,
                              followUpSubject: prev.account.threadSubject
                                ? prev.followUpSubject
                                : stripEmDashes(subject),
                              followUpBody: stripEmDashes(
                                prev.scheduledInvite
                                  ? upsertInviteIntoEmailBody(body, prev.scheduledInvite)
                                  : body
                              ),
                            }
                          : null
                      );
                    }}
                    onNotify={onNotify}
                  />

                  <MeetingSchedulerPanel
                    companyName={pendingApproval.account.company}
                    contactName={pendingApproval.decisionMaker || pendingApproval.account.decisionMaker}
                    county={pendingApproval.county || pendingApproval.account.county}
                    trade={pendingApproval.vertical || pendingApproval.account.vertical}
                    prospectEmail={pendingApproval.email || pendingApproval.account.email}
                    connectedEmail={connectedGmailEmail}
                    isConnecting={isConnectingGmail}
                    onConnectWorkspace={onConnectGmail}
                    bookedInvite={pendingApproval.scheduledInvite ?? null}
                    compact
                    onInviteBooked={(invite) => {
                      setPendingApproval((prev) =>
                        prev
                          ? {
                              ...prev,
                              scheduledInvite: invite,
                              followUpBody: stripEmDashes(
                                upsertInviteIntoEmailBody(prev.followUpBody, invite)
                              ),
                            }
                          : null
                      );
                    }}
                    onNotify={onNotify}
                  />

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={pendingApproval.followUpSubject}
                      readOnly={Boolean(pendingApproval.account.threadSubject)}
                      onChange={(e) =>
                        setPendingApproval((prev) =>
                          prev ? { ...prev, followUpSubject: stripEmDashes(e.target.value) } : null
                        )
                      }
                      className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white read-only:opacity-80"
                    />
                  </div>

                  <div className="space-y-1 flex-1 flex flex-col">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                      Email Message Body
                    </label>
                    <textarea
                      rows={11}
                      value={pendingApproval.followUpBody}
                      onChange={(e) =>
                        setPendingApproval((prev) =>
                          prev ? { ...prev, followUpBody: stripEmDashes(e.target.value) } : null
                        )
                      }
                      className="w-full flex-1 rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2.5 text-sm text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C] dark:focus:border-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Approval Action Footer */}
            <div className="px-5 py-4 border-t border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0E0E0E] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPendingApproval(null)}
                className="min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-300 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                Discard
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => commitApprovedIntake(false)}
                  className="min-h-[44px] px-4 py-2 rounded-lg dark:rounded-xs border border-[#B91C1C] dark:border-zinc-500 text-[#B91C1C] dark:text-white hover:bg-red-50 dark:hover:bg-zinc-900 dark:hover:border-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Intake &amp; Start 15m Timer
                </button>
                <button
                  type="button"
                  onClick={() => commitApprovedIntake(true)}
                  className="min-h-[44px] px-5 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Send className="w-4 h-4" />
                  Approve Intake &amp; Review Gmail Send
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SAME-THREAD GMAIL FOLLOW-UP COMPOSER MODAL */}
      {shareModalLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Send Same-Thread Follow-Up"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#0B0B0B] border border-red-200 dark:border-zinc-700 sm:rounded-2xl dark:sm:rounded-xs w-full max-w-3xl min-h-screen sm:min-h-0 sm:max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white truncate">
                  Same-Thread Follow-Up · {shareModalLog.company}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-zinc-400">
                  {shareModalLog.contact} · {shareModalLog.county} County
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmSendOpen(false);
                  setShareScheduledInvite(null);
                  setShareModalLogId(null);
                }}
                aria-label="Close composer"
                className="w-9 h-9 rounded-lg dark:rounded-xs text-neutral-500 dark:text-zinc-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Thread Lock Banner */}
              <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/70 dark:bg-[#141414] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-[#B91C1C] dark:text-white shrink-0" />
                  <span className="text-neutral-800 dark:text-zinc-200">
                    {lookingUpThread ? (
                      'Checking Gmail for existing prospect thread...'
                    ) : resolvedThread ? (
                      <>
                        <strong>Replying in existing thread:</strong> “{resolvedThread.subject}”
                      </>
                    ) : (
                      'No prior thread found yet. Sending will create and lock the canonical thread.'
                    )}
                  </span>
                </div>
                {shareModalAccount?.lastEmailSentAt && (
                  <span className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-zinc-300">
                    Last sent {formatRelativeElapsed(shareModalAccount.lastEmailSentAt, nowMs)}
                  </span>
                )}
              </div>

              {sendEmailError && (
                <div className="rounded-lg dark:rounded-xs border border-red-300 dark:border-white bg-red-50 dark:bg-[#171717] px-3.5 py-2.5 text-xs text-red-800 dark:text-white">
                  {sendEmailError}
                </div>
              )}

              {/* Recipient Email & Gmail Connection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
                    Prospect Email
                  </label>
                  <input
                    type="email"
                    value={shareToEmail}
                    onChange={(e) => setShareToEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
                    Subject {resolvedThread ? '(Locked to Thread)' : ''}
                  </label>
                  <input
                    type="text"
                    value={shareSubject}
                    readOnly={Boolean(resolvedThread)}
                    onChange={(e) => setShareSubject(stripEmDashes(e.target.value))}
                    className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white read-only:opacity-80"
                  />
                </div>
              </div>

              {/* Mood & Proficiency Quick Tone Regeneration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
                    Client Mood
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOOD_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => regenerateShareDraft(shareModalLog, m.id, shareProficiency)}
                        className={`px-2.5 py-1 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                          shareMood === m.id
                            ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black dark:font-semibold'
                            : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 dark:hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
                    Work Style
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROFICIENCY_OPTIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => regenerateShareDraft(shareModalLog, shareMood, p.id)}
                        className={`px-2.5 py-1 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                          shareProficiency === p.id
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-black dark:font-semibold'
                            : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 dark:hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reusable Categorized Follow-Up Email Template Library */}
              <FollowUpTemplateLibrary
                context={{
                  contactName: shareModalLog.contact || shareModalAccount?.decisionMaker,
                  companyName: shareModalLog.company,
                  county: shareModalLog.county,
                  trade: shareModalLog.trade,
                  auditFinding: shareModalAccount?.auditFinding,
                  estimatedDealValue:
                    shareModalAccount?.estimatedDealValue || shareModalAccount?.preBuildValue,
                  captureMinutes: latestCaptureMinutes,
                }}
                currentSubject={shareSubject}
                currentBody={shareTextDraft}
                isThreadLocked={Boolean(resolvedThread)}
                defaultCategory={defaultTemplateCategoryForStage(shareModalLog.stage)}
                onApplyTemplate={({ subject, body }) => {
                  if (!resolvedThread) {
                    setShareSubject(stripEmDashes(subject));
                  }
                  const merged = shareScheduledInvite
                    ? upsertInviteIntoEmailBody(body, shareScheduledInvite)
                    : body;
                  setShareTextDraft(stripEmDashes(merged));
                }}
                onNotify={onNotify}
              />

              {/* Google Calendar Meeting Scheduler (inserts invite directly into this Gmail thread) */}
              <MeetingSchedulerPanel
                companyName={shareModalLog.company}
                contactName={shareModalLog.contact || shareModalAccount?.decisionMaker}
                county={shareModalLog.county}
                trade={shareModalLog.trade}
                prospectEmail={shareToEmail}
                connectedEmail={connectedGmailEmail}
                isConnecting={isConnectingGmail}
                onConnectWorkspace={handleConnectGmailFromComposer}
                bookedInvite={shareScheduledInvite}
                onInviteBooked={(invite) => {
                  setShareScheduledInvite(invite);
                  setShareTextDraft((prev) =>
                    stripEmDashes(upsertInviteIntoEmailBody(prev, invite))
                  );
                }}
                onNotify={onNotify}
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
                  Message Body (Editable · Zero Em Dashes)
                </label>
                <textarea
                  rows={8}
                  value={shareTextDraft}
                  onChange={(e) => setShareTextDraft(stripEmDashes(e.target.value))}
                  className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2.5 text-sm text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C] dark:focus:border-white"
                />
              </div>

              {/* Mandatory Send Confirmation Panel */}
              {confirmSendOpen && (
                <div className="rounded-xl dark:rounded-xs border-2 border-[#B91C1C] dark:border-white bg-red-50/90 dark:bg-[#141414] p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#B91C1C] dark:text-white shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-neutral-900 dark:text-white text-sm">
                        Confirm Gmail Send
                      </div>
                      <p className="text-neutral-700 dark:text-zinc-200">
                        Send this email from <strong>{connectedGmailEmail}</strong> to{' '}
                        <strong>{shareToEmail}</strong> with subject{' '}
                        <strong>
                          {resolvedThread ? `Re: ${shareSubject}` : shareSubject}
                        </strong>
                        ?
                      </p>
                      <p className="text-[11px] text-neutral-600 dark:text-zinc-400">
                        {resolvedThread
                          ? `Mode: Replying inside existing Gmail thread (${resolvedThread.threadId.slice(0, 10)}...).`
                          : 'Mode: Starting a new canonical Gmail thread for this account.'}
                      </p>
                      {shareScheduledInvite && (
                        <p className="text-[11px] font-medium text-[#991B1B] dark:text-white flex items-center gap-1.5 pt-0.5">
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Calendar invite attached ({formatMeetingDateRange(shareScheduledInvite)}) with invite.ics inside this Gmail thread.
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={sendingEmail}
                      onClick={() => setConfirmSendOpen(false)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      onClick={() => void handleConfirmedGmailSend()}
                      className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {sendingEmail ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      {sendingEmail ? 'Sending via Gmail...' : 'Confirm & Send via Gmail'}
                    </button>
                  </div>
                </div>
              )}

              {/* Composer Actions */}
              {!confirmSendOpen && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `Subject: ${shareSubject}\n\n${shareTextDraft}`,
                          'Follow-up message copied.'
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <a
                      href={`mailto:${encodeURIComponent(shareToEmail)}?subject=${encodeURIComponent(
                        resolvedThread ? `Re: ${shareSubject}` : shareSubject
                      )}&body=${encodeURIComponent(shareTextDraft)}`}
                      onClick={() => {
                        onMarkFollowUpShared(shareModalLog.id, shareMood, shareProficiency, {
                          subject: shareSubject,
                          body: shareTextDraft,
                        });
                        onNotify('Opened mail client & marked follow-up sent.');
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" /> Mail App
                    </a>
                  </div>

                  {!connectedGmailEmail ? (
                    <button
                      type="button"
                      disabled={isConnectingGmail}
                      onClick={() => void handleConnectGmailFromComposer()}
                      className="min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {isConnectingGmail ? 'Connecting Workspace...' : 'Connect Gmail & Calendar'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!shareToEmail.trim() || !shareToEmail.includes('@')) {
                          setSendEmailError('Enter a valid prospect email address before sending.');
                          return;
                        }
                        setSendEmailError(null);
                        setConfirmSendOpen(true);
                      }}
                      className="min-h-[42px] px-5 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {resolvedThread ? 'Review & Reply in Same Thread' : 'Review & Send via Gmail'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {crmExportOpen && (
        <CrmExportModal
          open={crmExportOpen}
          onClose={() => setCrmExportOpen(false)}
          accounts={accounts}
          callLogs={callLogs}
          progressByCrmId={progressByCrmId}
          defaultScope={subView === 'logs' ? 'callLogs' : 'accountsWithCalls'}
          onMarkAccountsExported={onMarkAccountsExported}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
