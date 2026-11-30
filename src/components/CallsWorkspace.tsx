import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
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
  RotateCcw,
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
import { getFirebaseIdToken, getGmailAccessToken } from '../lib/firebase';
import {
  findExistingThreadForProspect,
  sendThreadedFollowUpEmail,
} from '../lib/gmailThread';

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
  onUpdateAccountProfile: (
    crmId: string,
    updates: Partial<Pick<AuditedAccount, 'stage' | 'mood' | 'proficiency' | 'email'>>
  ) => void;
  onNotify: (message: string) => void;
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

function trackToneClass(trackKey: TrackKey): string {
  switch (trackKey) {
    case 'A':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'B':
      return 'text-[#B91C1C] dark:text-red-400';
    case 'C':
      return 'text-amber-700 dark:text-amber-400';
    case 'D':
      return 'text-neutral-600 dark:text-neutral-400';
    case 'X':
      return 'text-rose-700 dark:text-rose-400';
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
  onUpdateAccountProfile,
  onNotify,
}) => {
  const [subView, setSubView] = useState<'queue' | 'logs'>('queue');
  const [search, setSearch] = useState(initialSearchQuery ?? '');
  const [trackFilter, setTrackFilter] = useState<'ALL' | TrackKey>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [selectedCrmId, setSelectedCrmId] = useState<string>(accounts[0]?.crmId ?? '');
  const [stageNoteDraft, setStageNoteDraft] = useState('');
  const [showMessageHelper, setShowMessageHelper] = useState(false);

  // Active live call state
  const [activeCallAccount, setActiveCallAccount] = useState<AuditedAccount | null>(null);
  const [activeCallStage, setActiveCallStage] = useState<SalesStage>('initialContact');
  const [activeCallSec, setActiveCallSec] = useState(0);
  const [activeCallStartedAt, setActiveCallStartedAt] = useState<string>('');
  const [activeCallSprintId, setActiveCallSprintId] = useState<'morning' | 'afternoon'>('morning');
  const [checkedPoints, setCheckedPoints] = useState<Record<number, boolean>>({});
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
      setSearch(initialSearchQuery);
      setSubView('queue');
      onClearInitialSearch?.();
    }
  }, [initialSearchQuery, onClearInitialSearch]);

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

  const startLiveCall = (acc: AuditedAccount) => {
    if (acc.trackKey === 'X') {
      onNotify('Flagged out-of-territory account (Arizona). Do not dial.');
      return;
    }
    const runningSprintId = onEnsureSprintRunningOnCall();
    setActiveCallSprintId(runningSprintId);
    setActiveCallAccount(acc);
    setActiveCallStage(acc.stage);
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
    setSubView('logs');

    if (openGmailComposerAfter) {
      openFollowUpComposerWithData(
        newLogId,
        updatedAcc,
        updatedEmail,
        finalSubject,
        finalBody,
        p.mood,
        p.proficiency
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
    profValue: WorkProficiency
  ) => {
    const cleanEmail = emailValue && emailValue.includes('@') ? emailValue : '';
    setShareModalLogId(logId);
    setShareToEmail(cleanEmail);
    setShareSubject(acc?.threadSubject || stripEmDashes(subjectValue));
    setShareTextDraft(stripEmDashes(bodyValue));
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
    setShareTextDraft(stripEmDashes(generated.body));
  };

  const handleConnectGmailFromComposer = async () => {
    setSendEmailError(null);
    const token = await onConnectGmail();
    if (token && shareModalLog) {
      const acc = accounts.find((a) => a.crmId === shareModalLog.accountCrmId);
      await resolveExistingThreadIfConnected(acc, shareToEmail);
    }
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
        threadId
          ? `Sent follow-up inside existing Gmail thread for ${shareModalLog.company}.`
          : `Sent & locked new Gmail thread for ${shareModalLog.company}.`
      );
      setConfirmSendOpen(false);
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

  const fillScript = (raw: string, acc: AuditedAccount) => {
    const cleanContact =
      acc.decisionMaker && !acc.decisionMaker.toLowerCase().includes('verify')
        ? acc.decisionMaker.split(/[;(]/)[0].trim()
        : 'there';
    return raw
      .replaceAll('[Contact Name]', cleanContact)
      .replaceAll('[Company Name]', acc.company)
      .replaceAll('[County]', acc.county)
      .replaceAll('[Trade]', acc.vertical)
      .replaceAll('[Audit Finding]', acc.auditFinding)
      .replaceAll('[Estimated Capture Minutes]', String(latestCaptureMinutes));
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

  return (
    <div className="space-y-5">
      {/* Page Header & Clean Metrics Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-black tracking-tight text-neutral-900 dark:text-white">
            Calls &amp; 88-Account Outreach
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Every live call auto-records for verified transcription, routes spoken intake fields for approval, and locks follow-ups to the same Gmail thread.
          </p>
        </div>

        {/* Segmented Sub-View Switcher */}
        <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubView('queue')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'queue'
                ? 'bg-[#B91C1C] text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            Call Queue ({outreachStats.activeTotal})
          </button>
          <button
            type="button"
            onClick={() => setSubView('logs')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'logs'
                ? 'bg-[#B91C1C] text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            Call Logs &amp; 15m Threads ({callLogs.length})
          </button>
        </div>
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
        <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Accounts Worked</div>
          <div className="text-xl font-bold font-mono-tabular text-neutral-900 dark:text-white mt-0.5">
            {outreachStats.started}{' '}
            <span className="text-xs font-normal text-neutral-500">/ {outreachStats.activeTotal}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Stages Completed</div>
          <div className="text-xl font-bold font-mono-tabular text-neutral-900 dark:text-white mt-0.5">
            {outreachStats.stagesDone}{' '}
            <span className="text-xs font-normal text-neutral-500">
              / {outreachStats.activeTotal * 5}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Pre-Build Closed</div>
          <div className="text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-0.5">
            ${outreachStats.preBuildPipeline.toLocaleString()}{' '}
            <span className="text-xs font-normal text-neutral-500">of $22,150</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl px-4 py-3">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">15-Min Follow-Ups Due</div>
          <div className="text-xl font-bold font-mono-tabular text-[#B91C1C] dark:text-red-400 mt-0.5">
            {outreachStats.pendingFollowUps}
          </div>
        </div>
      </div>

      {subView === 'queue' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Search, Filters & 88-Account Queue */}
          <div className="lg:col-span-5 bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl overflow-hidden flex flex-col">
            <div className="p-3.5 space-y-2.5 border-b border-red-100 dark:border-neutral-800">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, county, trade, decision maker..."
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] pl-9 pr-8 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-red-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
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
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      trackFilter === key
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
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
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      tierFilter === tier
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                    }`}
                  >
                    {tier === 'ALL' ? 'All Tiers' : tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3.5 py-2 border-b border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>
                Showing {filteredAccounts.length} of {accounts.length} accounts
              </span>
              <span>Select an account to dial</span>
            </div>

            {/* Scrollable Account Rows */}
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80 max-h-[560px] lg:max-h-[640px] overflow-y-auto">
              {filteredAccounts.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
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
                          ? 'bg-red-50/80 dark:bg-red-950/35 border-l-2 border-[#B91C1C]'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                            <span className="font-mono-tabular text-neutral-400 mr-1.5">
                              #{acc.priority}
                            </span>
                            {acc.company}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                            {acc.vertical} · {acc.county} Co.
                            {acc.gmailThreadId && (
                              <span className="ml-1.5 text-[#B91C1C] dark:text-red-400 font-semibold">
                                · Thread Locked
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 whitespace-nowrap ${trackToneClass(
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
                              className={`h-1.5 w-4 rounded-full ${
                                acc.trackKey === 'X'
                                  ? 'bg-rose-200 dark:bg-rose-900/50'
                                  : prog.includes(step)
                                    ? 'bg-emerald-600 dark:bg-emerald-400'
                                    : step === prog.length
                                      ? 'bg-[#B91C1C] dark:bg-red-500'
                                      : 'bg-neutral-200 dark:bg-neutral-800'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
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
              <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="font-mono-tabular font-semibold text-neutral-700 dark:text-neutral-300">
                        Priority #{selectedAccount.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>CRM #{selectedAccount.crmId}</span>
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
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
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
                        className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors shadow-xs"
                      >
                        <PhoneCall className="w-4 h-4" />
                        Start Call &amp; Transcribe
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                        <Ban className="w-4 h-4" /> Out of Territory
                      </span>
                    )}
                  </div>
                </div>

                {/* Canonical Gmail Thread Status Strip */}
                {(selectedAccount.gmailThreadId || selectedAccount.threadSubject) && (
                  <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="w-4 h-4 text-[#B91C1C] dark:text-red-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-neutral-900 dark:text-white">
                          Same-Thread Lock Active:
                        </span>{' '}
                        <span className="text-neutral-700 dark:text-neutral-300 truncate">
                          {selectedAccount.threadSubject || 'Tracked Thread'}
                        </span>
                      </div>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-red-300 shrink-0">
                      {selectedAccount.emailCount || 1} email{(selectedAccount.emailCount || 1) === 1 ? '' : 's'}
                      {selectedAccount.lastEmailSentAt &&
                        ` · Last sent ${formatRelativeElapsed(selectedAccount.lastEmailSentAt, nowMs)}`}
                    </div>
                  </div>
                )}

                {/* Contact & Verified Audit Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-neutral-500 dark:text-neutral-400">
                      Decision Maker &amp; Direct Line
                    </div>
                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {selectedAccount.decisionMaker}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-neutral-600 dark:text-neutral-300">
                      <a
                        href={`tel:${selectedAccount.phone.replace(/[^\d+]/g, '')}`}
                        onClick={(e) => {
                          if (selectedAccount.trackKey === 'X') {
                            e.preventDefault();
                            onNotify('Blocked Arizona dial.');
                          }
                        }}
                        className="hover:underline text-[#B91C1C] dark:text-red-400 font-semibold"
                      >
                        {selectedAccount.phone}
                      </a>
                      <span aria-hidden="true">·</span>
                      <span className="break-all">{selectedAccount.email}</span>
                    </div>
                    {selectedAccount.estimatedDealValue && selectedAccount.estimatedDealValue > 0 && (
                      <div className="text-[11px] font-mono-tabular text-emerald-700 dark:text-emerald-400 pt-0.5">
                        Avg Commercial Job: ${selectedAccount.estimatedDealValue.toLocaleString()}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-neutral-500 dark:text-neutral-400">
                      Site Audit ({selectedAccount.siteStatus})
                    </div>
                    <div>
                      {selectedAccount.website.startsWith('http') ? (
                        <a
                          href={selectedAccount.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-red-400 font-medium hover:underline break-all"
                        >
                          <span>{selectedAccount.website}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {selectedAccount.website || 'None (Verified)'}
                        </span>
                      )}
                    </div>
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {selectedAccount.auditFinding}
                    </p>
                  </div>
                </div>

                {/* Progress Bar & Stage Reset */}
                {selectedAccount.trackKey !== 'X' && (
                  <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-600 dark:text-neutral-400">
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
                            className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-[#B91C1C] dark:bg-red-500 transition-all duration-300"
                        style={{
                          width: `${(selectedProgress.completedStages.length / 5) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 5-Stage Progressive Playbook Steps */}
              {selectedAccount.trackKey === 'X' ? (
                <div className="bg-white dark:bg-[#181212] border border-red-200 dark:border-red-900/60 rounded-xl p-6 text-center space-y-2">
                  <Ban className="w-7 h-7 text-red-600 dark:text-red-400 mx-auto" />
                  <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    Out of Territory (Avondale, AZ)
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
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
                          className="border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 opacity-75"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                                {st.title}
                              </div>
                              <div className="text-xs text-neutral-400 dark:text-neutral-500">
                                Complete Stage {st.idx} to unlock this step.
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-neutral-400 shrink-0">Locked</span>
                        </div>
                      );
                    }

                    if (isDone) {
                      return (
                        <div
                          key={st.idx}
                          className="bg-white dark:bg-[#181212] border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                                {st.title}
                              </span>
                              {selectedProgress.timestamps[st.idx] && (
                                <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
                                  · {selectedProgress.timestamps[st.idx]}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onReopenStage(selectedAccount.crmId, st.idx)}
                              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline cursor-pointer"
                            >
                              Reopen
                            </button>
                          </div>
                          <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed pl-6">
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
                        className="bg-white dark:bg-[#181212] border border-[#B91C1C]/40 dark:border-red-500/50 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#B91C1C] dark:text-red-400">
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
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              Dial Now
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                          {st.action}
                        </p>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="activeStageNoteInput"
                            className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                          >
                            Log Completed Work
                          </label>
                          <textarea
                            id="activeStageNoteInput"
                            rows={3}
                            value={stageNoteDraft}
                            onChange={(e) => setStageNoteDraft(e.target.value)}
                            placeholder={st.placeholder}
                            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-sm text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-red-500"
                          />
                        </div>

                        {/* Expandable Message Helper (Mood x Proficiency) */}
                        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
                          <button
                            type="button"
                            onClick={() => setShowMessageHelper((v) => !v)}
                            className="text-xs font-semibold text-[#B91C1C] dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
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
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                                      selectedAccount.mood === m.id
                                        ? 'bg-[#B91C1C] text-white'
                                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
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
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                                      selectedAccount.proficiency === p.id
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
                                    }`}
                                  >
                                    {p.label}
                                  </button>
                                ))}
                              </div>
                              <div className="rounded-lg bg-neutral-50 dark:bg-[#110D0D] border border-neutral-200 dark:border-neutral-800 p-3 text-xs text-neutral-700 dark:text-neutral-300 whitespace-pre-line leading-relaxed">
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
                                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5 cursor-pointer"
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
                            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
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
      ) : (
        /* Sub-View 2: Transcribed Call Logs & Same-Thread 15-Minute Follow-Up Queue */
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-[#B91C1C] dark:text-red-400 shrink-0" />
              <div>
                <div className="text-sm font-bold text-neutral-900 dark:text-white">
                  Same-Thread Gmail Follow-Up Engine
                </div>
                <div className="text-xs text-neutral-600 dark:text-neutral-400">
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
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                connectedGmailEmail
                  ? 'border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                  : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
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

          <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-red-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                  Call Transcripts &amp; Live 15-Minute Follow-Up SLA
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Timers tick live every second so no post-call recap slips past 15 minutes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubView('queue')}
                className="text-xs font-semibold text-[#B91C1C] dark:text-red-400 hover:underline self-start sm:self-auto cursor-pointer"
              >
                Back to 88-Account Queue
              </button>
            </div>

            {callLogs.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <PhoneCall className="w-7 h-7 text-neutral-400 mx-auto" />
                <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  No calls recorded yet
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Start any call from your 88-account queue to auto-record, transcribe, route intake fields, and queue a same-thread follow-up.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {callLogs.map((log) => {
                  const acc = accounts.find((a) => a.crmId === log.accountCrmId);
                  const remainingSec = Math.ceil((log.followUpDueAt - nowMs) / 1000);
                  const isOverdue = !log.followUpShared && remainingSec <= 0;
                  const threadId = log.gmailThreadId || acc?.gmailThreadId;

                  return (
                    <div
                      key={log.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-editorial font-bold text-neutral-900 dark:text-white text-base">
                            {log.company}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-neutral-600 dark:text-neutral-300">
                            {log.contact}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="font-mono-tabular text-neutral-500 dark:text-neutral-400">
                            {formatDuration(log.durationSeconds)}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="font-semibold text-[#B91C1C] dark:text-red-400">
                            {STAGE_SCRIPTS[log.stage]?.label ?? log.stage}
                          </span>
                          {log.transcriptionMethod === 'gemini-audio' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Audio Transcribed
                            </span>
                          )}
                          {log.intakeApproved && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#B91C1C] dark:text-red-400" />
                              Intake Approved
                            </span>
                          )}
                        </div>

                        {log.extractedSummary && (
                          <p className="text-xs font-medium text-neutral-800 dark:text-neutral-200 leading-relaxed">
                            {log.extractedSummary}
                          </p>
                        )}

                        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed bg-neutral-50 dark:bg-[#110D0D] border border-neutral-200 dark:border-neutral-800 rounded-lg p-3">
                          {log.transcript}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span>
                            {log.county} County · {log.trade}
                          </span>
                          <span>·</span>
                          <span>Outcome: {log.outcome}</span>
                          {log.callerName && (
                            <>
                              <span>·</span>
                              <span>Caller: {log.callerName}</span>
                            </>
                          )}
                          {threadId && (
                            <>
                              <span>·</span>
                              <span className="text-[#B91C1C] dark:text-red-400 font-semibold inline-flex items-center gap-1">
                                <Link2 className="w-3 h-3" />
                                Same Thread Locked
                              </span>
                            </>
                          )}
                          {acc?.lastEmailSentAt && (
                            <>
                              <span>·</span>
                              <span className="font-mono-tabular">
                                Last email {formatRelativeElapsed(acc.lastEmailSentAt, nowMs)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2 shrink-0">
                        {log.followUpShared ? (
                          <div className="text-right space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              Follow-Up Sent
                            </span>
                            {log.followUpSentAt && (
                              <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
                                {formatRelativeElapsed(log.followUpSentAt, nowMs)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold">
                            <Bell
                              className={`w-4 h-4 ${
                                isOverdue
                                  ? 'text-[#B91C1C] dark:text-red-400 animate-pulse'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            />
                            <span
                              className={
                                isOverdue
                                  ? 'text-[#B91C1C] dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-300'
                              }
                            >
                              {isOverdue
                                ? `Overdue ${formatDuration(Math.abs(remainingSec))}`
                                : `Send in ${formatDuration(remainingSec)}`}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => openFollowUpComposer(log)}
                          className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                            log.followUpShared
                              ? 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                              : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {log.followUpShared
                            ? 'Reply in Same Thread'
                            : 'Approve & Send Follow-Up'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* LIVE CALL FULL-SCREEN MODAL (Auto-Recording Audio + Live Script + Timing) */}
      {activeCallAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live call with ${activeCallAccount.company}`}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#140F0F] border border-red-200 dark:border-neutral-800 sm:rounded-2xl w-full max-w-5xl min-h-screen sm:min-h-0 sm:max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Live Call Top Bar */}
            <div className="px-4 sm:px-6 py-4 bg-[#991B1B] dark:bg-[#7F1D1D] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-red-100">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    Live Call Active
                  </span>
                  <span>·</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {formatDuration(activeCallSec)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Mic className="w-3.5 h-3.5" />
                    {audioRecordState === 'recording'
                      ? `Recording Audio (${Math.max(1, Math.round(recordedBytes / 1024))} KB)`
                      : audioRecordState === 'denied'
                        ? 'Mic Blocked (Type or Upload Audio)'
                        : 'Audio Capture Ready'}
                  </span>
                </div>
                <h2 className="font-editorial text-lg sm:text-xl font-black mt-0.5 truncate">
                  {activeCallAccount.company}{' '}
                  <span className="font-sans font-normal text-red-100 text-sm">
                    · {activeCallAccount.decisionMaker}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${activeCallAccount.phone.replace(/[^\d+]/g, '')}`}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-mono-tabular font-semibold inline-flex items-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {activeCallAccount.phone}
                </a>
                <button
                  type="button"
                  onClick={() => void cancelLiveCall()}
                  aria-label="Close without logging"
                  className="w-10 h-10 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Stage Script Selector Strip */}
            <div className="px-4 sm:px-6 py-2.5 bg-neutral-50 dark:bg-[#1A1313] border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {(Object.keys(STAGE_SCRIPTS) as SalesStage[]).map((stKey) => (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => {
                    setActiveCallStage(stKey);
                    setCheckedPoints({});
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCallStage === stKey
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                  }`}
                >
                  {STAGE_SCRIPTS[stKey].label}
                </button>
              ))}
            </div>

            {/* Live Call Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Dynamic Spoken Script & Objection Handling */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#B91C1C] dark:text-red-400">
                    Opening Hook (Read Naturally)
                  </div>
                  <blockquote className="text-base sm:text-lg font-medium text-neutral-900 dark:text-white leading-relaxed border-l-4 border-[#B91C1C] pl-4 py-1">
                    “{fillScript(STAGE_SCRIPTS[activeCallStage].hook, activeCallAccount)}”
                  </blockquote>
                </div>

                {/* Verified Site Audit Context */}
                <div className="rounded-lg bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 p-3.5 text-xs space-y-1">
                  <div className="font-semibold text-[#B91C1C] dark:text-red-300">
                    Verified Audit Context ({activeCallAccount.county} County ·{' '}
                    {activeCallAccount.vertical})
                  </div>
                  <p className="text-neutral-700 dark:text-neutral-200 leading-relaxed">
                    {activeCallAccount.auditFinding}
                  </p>
                </div>

                {/* Talking Points Checklist */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Key Talking Points
                  </div>
                  <div className="space-y-2">
                    {STAGE_SCRIPTS[activeCallStage].points.map((pt, idx) => {
                      const done = Boolean(checkedPoints[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setCheckedPoints((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                            done
                              ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 text-neutral-500 line-through'
                              : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-neutral-800 dark:text-neutral-200'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-neutral-400 dark:border-neutral-600'
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </span>
                          <span className="text-xs sm:text-sm leading-relaxed">
                            {fillScript(pt, activeCallAccount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Objection Rebuttals */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Objection Responses
                  </div>
                  <div className="space-y-2.5">
                    {STAGE_SCRIPTS[activeCallStage].objections.map((obj, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 space-y-1"
                      >
                        <div className="text-xs font-bold text-neutral-900 dark:text-white">
                          “{obj.q}”
                        </div>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                          {fillScript(obj.a, activeCallAccount)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3.5 text-xs">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">
                    Closing Call-To-Action:{' '}
                  </span>
                  <span className="text-emerald-950 dark:text-emerald-100">
                    {fillScript(STAGE_SCRIPTS[activeCallStage].cta, activeCallAccount)}
                  </span>
                </div>
              </div>

              {/* Right: Live Call Recording, Transcript Captions & Outcome */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-[#1B1313] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          audioRecordState === 'recording'
                            ? 'bg-[#B91C1C] animate-pulse'
                            : 'bg-amber-500'
                        }`}
                      />
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">
                        {audioRecordState === 'recording'
                          ? 'Call Audio Recording Active'
                          : 'Audio Recorder Paused / Unavailable'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        isDictating ? stopSpeechRecognition() : startSpeechRecognition(false)
                      }
                      className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isDictating
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                      }`}
                    >
                      {isDictating ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                      {isDictating ? 'Stop Live Captions' : 'Live Captions'}
                    </button>
                  </div>

                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    When you end this call, your recorded audio is transcribed on the server and spoken details (contact name, email, phone, county, trade, job value, issues) are automatically routed into an Approval Screen before updating records or sending email.
                  </p>

                  <textarea
                    rows={6}
                    value={callDebriefNote}
                    onChange={(e) => setCallDebriefNote(e.target.value)}
                    placeholder="Live speech captions appear here automatically, or type notes while talking (e.g., spoke with Sarah Miller, sarah@company.com, avg job $32,000, interested in Hamilton County hold)..."
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-3 py-2 text-xs sm:text-sm text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-red-500"
                  />

                  {/* Optional Audio Upload for Phone Call Recordings */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="text-[11px] font-semibold text-[#B91C1C] dark:text-red-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer">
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
                        className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Call Outcome */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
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
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-left cursor-pointer border transition-colors ${
                          callOutcome === key
                            ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                            : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Territory Hold Checkbox */}
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markSlotPendingOnEnd}
                    onChange={(e) => setMarkSlotPendingOnEnd(e.target.checked)}
                    className="mt-0.5 accent-[#B91C1C]"
                  />
                  <span className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    Mark an open <strong>{activeCallAccount.county} County</strong> exclusive slot
                    as <strong>Pending</strong> in Territory Map (reviewed in Approval Drawer).
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => void handleEndCallAndProcess()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#181212] border border-red-200 dark:border-neutral-800 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <Loader2 className="w-8 h-8 text-[#B91C1C] dark:text-red-400 animate-spin mx-auto" />
            <div className="space-y-1">
              <h3 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
                {processingStatus}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#140F0F] border border-red-200 dark:border-neutral-800 sm:rounded-2xl w-full max-w-5xl min-h-screen sm:min-h-0 sm:max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#991B1B] dark:bg-[#7F1D1D] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-red-100">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Post-Call Intake Routing &amp; Follow-Up Approval</span>
                  <span>·</span>
                  <span className="font-mono-tabular">
                    {formatDuration(pendingApproval.durationSeconds)}
                  </span>
                </div>
                <h3 className="font-editorial text-lg font-black truncate mt-0.5">
                  {pendingApproval.account.company}
                </h3>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-white/15 whitespace-nowrap">
                {pendingApproval.transcriptionMethod === 'gemini-audio'
                  ? 'Verified Audio Transcript'
                  : pendingApproval.transcriptionMethod === 'live-speech'
                    ? 'Live Speech Transcript'
                    : 'Manual Notes'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {processingError && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{processingError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Verified Transcript + Destination Intake Fields */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                        Verified Call Transcript
                      </label>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-semibold text-[#B91C1C] dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer">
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
                          className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-[#B91C1C] dark:hover:text-red-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  {/* Auto-Routed Intake Fields Checklist */}
                  <div className="rounded-xl border border-red-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#181212] p-4 space-y-3">
                    <div>
                      <div className="text-xs font-bold text-neutral-900 dark:text-white">
                        Auto-Routed Intake Fields (Review Before Applying)
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 font-mono-tabular text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 font-mono-tabular text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="mt-1 accent-[#B91C1C]"
                        />
                        <span className="w-28 shrink-0 pt-1 text-neutral-500 dark:text-neutral-400">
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
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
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
                          className="accent-[#B91C1C]"
                        />
                        <span className="text-neutral-700 dark:text-neutral-200">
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
                            className="accent-[#B91C1C]"
                          />
                          <span className="text-neutral-700 dark:text-neutral-200">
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
                            className="w-full rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#110D0D] px-2.5 py-1.5 text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Prepared Same-Thread Follow-Up Email for Approval */}
                <div className="lg:col-span-6 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#B91C1C] dark:text-red-400">
                      Prepared Follow-Up Email (Awaiting Approval)
                    </span>
                    <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
                      Zero Em Dashes
                    </span>
                  </div>

                  {pendingApproval.account.gmailThreadId || pendingApproval.account.threadSubject ? (
                    <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/25 px-3 py-2 text-xs text-[#991B1B] dark:text-red-300 flex items-center gap-2">
                      <Link2 className="w-4 h-4 shrink-0" />
                      <span>
                        Thread locked: will reply inside existing thread{' '}
                        <strong>“{pendingApproval.account.threadSubject}”</strong>
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#181212] px-3 py-2 text-xs text-neutral-600 dark:text-neutral-400">
                      This subject will become the permanent canonical Gmail thread for{' '}
                      <strong>{pendingApproval.account.company}</strong>.
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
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
                      className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] read-only:opacity-80"
                    />
                  </div>

                  <div className="space-y-1 flex-1 flex flex-col">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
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
                      className="w-full flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2.5 text-sm text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Approval Action Footer */}
            <div className="px-5 py-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#181212] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPendingApproval(null)}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer"
              >
                Discard
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => commitApprovedIntake(false)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#B91C1C] text-[#B91C1C] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Intake &amp; Start 15m Timer
                </button>
                <button
                  type="button"
                  onClick={() => commitApprovedIntake(true)}
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#140F0F] border border-red-200 dark:border-neutral-800 sm:rounded-2xl w-full max-w-2xl min-h-screen sm:min-h-0 sm:max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white truncate">
                  Same-Thread Follow-Up · {shareModalLog.company}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {shareModalLog.contact} · {shareModalLog.county} County
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmSendOpen(false);
                  setShareModalLogId(null);
                }}
                aria-label="Close composer"
                className="w-9 h-9 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Thread Lock Banner */}
              <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-[#B91C1C] dark:text-red-400 shrink-0" />
                  <span className="text-neutral-800 dark:text-neutral-200">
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
                  <span className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-red-300">
                    Last sent {formatRelativeElapsed(shareModalAccount.lastEmailSentAt, nowMs)}
                  </span>
                )}
              </div>

              {sendEmailError && (
                <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300">
                  {sendEmailError}
                </div>
              )}

              {/* Recipient Email & Gmail Connection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Prospect Email
                  </label>
                  <input
                    type="email"
                    value={shareToEmail}
                    onChange={(e) => setShareToEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Subject {resolvedThread ? '(Locked to Thread)' : ''}
                  </label>
                  <input
                    type="text"
                    value={shareSubject}
                    readOnly={Boolean(resolvedThread)}
                    onChange={(e) => setShareSubject(stripEmDashes(e.target.value))}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] read-only:opacity-80"
                  />
                </div>
              </div>

              {/* Mood & Proficiency Quick Tone Regeneration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Client Mood
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOOD_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => regenerateShareDraft(shareModalLog, m.id, shareProficiency)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          shareMood === m.id
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Work Style
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROFICIENCY_OPTIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => regenerateShareDraft(shareModalLog, shareMood, p.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          shareProficiency === p.id
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                            : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                  Message Body (Editable · Zero Em Dashes)
                </label>
                <textarea
                  rows={8}
                  value={shareTextDraft}
                  onChange={(e) => setShareTextDraft(stripEmDashes(e.target.value))}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2.5 text-sm text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C]"
                />
              </div>

              {/* Mandatory Send Confirmation Panel */}
              {confirmSendOpen && (
                <div className="rounded-xl border-2 border-[#B91C1C] bg-red-50/90 dark:bg-red-950/40 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#B91C1C] dark:text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-neutral-900 dark:text-white text-sm">
                        Confirm Gmail Send
                      </div>
                      <p className="text-neutral-700 dark:text-neutral-200">
                        Send this email from <strong>{connectedGmailEmail}</strong> to{' '}
                        <strong>{shareToEmail}</strong> with subject{' '}
                        <strong>
                          {resolvedThread ? `Re: ${shareSubject}` : shareSubject}
                        </strong>
                        ?
                      </p>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        {resolvedThread
                          ? `Mode: Replying inside existing Gmail thread (${resolvedThread.threadId.slice(0, 10)}...).`
                          : 'Mode: Starting a new canonical Gmail thread for this account.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={sendingEmail}
                      onClick={() => setConfirmSendOpen(false)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      onClick={() => void handleConfirmedGmailSend()}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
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
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `Subject: ${shareSubject}\n\n${shareTextDraft}`,
                          'Follow-up message copied.'
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" /> Mail App
                    </a>
                  </div>

                  {!connectedGmailEmail ? (
                    <button
                      type="button"
                      disabled={isConnectingGmail}
                      onClick={() => void handleConnectGmailFromComposer()}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {isConnectingGmail ? 'Connecting Gmail...' : 'Connect Gmail to Send'}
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
                      className="min-h-[42px] px-5 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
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
    </div>
  );
};
