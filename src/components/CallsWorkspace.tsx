import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  Mail,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Search,
  Send,
  Unlock,
  X,
} from 'lucide-react';
import type {
  AccountProgress,
  AuditedAccount,
  CallLog,
  CallSprintBlock,
  ClientMood,
  SalesStage,
  TerritoryStatus,
  TrackKey,
  WorkProficiency,
} from '../types';
import { TRACK_PROCESSES } from '../data/accounts88';
import {
  buildPersonalizedFollowUp,
  MOOD_OPTIONS,
  PROFICIENCY_OPTIONS,
  STAGE_SCRIPTS,
} from '../data/scriptsAndSeeds';
import { CallSprintBanner } from './CallSprintBanner';

interface CallsWorkspaceProps {
  accounts: AuditedAccount[];
  progressByCrmId: Record<string, AccountProgress>;
  callLogs: CallLog[];
  sprints: CallSprintBlock[];
  activeSprintId: 'morning' | 'afternoon';
  initialSearchQuery?: string;
  latestCaptureMinutes: number;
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
  onLogCall: (log: Omit<CallLog, 'id'>, alsoMarkCountyPending?: boolean) => void;
  onMarkFollowUpShared: (logId: string, mood: ClientMood, proficiency: WorkProficiency) => void;
  onUpdateAccountProfile: (
    crmId: string,
    updates: Partial<Pick<AuditedAccount, 'stage' | 'mood' | 'proficiency'>>
  ) => void;
  onNotify: (message: string) => void;
  onQuickReserveCountySlot: (county: string, trade: string, status: TerritoryStatus, company: string) => void;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function trackToneClass(trackKey: TrackKey): string {
  switch (trackKey) {
    case 'A':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'B':
      return 'text-[#1B365D] dark:text-blue-400';
    case 'C':
      return 'text-amber-700 dark:text-amber-400';
    case 'D':
      return 'text-slate-600 dark:text-slate-400';
    case 'X':
      return 'text-red-700 dark:text-red-400';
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
  const [activeCallSprintId, setActiveCallSprintId] = useState<'morning' | 'afternoon'>('morning');
  const [checkedPoints, setCheckedPoints] = useState<Record<number, boolean>>({});
  const [callDebriefNote, setCallDebriefNote] = useState('');
  const [callOutcome, setCallOutcome] = useState<CallLog['outcome']>('connected');
  const [markSlotPendingOnEnd, setMarkSlotPendingOnEnd] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // 15-Minute Follow-Up Composer Modal state
  const [shareModalLogId, setShareModalLogId] = useState<string | null>(null);
  const [shareMood, setShareMood] = useState<ClientMood>('busy');
  const [shareProficiency, setShareProficiency] = useState<WorkProficiency>('fieldOwnerSimple');
  const [shareTextDraft, setShareTextDraft] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (initialSearchQuery) {
      setSearch(initialSearchQuery);
      setSubView('queue');
      onClearInitialSearch?.();
    }
  }, [initialSearchQuery, onClearInitialSearch]);

  // Update "now" every 15s for 15-min follow-up countdown badges
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Live call duration timer
  useEffect(() => {
    if (!activeCallAccount) return;
    const id = window.setInterval(() => {
      setActiveCallSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeCallAccount]);

  const activeSprint = sprints.find((s) => s.id === activeSprintId) ?? sprints[0];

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
    setCheckedPoints({});
    setCallDebriefNote('');
    setCallOutcome('connected');
    setMarkSlotPendingOnEnd(false);
    setIsDictating(false);
  };

  const stopDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
  };

  const toggleCallDictation = () => {
    if (isDictating) {
      stopDictation();
      return;
    }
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
      // Clean fallback in browsers without SpeechRecognition
      if (activeCallAccount) {
        const snippet = `Spoke with ${activeCallAccount.decisionMaker} at ${activeCallAccount.company} regarding ${activeCallAccount.county} County ${activeCallAccount.vertical}. Open to reviewing Proof Pilot details.`;
        setCallDebriefNote((prev) => (prev ? `${prev} ${snippet}` : snippet));
        onNotify('Added quick debrief template (browser voice API unavailable).');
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

  const handleFinishCall = () => {
    if (!activeCallAccount) return;
    stopDictation();
    const transcript =
      callDebriefNote.trim() ||
      `Completed ${STAGE_SCRIPTS[activeCallStage].label} call with ${activeCallAccount.decisionMaker} (${activeCallAccount.county} County).`;

    onLogCall(
      {
        accountCrmId: activeCallAccount.crmId,
        company: activeCallAccount.company,
        contact: activeCallAccount.decisionMaker,
        county: activeCallAccount.county,
        trade: activeCallAccount.vertical,
        stage: activeCallStage,
        startedAt: new Date().toISOString(),
        durationSeconds: Math.max(activeCallSec, 15),
        transcript,
        outcome: callOutcome,
        followUpDueAt: Date.now() + 15 * 60 * 1000,
        followUpShared: false,
        mood: activeCallAccount.mood,
        proficiency: activeCallAccount.proficiency,
        sprintSessionId: activeCallSprintId,
      },
      markSlotPendingOnEnd
    );

    onUpdateAccountProfile(activeCallAccount.crmId, {
      stage:
        callOutcome === 'meetingBooked'
          ? 'discovery'
          : activeCallStage,
    });

    setActiveCallAccount(null);
    setSubView('logs');
  };

  const openFollowUpComposer = (log: CallLog) => {
    setShareModalLogId(log.id);
    setShareMood(log.mood);
    setShareProficiency(log.proficiency);
    const acc = accounts.find((a) => a.crmId === log.accountCrmId);
    const generated = buildPersonalizedFollowUp({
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
    setShareTextDraft(generated.body);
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
    setShareTextDraft(generated.body);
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

  return (
    <div className="space-y-5">
      {/* Page Header & Clean Metrics Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Calls &amp; 88-Account Outreach
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Start calling any Central Indiana account to trigger your 30-minute sprint timeline and full-page script.
          </p>
        </div>

        {/* Segmented Sub-View Switcher */}
        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubView('queue')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'queue'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Call Queue ({outreachStats.activeTotal})
          </button>
          <button
            type="button"
            onClick={() => setSubView('logs')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subView === 'logs'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Call Logs &amp; 15m Follow-Ups ({callLogs.length})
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Accounts Worked</div>
          <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100 mt-0.5">
            {outreachStats.started}{' '}
            <span className="text-xs font-normal text-slate-500">/ {outreachStats.activeTotal}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Stages Completed</div>
          <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100 mt-0.5">
            {outreachStats.stagesDone}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {outreachStats.activeTotal * 5}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pre-Build Closed</div>
          <div className="text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-0.5">
            ${outreachStats.preBuildPipeline.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-500">of $22,150</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">15-Min Follow-Ups Due</div>
          <div className="text-xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400 mt-0.5">
            {outreachStats.pendingFollowUps}
          </div>
        </div>
      </div>

      {subView === 'queue' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Search, Filters & 88-Account Queue */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="p-3.5 space-y-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, county, trade, decision maker..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#1B365D] dark:focus:border-blue-400"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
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
                        ? 'bg-[#1B365D] text-white dark:bg-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tier === 'ALL' ? 'All Tiers' : tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                Showing {filteredAccounts.length} of {accounts.length} accounts
              </span>
              <span>Select an account to dial</span>
            </div>

            {/* Scrollable Account Rows */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[620px] overflow-y-auto">
              {filteredAccounts.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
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
                          ? 'bg-[#1B365D]/7 dark:bg-blue-500/12'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            <span className="font-mono-tabular text-slate-400 mr-1.5">
                              #{acc.priority}
                            </span>
                            {acc.company}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {acc.vertical} · {acc.county} Co.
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
                                  ? 'bg-red-200 dark:bg-red-900/50'
                                  : prog.includes(step)
                                    ? 'bg-emerald-600 dark:bg-emerald-400'
                                    : step === prog.length
                                      ? 'bg-[#1B365D] dark:bg-blue-400'
                                      : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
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
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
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

                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                      {selectedAccount.company}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {selectedAccount.vertical} · {selectedAccount.location} ({selectedAccount.county}{' '}
                      County)
                    </p>
                  </div>

                  {/* Primary Action: One-Click Start Call */}
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedAccount.trackKey !== 'X' ? (
                      <button
                        type="button"
                        onClick={() => startLiveCall(selectedAccount)}
                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <PhoneCall className="w-4 h-4" />
                        Start Call &amp; Script
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                        <Ban className="w-4 h-4" /> Out of Territory
                      </span>
                    )}
                  </div>
                </div>

                {/* Contact & Verified Audit Details (Flat hairline divider, no nested cards) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-500 dark:text-slate-400">
                      Decision Maker &amp; Direct Line
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {selectedAccount.decisionMaker}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-slate-600 dark:text-slate-300">
                      <a
                        href={`tel:${selectedAccount.phone.replace(/[^\d+]/g, '')}`}
                        onClick={(e) => {
                          if (selectedAccount.trackKey === 'X') {
                            e.preventDefault();
                            onNotify('Blocked Arizona dial.');
                          }
                        }}
                        className="hover:underline text-[#1B365D] dark:text-blue-400 font-medium"
                      >
                        {selectedAccount.phone}
                      </a>
                      <span aria-hidden="true">·</span>
                      <span className="break-all">{selectedAccount.email}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-slate-500 dark:text-slate-400">
                      Site Audit ({selectedAccount.siteStatus})
                    </div>
                    <div>
                      {selectedAccount.website.startsWith('http') ? (
                        <a
                          href={selectedAccount.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1B365D] dark:text-blue-400 font-medium hover:underline break-all"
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
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {selectedAccount.auditFinding}
                    </p>
                  </div>
                </div>

                {/* Progress Bar & Stage Reset */}
                {selectedAccount.trackKey !== 'X' && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-400">
                        Outreach Playbook Progress
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {selectedProgress.completedStages.length} of 5 stages unlocked
                        </span>
                        {selectedProgress.completedStages.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onResetAccount(selectedAccount.crmId)}
                            className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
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
                <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 rounded-xl p-6 text-center space-y-2">
                  <Ban className="w-7 h-7 text-red-600 dark:text-red-400 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Out of Territory (Avondale, AZ)
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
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
                          className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 opacity-75"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 truncate">
                                {st.title}
                              </div>
                              <div className="text-xs text-slate-400 dark:text-slate-500">
                                Complete Stage {st.idx} to unlock this step.
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400 shrink-0">Locked</span>
                        </div>
                      );
                    }

                    if (isDone) {
                      return (
                        <div
                          key={st.idx}
                          className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {st.title}
                              </span>
                              {selectedProgress.timestamps[st.idx] && (
                                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                                  · {selectedProgress.timestamps[st.idx]}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onReopenStage(selectedAccount.crmId, st.idx)}
                              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 underline cursor-pointer"
                            >
                              Reopen
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                            {selectedProgress.notes[st.idx] || 'Completed playbook step.'}
                          </p>
                        </div>
                      );
                    }

                    // Active unlocked stage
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
                        className="bg-white dark:bg-slate-900 border border-[#1B365D]/40 dark:border-blue-500/50 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#1B365D] dark:text-blue-400">
                              Active Step · {procInfo.offer}
                            </div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                              {st.title}
                            </h3>
                          </div>
                          {st.idx === 2 && (
                            <button
                              type="button"
                              onClick={() => startLiveCall(selectedAccount)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              Dial Now
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {st.action}
                        </p>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="activeStageNoteInput"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Log Completed Work
                          </label>
                          <textarea
                            id="activeStageNoteInput"
                            rows={3}
                            value={stageNoteDraft}
                            onChange={(e) => setStageNoteDraft(e.target.value)}
                            placeholder={st.placeholder}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1B365D] dark:focus:border-blue-400"
                          />
                        </div>

                        {/* Expandable Message Helper (Mood x Proficiency) */}
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                          <button
                            type="button"
                            onClick={() => setShowMessageHelper((v) => !v)}
                            className="text-xs font-semibold text-[#1B365D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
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
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                      selectedAccount.mood === m.id
                                        ? 'bg-[#1B365D] text-white dark:bg-blue-600'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {m.short}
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
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                      selectedAccount.proficiency === p.id
                                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {p.short}
                                  </button>
                                ))}
                              </div>
                              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 leading-relaxed">
                                {draftMsg.body}
                              </pre>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(draftMsg.body, 'Copied personalized outreach message.')
                                }
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Copy Message
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onCompleteStage(selectedAccount.crmId, st.idx, stageNoteDraft.trim());
                            setStageNoteDraft('');
                          }}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1B365D] hover:bg-[#142947] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Unlock className="w-4 h-4" />
                          {st.idx < 4
                            ? `Complete Stage ${st.idx + 1} & Unlock Stage ${st.idx + 2}`
                            : 'Complete Final Upsell Bridge'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Sub-View 2: Call Logs & 15-Minute Post-Call Follow-Ups */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Recent Call Logs &amp; 15-Minute Follow-Up Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every logged call automatically queues a 15-minute personalized follow-up recap.
              </p>
            </div>
          </div>

          {callLogs.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No calls logged yet. Start calling from your 88-account queue to kick off your
                first 30-minute sprint block.
              </p>
              <button
                type="button"
                onClick={() => setSubView('queue')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-semibold cursor-pointer"
              >
                Open Call Queue
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {callLogs.map((log) => {
                const msRemaining = log.followUpDueAt - nowMs;
                const minsLeft = Math.max(0, Math.ceil(msRemaining / 60000));
                const isDueNow = msRemaining <= 0;

                return (
                  <div
                    key={log.id}
                    className="p-5 flex flex-col md:flex-row md:items-start md:justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                          {log.company}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{log.contact}</span>
                        <span aria-hidden="true">·</span>
                        <span>{log.county} Co.</span>
                        <span aria-hidden="true">·</span>
                        <span>{STAGE_SCRIPTS[log.stage].label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{formatDuration(log.durationSeconds)}</span>
                        {log.sprintSessionId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{log.sprintSessionId} Block</span>
                          </>
                        )}
                      </div>

                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {log.transcript}
                      </p>

                      <div className="flex items-center gap-3 text-xs pt-0.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          Outcome:{' '}
                          <strong className="text-slate-800 dark:text-slate-200 capitalize">
                            {log.outcome.replace(/([A-Z])/g, ' $1')}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          /
                        </span>
                        {log.followUpShared ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Follow-up shared
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1 tabular-nums">
                            <Bell className="w-3.5 h-3.5" />
                            {isDueNow
                              ? '15-min follow-up ready to send'
                              : `Follow-up due in ${minsLeft}m`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openFollowUpComposer(log)}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1B365D] hover:bg-[#142947] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {log.followUpShared ? 'Review Follow-Up' : 'Compose 15m Follow-Up'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full-Page Live Call & Stage Script Modal */}
      {activeCallAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live Call Script"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
        >
          <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            {/* Top Live Call Header with BOTH Call Clock & 30-Min Sprint Remaining */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                  Call {formatDuration(activeCallSec)}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  /
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] dark:text-blue-400 font-mono-tabular">
                  <Clock className="w-3.5 h-3.5" />
                  30m Block Left:{' '}
                  {formatDuration(
                    Math.max(0, activeSprint.durationSeconds - activeSprint.elapsedSeconds)
                  )}
                </span>
              </div>

              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {activeCallAccount.company} · {activeCallAccount.phone}
              </div>

              <button
                type="button"
                onClick={handleFinishCall}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End &amp; Log Call
              </button>
            </div>

            {/* Stage Selector Bar */}
            <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(Object.keys(STAGE_SCRIPTS) as SalesStage[]).map((stageKey) => (
                <button
                  key={stageKey}
                  type="button"
                  onClick={() => {
                    setActiveCallStage(stageKey);
                    setCheckedPoints({});
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCallStage === stageKey
                      ? 'bg-[#1B365D] text-white dark:bg-blue-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {STAGE_SCRIPTS[stageKey].label}
                </button>
              ))}
            </div>

            {/* Scrollable Script Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Opening Hook */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#1B365D] dark:text-blue-400">
                  Opening Hook
                </div>
                <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  {fillScript(STAGE_SCRIPTS[activeCallStage].hook, activeCallAccount)}
                </p>
              </div>

              {/* Talking Points Checklist */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Key Talking Points
                </div>
                <ul className="space-y-2">
                  {STAGE_SCRIPTS[activeCallStage].points.map((pt, idx) => (
                    <li key={idx}>
                      <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(checkedPoints[idx])}
                          onChange={(e) =>
                            setCheckedPoints((prev) => ({ ...prev, [idx]: e.target.checked }))
                          }
                          className="mt-1 h-4 w-4 rounded accent-[#1B365D]"
                        />
                        <span
                          className={
                            checkedPoints[idx] ? 'line-through text-slate-400 dark:text-slate-500' : ''
                          }
                        >
                          {fillScript(pt, activeCallAccount)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Objection Handlers */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Objection Handlers
                </div>
                <div className="space-y-2">
                  {STAGE_SCRIPTS[activeCallStage].objections.map((obj, idx) => (
                    <details
                      key={idx}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm"
                    >
                      <summary className="font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
                        {fillScript(obj.q, activeCallAccount)}
                      </summary>
                      <p className="text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                        {fillScript(obj.a, activeCallAccount)}
                      </p>
                    </details>
                  ))}
                </div>
              </div>

              {/* Next-Step CTA */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Next-Step Call to Action
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {fillScript(STAGE_SCRIPTS[activeCallStage].cta, activeCallAccount)}
                </p>
              </div>

              {/* Live Debrief Notes & Outcome */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="callDebriefTextarea"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Call Debrief / Transcript Note (Feeds 15-Min Follow-Up)
                  </label>
                  <button
                    type="button"
                    onClick={toggleCallDictation}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isDictating
                        ? 'bg-red-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isDictating ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" /> Stop Voice Dictation
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" /> Dictate Debrief
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  id="callDebriefTextarea"
                  rows={3}
                  value={callDebriefNote}
                  onChange={(e) => setCallDebriefNote(e.target.value)}
                  placeholder="Record key takeaways, job size, objections, or next meeting time..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1B365D] dark:focus:border-blue-400"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['connected', 'Connected'],
                        ['meetingBooked', 'Meeting Booked'],
                        ['callback', 'Callback'],
                        ['voicemail', 'Voicemail'],
                        ['notInterested', 'Not Interested'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCallOutcome(key)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                          callOutcome === key
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markSlotPendingOnEnd}
                      onChange={(e) => setMarkSlotPendingOnEnd(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#1B365D]"
                    />
                    <span>Hold {activeCallAccount.county} Co. slot as Pending</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  stopDictation();
                  setActiveCallAccount(null);
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel Without Logging
              </button>
              <button
                type="button"
                onClick={handleFinishCall}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#1B365D] hover:bg-[#142947] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                Log Call &amp; Queue 15-Min Follow-Up
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 15-Minute Post-Call Personalized Follow-Up Modal */}
      {shareModalLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="15-Minute Post-Call Follow-Up"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  15-Minute Follow-Up Composer
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {shareModalLog.company} · {shareModalLog.contact} · Zero em dashes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalLogId(null)}
                aria-label="Close composer"
                className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Client Mood / Urgency
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => regenerateShareDraft(shareModalLog, m.id, shareProficiency)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                        shareMood === m.id
                          ? 'bg-[#1B365D] text-white dark:bg-blue-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Work / Tech Proficiency
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROFICIENCY_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => regenerateShareDraft(shareModalLog, shareMood, p.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                        shareProficiency === p.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="followUpMessageBox"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Editable Follow-Up Message
                </label>
                <textarea
                  id="followUpMessageBox"
                  rows={8}
                  value={shareTextDraft}
                  onChange={(e) => setShareTextDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 leading-relaxed outline-none focus:border-[#1B365D] dark:focus:border-blue-400"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    `${shareModalLog.county} County ${shareModalLog.trade} Next Steps`
                  )}&body=${encodeURIComponent(shareTextDraft)}`}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open in Mail
                </a>

                <button
                  type="button"
                  onClick={async () => {
                    await copyText(shareTextDraft, 'Follow-up copied and marked shared.');
                    onMarkFollowUpShared(shareModalLog.id, shareMood, shareProficiency);
                    setShareModalLogId(null);
                  }}
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#1B365D] hover:bg-[#142947] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Copy &amp; Mark Shared
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
