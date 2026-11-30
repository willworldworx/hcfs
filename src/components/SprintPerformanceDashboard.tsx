import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Calendar, PhoneCall, TrendingUp } from 'lucide-react';
import type { CallLog, CallSprintBlock } from '../types';

interface SprintPerformanceDashboardProps {
  callLogs: CallLog[];
  sprints: CallSprintBlock[];
  darkMode: boolean;
  onJumpToQueue: () => void;
}

type DayWindow = 7 | 14 | 30;
type BlockFilter = 'all' | 'morning' | 'afternoon';
type ComparisonMode = 'blocks' | 'outcomes';

interface DailySprintPoint {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  sessions: number;
  dials: number;
  connected: number;
  meetings: number;
  voicemails: number;
  callbacks: number;
  notInterested: number;
  avgDialsPerSession: number;
  connectionRate: number;
  meetingConversionRate: number;
  connectedToMeetingRate: number;
  totalDurationSec: number;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatFullDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatMMSS(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function resolveLogBlock(log: CallLog): 'morning' | 'afternoon' {
  if (log.sprintSessionId === 'morning' || log.sprintSessionId === 'afternoon') {
    return log.sprintSessionId;
  }
  const parsed = new Date(log.startedAt);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.getHours() < 12 ? 'morning' : 'afternoon';
  }
  return 'morning';
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: DailySprintPoint;
}

interface CustomChartTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  mode: 'volume' | 'rates' | 'blocks' | 'outcomes';
}

const CustomChartTooltip: React.FC<CustomChartTooltipProps> = ({
  active,
  payload,
  label,
  mode,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  const dayPoint = payload[0]?.payload;

  return (
    <div className="bg-white dark:bg-[#090909] border border-red-200 dark:border-zinc-600 rounded-lg dark:rounded-xs px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[180px]">
      <div className="font-semibold text-neutral-900 dark:text-white dark:font-mono-tabular border-b border-neutral-100 dark:border-zinc-800 pb-1">
        {mode === 'volume' || mode === 'rates'
          ? dayPoint?.fullLabel || label
          : label}
      </div>

      {mode === 'volume' && dayPoint && (
        <div className="space-y-1 font-mono-tabular">
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">Dials</span>
            <span className="font-bold text-neutral-900 dark:text-white">
              {dayPoint.dials}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">Connected</span>
            <span className="font-bold text-neutral-900 dark:text-white">
              {dayPoint.connected}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">Meetings</span>
            <span className="font-bold text-emerald-700 dark:text-white">
              {dayPoint.meetings}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-neutral-100 dark:border-zinc-800">
            <span className="text-neutral-600 dark:text-zinc-400">
              Sessions Worked
            </span>
            <span className="font-semibold text-neutral-800 dark:text-zinc-200">
              {dayPoint.sessions}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#B91C1C] dark:text-zinc-200 font-semibold">
              Avg Dials / Session
            </span>
            <span className="font-bold text-[#B91C1C] dark:text-white">
              {dayPoint.avgDialsPerSession.toFixed(1)}
            </span>
          </div>
        </div>
      )}

      {mode === 'rates' && dayPoint && (
        <div className="space-y-1 font-mono-tabular">
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">
              Connection Rate
            </span>
            <span className="font-bold text-[#B91C1C] dark:text-white">
              {dayPoint.connectionRate.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">
              Meeting Conv. (All Dials)
            </span>
            <span className="font-bold text-emerald-700 dark:text-zinc-200">
              {dayPoint.meetingConversionRate.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-neutral-600 dark:text-zinc-400">
              Meeting / Connected
            </span>
            <span className="font-semibold text-neutral-800 dark:text-zinc-300">
              {dayPoint.connectedToMeetingRate.toFixed(1)}%
            </span>
          </div>
          <div className="pt-1 border-t border-neutral-100 dark:border-zinc-800 text-[11px] text-neutral-500 dark:text-zinc-400">
            {dayPoint.dials} dials · {dayPoint.connected} connected ·{' '}
            {dayPoint.meetings} booked
          </div>
        </div>
      )}

      {(mode === 'blocks' || mode === 'outcomes') && (
        <div className="space-y-1 font-mono-tabular">
          {payload.map((entry, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="text-neutral-600 dark:text-zinc-400">
                {entry.name}
              </span>
              <span className="font-bold text-neutral-900 dark:text-white">
                {typeof entry.value === 'number'
                  ? mode === 'blocks' &&
                    (entry.dataKey === 'connectionRate' ||
                      entry.dataKey === 'meetingRate')
                    ? `${entry.value.toFixed(1)}%`
                    : entry.value
                  : entry.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SprintPerformanceDashboard: React.FC<
  SprintPerformanceDashboardProps
> = ({ callLogs, sprints, darkMode, onJumpToQueue }) => {
  const [dayWindow, setDayWindow] = useState<DayWindow>(30);
  const [blockFilter, setBlockFilter] = useState<BlockFilter>('all');
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('blocks');

  // Dual-theme chart palette: White & Crimson Red (Light) vs Monochrome Black & White Mechanical (Dark)
  const palette = useMemo(
    () =>
      darkMode
        ? {
            grid: '#27272A',
            axis: '#71717A',
            dialsBar: '#52525B',
            connectedBar: '#D4D4D8',
            avgLine: '#FFFFFF',
            connectAreaStroke: '#FFFFFF',
            connectAreaFill: '#FFFFFF',
            meetingLine: '#A1A1AA',
            refLine: '#52525B',
            amBar: '#FFFFFF',
            pmBar: '#71717A',
            outcomeBar: '#E4E4E7',
          }
        : {
            grid: '#EFECEB',
            axis: '#737373',
            dialsBar: '#B91C1C',
            connectedBar: '#171717',
            avgLine: '#7F1D1D',
            connectAreaStroke: '#B91C1C',
            connectAreaFill: '#B91C1C',
            meetingLine: '#15803D',
            refLine: '#D4D4D4',
            amBar: '#B91C1C',
            pmBar: '#171717',
            outcomeBar: '#B91C1C',
          },
    [darkMode]
  );

  // Build rolling daily dataset over the selected window (7 / 14 / 30 days)
  const {
    dailySeries,
    summary,
    blockComparisonData,
    outcomesData,
    hasAnyData,
  } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toLocalDateKey(today);

    const dayBuckets = new Map<
      string,
      {
        date: Date;
        blocksWorked: Set<'morning' | 'afternoon'>;
        dials: number;
        connected: number;
        meetings: number;
        voicemails: number;
        callbacks: number;
        notInterested: number;
        totalDurationSec: number;
      }
    >();

    for (let i = dayWindow - 1; i >= 0; i -= 1) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = toLocalDateKey(dt);
      dayBuckets.set(key, {
        date: dt,
        blocksWorked: new Set(),
        dials: 0,
        connected: 0,
        meetings: 0,
        voicemails: 0,
        callbacks: 0,
        notInterested: 0,
        totalDurationSec: 0,
      });
    }

    // Track AM vs PM totals across the selected window (unfiltered by blockFilter for comparison chart)
    const blockTotals: Record<
      'morning' | 'afternoon',
      {
        days: Set<string>;
        dials: number;
        connected: number;
        meetings: number;
      }
    > = {
      morning: { days: new Set(), dials: 0, connected: 0, meetings: 0 },
      afternoon: { days: new Set(), dials: 0, connected: 0, meetings: 0 },
    };

    const filteredLogsInWindow: CallLog[] = [];

    for (const log of callLogs) {
      const parsed = new Date(log.startedAt);
      if (Number.isNaN(parsed.getTime())) continue;
      const key = toLocalDateKey(parsed);
      const bucket = dayBuckets.get(key);
      if (!bucket) continue;

      const block = resolveLogBlock(log);
      const isConnected =
        log.outcome === 'connected' || log.outcome === 'meetingBooked';
      const isMeeting = log.outcome === 'meetingBooked';

      // Accumulate AM/PM block comparison regardless of blockFilter
      blockTotals[block].days.add(key);
      blockTotals[block].dials += 1;
      if (isConnected) blockTotals[block].connected += 1;
      if (isMeeting) blockTotals[block].meetings += 1;

      if (blockFilter !== 'all' && block !== blockFilter) continue;

      filteredLogsInWindow.push(log);
      bucket.blocksWorked.add(block);
      bucket.dials += 1;
      bucket.totalDurationSec += Math.max(0, log.durationSeconds || 0);
      if (isConnected) bucket.connected += 1;
      if (isMeeting) bucket.meetings += 1;
      if (log.outcome === 'voicemail') bucket.voicemails += 1;
      if (log.outcome === 'callback') bucket.callbacks += 1;
      if (log.outcome === 'notInterested') bucket.notInterested += 1;
    }

    // Reconcile today's live sprint blocks so active/completed sessions count accurately even mid-sprint
    const todayBucket = dayBuckets.get(todayKey);
    if (todayBucket) {
      for (const sp of sprints) {
        const hasActivity =
          sp.status === 'running' ||
          sp.status === 'paused' ||
          sp.status === 'completed' ||
          sp.dialsCount > 0;
        if (!hasActivity) continue;

        blockTotals[sp.id].days.add(todayKey);
        if (sp.dialsCount > blockTotals[sp.id].dials) {
          blockTotals[sp.id].dials = sp.dialsCount;
        }
        if (sp.connectedCount > blockTotals[sp.id].connected) {
          blockTotals[sp.id].connected = sp.connectedCount;
        }
        if (sp.meetingsBooked > blockTotals[sp.id].meetings) {
          blockTotals[sp.id].meetings = sp.meetingsBooked;
        }

        if (blockFilter === 'all' || blockFilter === sp.id) {
          todayBucket.blocksWorked.add(sp.id);
        }
      }

      // If today's sprint counters are ahead of logged call rows, reflect the higher real count
      const relevantSprints = sprints.filter(
        (sp) => blockFilter === 'all' || sp.id === blockFilter
      );
      const sprintDialsToday = relevantSprints.reduce(
        (acc, s) => acc + s.dialsCount,
        0
      );
      const sprintConnectedToday = relevantSprints.reduce(
        (acc, s) => acc + s.connectedCount,
        0
      );
      const sprintMeetingsToday = relevantSprints.reduce(
        (acc, s) => acc + s.meetingsBooked,
        0
      );

      if (sprintDialsToday > todayBucket.dials) {
        todayBucket.dials = sprintDialsToday;
      }
      if (sprintConnectedToday > todayBucket.connected) {
        todayBucket.connected = sprintConnectedToday;
      }
      if (sprintMeetingsToday > todayBucket.meetings) {
        todayBucket.meetings = sprintMeetingsToday;
      }
    }

    const series: DailySprintPoint[] = Array.from(dayBuckets.entries()).map(
      ([dateKey, b]) => {
        const sessions = b.blocksWorked.size;
        return {
          dateKey,
          shortLabel: formatShortDate(b.date),
          fullLabel: formatFullDate(b.date),
          sessions,
          dials: b.dials,
          connected: b.connected,
          meetings: b.meetings,
          voicemails: b.voicemails,
          callbacks: b.callbacks,
          notInterested: b.notInterested,
          avgDialsPerSession: sessions > 0 ? round1(b.dials / sessions) : 0,
          connectionRate: b.dials > 0 ? round1((b.connected / b.dials) * 100) : 0,
          meetingConversionRate:
            b.dials > 0 ? round1((b.meetings / b.dials) * 100) : 0,
          connectedToMeetingRate:
            b.connected > 0 ? round1((b.meetings / b.connected) * 100) : 0,
          totalDurationSec: b.totalDurationSec,
        };
      }
    );

    const totalDials = series.reduce((sum, d) => sum + d.dials, 0);
    const totalConnected = series.reduce((sum, d) => sum + d.connected, 0);
    const totalMeetings = series.reduce((sum, d) => sum + d.meetings, 0);
    const totalSessions = series.reduce((sum, d) => sum + d.sessions, 0);
    const activeDays = series.filter((d) => d.dials > 0 || d.sessions > 0).length;
    const totalDuration = series.reduce((sum, d) => sum + d.totalDurationSec, 0);
    const avgCallSec =
      filteredLogsInWindow.length > 0
        ? totalDuration / filteredLogsInWindow.length
        : 0;

    // Follow-up SLA compliance over logged calls in window
    const sentOnTime = filteredLogsInWindow.filter((l) => {
      if (!l.followUpShared) return false;
      if (!l.followUpSentAt) return true;
      const sentMs = Date.parse(l.followUpSentAt);
      return Number.isFinite(sentMs) ? sentMs <= l.followUpDueAt : true;
    }).length;
    const slaRate =
      filteredLogsInWindow.length > 0
        ? round1((sentOnTime / filteredLogsInWindow.length) * 100)
        : 0;

    // Morning vs Afternoon comparison metrics
    const amSessions = blockTotals.morning.days.size;
    const pmSessions = blockTotals.afternoon.days.size;

    const comparison = [
      {
        block: 'Morning (AM)',
        sessions: amSessions,
        avgDials:
          amSessions > 0 ? round1(blockTotals.morning.dials / amSessions) : 0,
        connectionRate:
          blockTotals.morning.dials > 0
            ? round1(
                (blockTotals.morning.connected / blockTotals.morning.dials) * 100
              )
            : 0,
        meetingRate:
          blockTotals.morning.dials > 0
            ? round1(
                (blockTotals.morning.meetings / blockTotals.morning.dials) * 100
              )
            : 0,
      },
      {
        block: 'Afternoon (PM)',
        sessions: pmSessions,
        avgDials:
          pmSessions > 0 ? round1(blockTotals.afternoon.dials / pmSessions) : 0,
        connectionRate:
          blockTotals.afternoon.dials > 0
            ? round1(
                (blockTotals.afternoon.connected /
                  blockTotals.afternoon.dials) *
                  100
              )
            : 0,
        meetingRate:
          blockTotals.afternoon.dials > 0
            ? round1(
                (blockTotals.afternoon.meetings / blockTotals.afternoon.dials) *
                  100
              )
            : 0,
      },
    ];

    const outcomes = [
      {
        outcome: 'Meeting Booked',
        count: series.reduce((s, d) => s + d.meetings, 0),
      },
      {
        outcome: 'Connected',
        count: filteredLogsInWindow.filter((l) => l.outcome === 'connected')
          .length,
      },
      {
        outcome: 'Callback',
        count: series.reduce((s, d) => s + d.callbacks, 0),
      },
      {
        outcome: 'Voicemail',
        count: series.reduce((s, d) => s + d.voicemails, 0),
      },
      {
        outcome: 'Not a Fit',
        count: series.reduce((s, d) => s + d.notInterested, 0),
      },
    ];

    return {
      dailySeries: series,
      summary: {
        totalDials,
        totalConnected,
        totalMeetings,
        totalSessions,
        activeDays,
        avgDialsPerSession:
          totalSessions > 0 ? round1(totalDials / totalSessions) : 0,
        connectionRate:
          totalDials > 0 ? round1((totalConnected / totalDials) * 100) : 0,
        meetingConversionRate:
          totalDials > 0 ? round1((totalMeetings / totalDials) * 100) : 0,
        connectedToMeetingRate:
          totalConnected > 0
            ? round1((totalMeetings / totalConnected) * 100)
            : 0,
        avgCallSec,
        slaRate,
      },
      blockComparisonData: comparison,
      outcomesData: outcomes,
      hasAnyData: totalDials > 0 || totalSessions > 0,
    };
  }, [callLogs, sprints, dayWindow, blockFilter]);

  const xAxisTickInterval = dayWindow === 30 ? 4 : dayWindow === 14 ? 1 : 0;

  return (
    <div className="space-y-5">
      {/* Toolbar: Title, Rolling Window Selector & Sprint Block Filter */}
      <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-white dark:font-mono-tabular">
              <TrendingUp className="w-3.5 h-3.5" />
              Daily Sprint Performance
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {summary.activeDays} active day{summary.activeDays === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {summary.totalSessions} sprint session
              {summary.totalSessions === 1 ? '' : 's'}
            </span>
          </div>
          <h2 className="font-editorial text-lg font-black text-neutral-900 dark:text-white">
            Last {dayWindow} Days Outreach Telemetry
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Rolling Window Control */}
          <div
            role="group"
            aria-label="Date window"
            className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs"
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setDayWindow(days)}
                className={`px-3 py-1 rounded-md dark:rounded-xs text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  dayWindow === days
                    ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                    : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {days}D
              </button>
            ))}
          </div>

          {/* Sprint Block Filter */}
          <div
            role="group"
            aria-label="Sprint block filter"
            className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs"
          >
            {(
              [
                ['all', 'All Blocks'],
                ['morning', 'Morning'],
                ['afternoon', 'Afternoon'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBlockFilter(key)}
                className={`px-3 py-1 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  blockFilter === key
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                    : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty-State Action Banner (Only shown when zero dials recorded in window) */}
      {!hasAnyData && (
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-200 dark:border-zinc-700 rounded-xl dark:rounded-xs p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#B91C1C] dark:text-white" />
              No call sprints logged in the last {dayWindow} days yet
            </div>
            <p className="text-xs text-neutral-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
              As soon as you run a Morning or Afternoon 30-minute call block and log calls from your 88-account queue, daily dials per session, connection rates, and meeting conversion trends will populate automatically across these 30-day charts.
            </p>
          </div>
          <button
            type="button"
            onClick={onJumpToQueue}
            className="min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Start First Sprint Dial
          </button>
        </div>
      )}

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 space-y-1">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Avg Dials / Session
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-neutral-900 dark:text-white">
            {summary.avgDialsPerSession.toFixed(1)}
          </div>
          <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
            {summary.totalDials} dials across {summary.totalSessions} session
            {summary.totalSessions === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 space-y-1">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Connection Rate
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-[#B91C1C] dark:text-white">
            {summary.connectionRate.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
            {summary.totalConnected} connected of {summary.totalDials} dials
          </div>
        </div>

        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 space-y-1">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Meeting Conversion
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-white">
            {summary.meetingConversionRate.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
            {summary.totalMeetings} booked ({summary.connectedToMeetingRate.toFixed(0)}% of connects)
          </div>
        </div>

        <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-4 space-y-1">
          <div className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
            Avg Call &amp; 15m SLA
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-neutral-900 dark:text-white">
            {formatMMSS(summary.avgCallSec)}
          </div>
          <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
            15m Follow-Up SLA: {summary.slaRate.toFixed(0)}%
          </div>
        </div>
      </div>

      {/* Primary Focal Chart: Daily Dials, Connections & Avg Dials per Session */}
      <section className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
              Daily Sprint Volume &amp; Average Dials per Session
            </h3>
            <p className="text-xs text-neutral-500 dark:text-zinc-400">
              Total daily dials and connected calls paired against average dials per 30-minute sprint session.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 inline-block rounded-xs dark:rounded-none"
                style={{ backgroundColor: palette.dialsBar }}
              />
              Dials
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 inline-block rounded-xs dark:rounded-none"
                style={{ backgroundColor: palette.connectedBar }}
              />
              Connected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-4 h-0.5 inline-block"
                style={{ backgroundColor: palette.avgLine }}
              />
              Avg / Session
            </span>
          </div>
        </div>

        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={dailySeries}
              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={palette.grid}
              />
              <XAxis
                dataKey="shortLabel"
                interval={xAxisTickInterval}
                tick={{ fontSize: 11, fill: palette.axis }}
                axisLine={{ stroke: palette.grid }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: palette.axis }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                allowDecimals={true}
                tick={{ fontSize: 11, fill: palette.axis }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomChartTooltip mode="volume" />} />
              <Bar
                yAxisId="left"
                dataKey="dials"
                name="Dials"
                fill={palette.dialsBar}
                radius={darkMode ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                yAxisId="left"
                dataKey="connected"
                name="Connected"
                fill={palette.connectedBar}
                radius={darkMode ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                maxBarSize={24}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgDialsPerSession"
                name="Avg Dials / Session"
                stroke={palette.avgLine}
                strokeWidth={2}
                dot={{ r: 2.5, fill: palette.avgLine, strokeWidth: 0 }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Secondary 2-Column Analytical Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Connection Rate & Meeting Conversion Trends (%) */}
        <section className="lg:col-span-7 bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                Connection Rate &amp; Meeting Conversion Trends
              </h3>
              <p className="text-xs text-neutral-500 dark:text-zinc-400">
                Daily percentage of dials connecting live and converting to booked commercial meetings.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-zinc-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 inline-block"
                  style={{ backgroundColor: palette.connectAreaStroke }}
                />
                Connect %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 inline-block"
                  style={{ backgroundColor: palette.meetingLine }}
                />
                Meeting %
              </span>
            </div>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailySeries}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="connectRateGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={palette.connectAreaFill}
                      stopOpacity={darkMode ? 0.24 : 0.16}
                    />
                    <stop
                      offset="95%"
                      stopColor={palette.connectAreaFill}
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={palette.grid}
                />
                <XAxis
                  dataKey="shortLabel"
                  interval={xAxisTickInterval}
                  tick={{ fontSize: 11, fill: palette.axis }}
                  axisLine={{ stroke: palette.grid }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: palette.axis }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={30}
                  stroke={palette.refLine}
                  strokeDasharray="4 4"
                />
                <Tooltip content={<CustomChartTooltip mode="rates" />} />
                <Area
                  type="monotone"
                  dataKey="connectionRate"
                  name="Connection Rate %"
                  stroke={palette.connectAreaStroke}
                  strokeWidth={2}
                  fill="url(#connectRateGradient)"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="meetingConversionRate"
                  name="Meeting Conversion %"
                  stroke={palette.meetingLine}
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: palette.meetingLine, strokeWidth: 0 }}
                  activeDot={{ r: 4.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right: Morning vs Afternoon Block Comparison / Call Outcomes */}
        <section className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white inline-flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#B91C1C] dark:text-white" />
                {comparisonMode === 'blocks'
                  ? 'Morning vs. Afternoon Blocks'
                  : 'Call Outcome Distribution'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-zinc-400">
                {comparisonMode === 'blocks'
                  ? 'Compare connect & meeting conversion rates across daily windows.'
                  : 'Breakdown of all logged call dispositions in this window.'}
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs">
              <button
                type="button"
                onClick={() => setComparisonMode('blocks')}
                className={`px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  comparisonMode === 'blocks'
                    ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                    : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                AM vs PM
              </button>
              <button
                type="button"
                onClick={() => setComparisonMode('outcomes')}
                className={`px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  comparisonMode === 'outcomes'
                    ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                    : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                Outcomes
              </button>
            </div>
          </div>

          <div className="h-[250px] w-full">
            {comparisonMode === 'blocks' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={blockComparisonData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={palette.grid}
                  />
                  <XAxis
                    dataKey="block"
                    tick={{ fontSize: 11, fill: palette.axis }}
                    axisLine={{ stroke: palette.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: palette.axis }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip mode="blocks" />} />
                  <Bar
                    dataKey="avgDials"
                    name="Avg Dials / Session"
                    fill={palette.dialsBar}
                    radius={darkMode ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="connectionRate"
                    name="Connect Rate %"
                    fill={palette.connectedBar}
                    radius={darkMode ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="meetingRate"
                    name="Meeting Conv. %"
                    fill={palette.meetingLine}
                    radius={darkMode ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={outcomesData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={palette.grid}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: palette.axis }}
                    axisLine={{ stroke: palette.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="outcome"
                    width={96}
                    tick={{ fontSize: 11, fill: palette.axis }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip mode="outcomes" />} />
                  <Bar
                    dataKey="count"
                    name="Calls"
                    fill={palette.outcomeBar}
                    radius={darkMode ? [0, 0, 0, 0] : [0, 3, 3, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
