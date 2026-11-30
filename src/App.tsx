import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  LineChart,
  Map,
  Moon,
  Phone,
  Sun,
  Video,
} from 'lucide-react';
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
  TerritorySlot,
  TerritoryStatus,
  WorkProficiency,
} from './types';
import { INITIAL_ACCOUNTS } from './data/accounts88';
import {
  createInitialCallSprints,
  createInitialTerritorySlots,
} from './data/scriptsAndSeeds';
import { CallsWorkspace } from './components/CallsWorkspace';
import { TerritoriesWorkspace } from './components/TerritoriesWorkspace';
import { CaptureWorkspace } from './components/CaptureWorkspace';
import { RoiIntakeWorkspace } from './components/RoiIntakeWorkspace';
import { PortfolioWorkspace } from './components/PortfolioWorkspace';

const STORAGE_KEY = 'hcp_field_companion_state_v2';

interface PersistedState {
  accounts: AuditedAccount[];
  progressByCrmId: Record<string, AccountProgress>;
  territorySlots: TerritorySlot[];
  callLogs: CallLog[];
  sprints: CallSprintBlock[];
  sprintDate: string;
  issues: ClientIssue[];
  walkthroughs: SiteWalkthrough[];
  roi: ROIConfig;
  darkMode: boolean;
}

function getTodayStamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function createDefaultState(): PersistedState {
  return {
    accounts: INITIAL_ACCOUNTS,
    progressByCrmId: {},
    territorySlots: createInitialTerritorySlots(),
    callLogs: [
      {
        id: 'seed-log-1',
        accountCrmId: '71',
        company: 'Rich Roofing Systems',
        contact: 'David Rich (Leadership)',
        county: 'Marion',
        trade: 'Commercial Roofing',
        stage: 'discovery',
        startedAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
        durationSeconds: 318,
        transcript:
          'Reviewed conflicting Indy addresses and broken submit button on live site. Interested in Marion County commercial roofing exclusivity numbers.',
        outcome: 'connected',
        followUpDueAt: Date.now() - 5 * 60 * 1000,
        followUpShared: false,
        mood: 'skeptical',
        proficiency: 'systemsSavvy',
        sprintSessionId: 'morning',
      },
    ],
    sprints: createInitialCallSprints(),
    sprintDate: getTodayStamp(),
    issues: [
      {
        id: 'seed-issue-1',
        category: 'gbpVisibility',
        headline: 'Google Maps & GBP Visibility Issue: Not showing in top 3 across Hamilton County',
        transcript:
          'We deliver strong commercial work once invited to bid, but property managers in Carmel and Fishers rarely find us on Google Maps.',
        answers: {
          0: 'Not showing in top 3',
          1: 'Yes, full access',
          2: 'No, need onsite capture',
        },
        createdAt: new Date().toISOString(),
      },
    ],
    walkthroughs: [
      {
        id: 'seed-wt-1',
        location: 'Crossroads Commercial Yard & Warehouse (Marion Co.)',
        durationSeconds: 165,
        zones: [
          'Exterior & Signage (00:32)',
          'Main Floor / Work Area (01:14)',
          'Equipment & Focal Points (02:08)',
          'Loading Dock Access (02:45)',
        ],
        complexity: 'detailed',
        estimatedCaptureMinutes: 120,
        fastPanWarnings: 1,
        createdAt: new Date().toISOString(),
      },
    ],
    roi: {
      tier: 'proofPilot',
      avgDealValue: 25000,
      monthlyMeetings: 4,
      closeRatePercent: 25,
      countyCount: 2,
    },
    darkMode: false,
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = createDefaultState();
    const today = getTodayStamp();

    // Reset daily 30-min call sprint blocks cleanly on a new calendar day
    const sprints =
      parsed.sprintDate === today && Array.isArray(parsed.sprints) && parsed.sprints.length === 2
        ? parsed.sprints.map((s) =>
            s.status === 'running' ? { ...s, status: 'paused' as const } : s
          )
        : createInitialCallSprints();

    return {
      accounts:
        Array.isArray(parsed.accounts) && parsed.accounts.length >= 88
          ? parsed.accounts
          : defaults.accounts,
      progressByCrmId: parsed.progressByCrmId ?? defaults.progressByCrmId,
      territorySlots:
        Array.isArray(parsed.territorySlots) && parsed.territorySlots.length === 42
          ? parsed.territorySlots
          : defaults.territorySlots,
      callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : defaults.callLogs,
      sprints,
      sprintDate: today,
      issues: Array.isArray(parsed.issues) ? parsed.issues : defaults.issues,
      walkthroughs: Array.isArray(parsed.walkthroughs)
        ? parsed.walkthroughs
        : defaults.walkthroughs,
      roi: parsed.roi ?? defaults.roi,
      darkMode: Boolean(parsed.darkMode),
    };
  } catch {
    return createDefaultState();
  }
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'calls', label: 'Calls & Sprints', shortLabel: 'Calls', icon: Phone },
  { id: 'territories', label: 'Territories', shortLabel: 'Territories', icon: Map },
  { id: 'capture', label: 'Field Capture', shortLabel: 'Capture', icon: Video },
  { id: 'roi', label: 'ROI & Intake', shortLabel: 'ROI', icon: LineChart },
  { id: 'portfolio', label: 'Portfolio', shortLabel: 'Portfolio', icon: Layers },
];

function fmtMMSS(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const [appState, setAppState] = useState<PersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('calls'); // Calls is FIRST by design
  const [activeSprintId, setActiveSprintId] = useState<'morning' | 'afternoon'>('morning');
  const [callsSearchJump, setCallsSearchJump] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', appState.darkMode);
  }, [appState.darkMode]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch {
      // ignore quota issues
    }
  }, [appState]);

  // Live 1-second ticker for any active 30-minute call sprint block
  const hasRunningSprint = appState.sprints.some((s) => s.status === 'running');
  useEffect(() => {
    if (!hasRunningSprint) return;
    const interval = window.setInterval(() => {
      let finishedLabel: string | null = null;
      setAppState((prev) => {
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
    () => appState.sprints.find((s) => s.status === 'running') ?? null,
    [appState.sprints]
  );

  const latestCaptureMinutes = appState.walkthroughs[0]?.estimatedCaptureMinutes ?? 60;

  // Sprint Controls
  const handleStartSprint = useCallback(
    (id: 'morning' | 'afternoon') => {
      setActiveSprintId(id);
      setAppState((prev) => ({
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
          // Pause the other block if running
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
    setAppState((prev) => ({
      ...prev,
      sprints: prev.sprints.map((b) =>
        b.id === id && b.status === 'running' ? { ...b, status: 'paused' } : b
      ),
    }));
  }, []);

  const handleResetSprint = useCallback(
    (id: 'morning' | 'afternoon') => {
      setAppState((prev) => ({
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
      setAppState((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) =>
          b.id === id
            ? {
                ...b,
                status: 'completed',
                completedAt: new Date().toISOString(),
              }
            : b
        ),
      }));
      if (id === 'morning') {
        setActiveSprintId('afternoon');
        notify('Morning 30-minute block finished. Afternoon block ready when you are.');
      } else {
        notify('Both daily 30-minute call blocks complete.');
      }
    },
    [notify]
  );

  const handleUpdateSprintWindow = useCallback(
    (id: 'morning' | 'afternoon', newWindow: string) => {
      setAppState((prev) => ({
        ...prev,
        sprints: prev.sprints.map((b) =>
          b.id === id ? { ...b, scheduledWindow: newWindow } : b
        ),
      }));
      notify(`Updated call window to ${newWindow}.`);
    },
    [notify]
  );

  // Automatically start the appropriate 30-minute sprint block when user begins calling
  const handleEnsureSprintRunningOnCall = useCallback((): 'morning' | 'afternoon' => {
    const currentlyRunning = appState.sprints.find((s) => s.status === 'running');
    if (currentlyRunning) {
      setActiveSprintId(currentlyRunning.id);
      return currentlyRunning.id;
    }
    const morning = appState.sprints.find((s) => s.id === 'morning');
    const targetId: 'morning' | 'afternoon' =
      morning && morning.status !== 'completed' ? 'morning' : 'afternoon';
    setActiveSprintId(targetId);
    setAppState((prev) => ({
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
      `${
        targetId === 'morning' ? 'Morning' : 'Afternoon'
      } 30-minute call timeline started automatically.`
    );
    return targetId;
  }, [appState.sprints, notify]);

  // Account Playbook Handlers
  const handleCompleteStage = useCallback(
    (crmId: string, stageIdx: number, note: string) => {
      const timeStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setAppState((prev) => {
        const current = prev.progressByCrmId[crmId] ?? {
          completedStages: [],
          notes: {},
          timestamps: {},
        };
        const completedStages = current.completedStages.includes(stageIdx)
          ? current.completedStages
          : [...current.completedStages, stageIdx];
        return {
          ...prev,
          progressByCrmId: {
            ...prev.progressByCrmId,
            [crmId]: {
              completedStages,
              notes: { ...current.notes, [stageIdx]: note || 'Completed playbook step.' },
              timestamps: { ...current.timestamps, [stageIdx]: timeStr },
            },
          },
        };
      });
      notify(
        stageIdx < 4
          ? `Stage ${stageIdx + 1} saved. Stage ${stageIdx + 2} unlocked.`
          : 'All 5 outreach stages completed for this account.'
      );
    },
    [notify]
  );

  const handleReopenStage = useCallback((crmId: string, stageIdx: number) => {
    setAppState((prev) => {
      const current = prev.progressByCrmId[crmId];
      if (!current) return prev;
      return {
        ...prev,
        progressByCrmId: {
          ...prev.progressByCrmId,
          [crmId]: {
            ...current,
            completedStages: current.completedStages.filter((i) => i < stageIdx),
          },
        },
      };
    });
  }, []);

  const handleResetAccount = useCallback(
    (crmId: string) => {
      setAppState((prev) => ({
        ...prev,
        progressByCrmId: {
          ...prev.progressByCrmId,
          [crmId]: { completedStages: [], notes: {}, timestamps: {} },
        },
      }));
      notify('Account progress reset to Stage 1.');
    },
    [notify]
  );

  const handleUpdateAccountProfile = useCallback(
    (
      crmId: string,
      updates: Partial<Pick<AuditedAccount, 'stage' | 'mood' | 'proficiency'>>
    ) => {
      setAppState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.crmId === crmId ? { ...a, ...updates } : a
        ),
      }));
    },
    []
  );

  const handleQuickReserveCountySlot = useCallback(
    (county: string, trade: string, status: TerritoryStatus, company: string) => {
      setAppState((prev) => {
        const idx = prev.territorySlots.findIndex(
          (slot) =>
            slot.county.toLowerCase() === county.toLowerCase() &&
            slot.status === 'open'
        );
        if (idx === -1) return prev;
        const nextSlots = [...prev.territorySlots];
        nextSlots[idx] = {
          ...nextSlots[idx],
          status,
          partnerNotes: `${company} (${trade}) held after call.`,
          updatedAt: new Date().toISOString(),
        };
        return { ...prev, territorySlots: nextSlots };
      });
    },
    []
  );

  const handleLogCall = useCallback(
    (log: Omit<CallLog, 'id'>, alsoMarkCountyPending?: boolean) => {
      const newLog: CallLog = { ...log, id: `call-${Date.now()}` };
      setAppState((prev) => {
        const nextSprints = prev.sprints.map((b) => {
          if (b.id !== (log.sprintSessionId ?? activeSprintId)) return b;
          return {
            ...b,
            dialsCount: b.dialsCount + 1,
            connectedCount:
              b.connectedCount +
              (log.outcome === 'connected' || log.outcome === 'meetingBooked' ? 1 : 0),
            meetingsBooked:
              b.meetingsBooked + (log.outcome === 'meetingBooked' ? 1 : 0),
          };
        });

        let nextSlots = prev.territorySlots;
        if (alsoMarkCountyPending) {
          const matchIdx = prev.territorySlots.findIndex(
            (s) =>
              s.county.toLowerCase() === log.county.toLowerCase() && s.status === 'open'
          );
          if (matchIdx !== -1) {
            nextSlots = [...prev.territorySlots];
            nextSlots[matchIdx] = {
              ...nextSlots[matchIdx],
              status: 'pending',
              partnerNotes: `Pending hold for ${log.company} (${log.trade}) logged during call.`,
              updatedAt: new Date().toISOString(),
            };
          }
        }

        return {
          ...prev,
          callLogs: [newLog, ...prev.callLogs],
          sprints: nextSprints,
          territorySlots: nextSlots,
        };
      });
      notify(
        alsoMarkCountyPending
          ? `Call logged, ${log.county} Co. marked Pending, and 15-min follow-up queued.`
          : 'Call logged and 15-minute follow-up queued.'
      );
    },
    [activeSprintId, notify]
  );

  const handleMarkFollowUpShared = useCallback(
    (logId: string, mood: ClientMood, proficiency: WorkProficiency) => {
      setAppState((prev) => ({
        ...prev,
        callLogs: prev.callLogs.map((l) =>
          l.id === logId ? { ...l, followUpShared: true, mood, proficiency } : l
        ),
      }));
    },
    []
  );

  // Territory Slot Handler
  const handleUpdateTerritorySlot = useCallback(
    (id: string, status: TerritoryStatus, partnerNotes: string) => {
      setAppState((prev) => ({
        ...prev,
        territorySlots: prev.territorySlots.map((slot) =>
          slot.id === id
            ? { ...slot, status, partnerNotes, updatedAt: new Date().toISOString() }
            : slot
        ),
      }));
      notify(`Territory slot updated to ${status}.`);
    },
    [notify]
  );

  // Field Capture Handlers
  const handleAddIssue = useCallback((issue: Omit<ClientIssue, 'id' | 'createdAt'>) => {
    setAppState((prev) => ({
      ...prev,
      issues: [
        { ...issue, id: `issue-${Date.now()}`, createdAt: new Date().toISOString() },
        ...prev.issues,
      ],
    }));
  }, []);

  const handleAnswerIssueQuestion = useCallback(
    (issueId: string, qIdx: number, value: string) => {
      setAppState((prev) => ({
        ...prev,
        issues: prev.issues.map((item) =>
          item.id === issueId
            ? { ...item, answers: { ...item.answers, [qIdx]: value } }
            : item
        ),
      }));
    },
    []
  );

  const handleAddWalkthrough = useCallback(
    (wt: Omit<SiteWalkthrough, 'id' | 'createdAt'>) => {
      setAppState((prev) => ({
        ...prev,
        walkthroughs: [
          { ...wt, id: `wt-${Date.now()}`, createdAt: new Date().toISOString() },
          ...prev.walkthroughs,
        ],
      }));
    },
    []
  );

  const handleApplyDealValueToRoi = useCallback(
    (dealValue: number) => {
      setAppState((prev) => ({
        ...prev,
        roi: { ...prev.roi, avgDealValue: dealValue },
      }));
      setActiveTab('roi');
      notify(`Applied $${dealValue.toLocaleString()} average job value to ROI Calculator.`);
    },
    [notify]
  );

  // ROI & Intake Handlers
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
      setAppState((prev) => ({
        ...prev,
        accounts: [newAcc, ...prev.accounts],
      }));
      if (jumpToCall) {
        setCallsSearchJump(lead.company);
        setActiveTab('calls');
        notify(`${lead.company} added. Ready to dial in Calls.`);
      } else {
        notify(`${lead.company} added to your Calls queue.`);
      }
    },
    [notify]
  );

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
    const custom = appState.accounts.filter((a) => a.isCustomLead);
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
    setAppState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.isCustomLead ? { ...a, exportedToCRM: true } : a
      ),
    }));
    notify(`Exported ${custom.length} field leads to CSV.`);
  }, [appState.accounts, notify]);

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
      ...appState.accounts.map((a) => {
        const p = appState.progressByCrmId[a.crmId];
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
  }, [appState.accounts, appState.progressByCrmId, notify]);

  const customLeads = useMemo(
    () => appState.accounts.filter((a) => a.isCustomLead),
    [appState.accounts]
  );

  const pendingFollowUpCount = useMemo(
    () => appState.callLogs.filter((l) => !l.followUpShared).length,
    [appState.callLogs]
  );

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
      {/* Desktop Left Sidebar Navigation (Calls FIRST, Portfolio LAST) */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col justify-between border-r border-red-100 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-5 sticky top-0 h-screen">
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

          {/* Primary Navigation (Strict Order: Calls -> Territories -> Capture -> ROI -> Portfolio) */}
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
                      ? 'bg-[#B91C1C] text-white dark:bg-red-600'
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
              className="w-full text-left rounded-lg border border-[#B91C1C]/30 dark:border-red-500/40 bg-red-50/70 dark:bg-red-500/10 p-3 space-y-1 cursor-pointer hover:bg-red-50 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[#B91C1C] dark:text-red-300">
                <span>{runningSprint.label}</span>
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono-tabular text-lg font-bold text-neutral-900 dark:text-neutral-100">
                {fmtMMSS(runningSprint.durationSeconds - runningSprint.elapsedSeconds)}
              </div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Return to active call block
              </div>
            </button>
          )}
        </div>

        {/* Sidebar Footer: Appearance Switch */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() =>
              setAppState((prev) => ({ ...prev, darkMode: !prev.darkMode }))
            }
            className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>{appState.darkMode ? 'Light Appearance' : 'Dark Appearance'}</span>
            {appState.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-30 h-12 px-4 bg-white/95 dark:bg-neutral-950/95 backdrop-blur border-b-2 border-[#B91C1C] flex items-center justify-between">
          <span className="font-editorial text-base font-black text-[#B91C1C] dark:text-red-400 whitespace-nowrap">
            Heritage Commercial
          </span>
          <div className="flex items-center gap-2">
            {runningSprint && (
              <button
                type="button"
                onClick={() => setActiveTab('calls')}
                className="font-mono-tabular text-xs font-bold text-[#B91C1C] dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                {fmtMMSS(runningSprint.durationSeconds - runningSprint.elapsedSeconds)}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setAppState((prev) => ({ ...prev, darkMode: !prev.darkMode }))
              }
              aria-label="Toggle color theme"
              className="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
            >
              {appState.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-10">
          {activeTab === 'calls' && (
            <CallsWorkspace
              accounts={appState.accounts}
              progressByCrmId={appState.progressByCrmId}
              callLogs={appState.callLogs}
              sprints={appState.sprints}
              activeSprintId={activeSprintId}
              initialSearchQuery={callsSearchJump}
              latestCaptureMinutes={latestCaptureMinutes}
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
              onMarkFollowUpShared={handleMarkFollowUpShared}
              onUpdateAccountProfile={handleUpdateAccountProfile}
              onNotify={notify}
              onQuickReserveCountySlot={handleQuickReserveCountySlot}
            />
          )}

          {activeTab === 'territories' && (
            <TerritoriesWorkspace
              slots={appState.territorySlots}
              accounts={appState.accounts}
              darkMode={appState.darkMode}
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
              issues={appState.issues}
              walkthroughs={appState.walkthroughs}
              onAddIssue={handleAddIssue}
              onAnswerIssueQuestion={handleAnswerIssueQuestion}
              onAddWalkthrough={handleAddWalkthrough}
              onApplyDealValueToRoi={handleApplyDealValueToRoi}
              onNotify={notify}
            />
          )}

          {activeTab === 'roi' && (
            <RoiIntakeWorkspace
              roi={appState.roi}
              customLeads={customLeads}
              onChangeRoi={(next) => setAppState((prev) => ({ ...prev, roi: next }))}
              onAddProspectLead={handleAddProspectLead}
              onExportProspectsCsv={handleExportProspectsCsv}
              onExportFull88Csv={handleExportFull88Csv}
            />
          )}

          {activeTab === 'portfolio' && <PortfolioWorkspace onNotify={notify} />}
        </main>

        {/* Compact Mobile Bottom Navigation Bar (Strict Order: Calls first, Portfolio last) */}
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                  isActive
                    ? 'text-[#B91C1C] dark:text-red-400 font-bold'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      </div>

      {/* Transient Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 rounded-lg shadow-lg text-xs font-semibold inline-flex items-center gap-2 max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
