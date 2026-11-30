import React, { useState } from 'react';
import {
  Clock,
  Pause,
  Play,
  RotateCcw,
  CheckCircle2,
  CalendarClock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CallSprintBlock } from '../types';
import { SPRINT_TIMELINE_PHASES } from '../data/scriptsAndSeeds';

interface CallSprintBannerProps {
  sprints: CallSprintBlock[];
  activeSprintId: 'morning' | 'afternoon';
  onSelectSprint: (id: 'morning' | 'afternoon') => void;
  onStartSprint: (id: 'morning' | 'afternoon') => void;
  onPauseSprint: (id: 'morning' | 'afternoon') => void;
  onResetSprint: (id: 'morning' | 'afternoon') => void;
  onCompleteSprint: (id: 'morning' | 'afternoon') => void;
  onUpdateWindow: (id: 'morning' | 'afternoon', newWindow: string) => void;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallSprintBanner: React.FC<CallSprintBannerProps> = ({
  sprints,
  activeSprintId,
  onSelectSprint,
  onStartSprint,
  onPauseSprint,
  onResetSprint,
  onCompleteSprint,
  onUpdateWindow,
}) => {
  const [editingWindowId, setEditingWindowId] = useState<'morning' | 'afternoon' | null>(null);
  const [windowDraft, setWindowDraft] = useState('');
  const [timelineExpanded, setTimelineExpanded] = useState(true);

  const activeSprint = sprints.find((s) => s.id === activeSprintId) ?? sprints[0];
  const remainingSec = Math.max(0, activeSprint.durationSeconds - activeSprint.elapsedSeconds);
  const progressPct = Math.min(
    100,
    (activeSprint.elapsedSeconds / activeSprint.durationSeconds) * 100
  );
  const elapsedMin = activeSprint.elapsedSeconds / 60;

  const currentPhaseIndex = SPRINT_TIMELINE_PHASES.findIndex(
    (p) => elapsedMin >= p.startMin && elapsedMin < p.endMin
  );
  const resolvedPhaseIdx =
    activeSprint.status === 'completed'
      ? SPRINT_TIMELINE_PHASES.length - 1
      : currentPhaseIndex === -1
        ? 0
        : currentPhaseIndex;

  const completedBlocks = sprints.filter((s) => s.status === 'completed').length;
  const totalDailyDials = sprints.reduce((sum, s) => sum + s.dialsCount, 0);
  const totalDailyBooked = sprints.reduce((sum, s) => sum + s.meetingsBooked, 0);

  const isStarted = activeSprint.status !== 'idle';

  return (
    <section
      aria-label="Twice-daily 30-minute call timeline"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
    >
      {/* Top Row: Session Switcher + Live Countdown + Controls */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily 30-Minute Call Sprints
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedBlocks} of 2 blocks complete · {totalDailyDials} dials today · {totalDailyBooked} booked
            </span>
          </div>

          {/* Interactive Twice-Daily Block Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {sprints.map((block, idx) => {
              const selected = block.id === activeSprint.id;
              const isEditing = editingWindowId === block.id;

              return (
                <div
                  key={block.id}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    selected
                      ? 'border-[#B91C1C] bg-red-50/70 text-neutral-900 dark:border-red-400 dark:bg-red-500/15 dark:text-neutral-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSprint(block.id)}
                    className="flex items-center gap-2 font-medium whitespace-nowrap cursor-pointer"
                  >
                    <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      0{idx + 1}
                    </span>
                    <span>{block.label}</span>
                    {block.status === 'running' && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Active
                      </span>
                    )}
                    {block.status === 'paused' && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        Paused
                      </span>
                    )}
                    {block.status === 'completed' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>

                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    /
                  </span>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (windowDraft.trim()) {
                          onUpdateWindow(block.id, windowDraft.trim());
                        }
                        setEditingWindowId(null);
                      }}
                      className="inline-flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={windowDraft}
                        onChange={(e) => setWindowDraft(e.target.value)}
                        className="w-36 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-900 dark:text-slate-100 outline-none"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="text-[11px] font-semibold text-[#B91C1C] dark:text-red-400 cursor-pointer px-1"
                      >
                        Save
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWindowId(block.id);
                        setWindowDraft(block.scheduledWindow);
                      }}
                      title="Edit 30-minute call window"
                      className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      <CalendarClock className="w-3 h-3" />
                      {block.scheduledWindow}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Countdown + Primary Action */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-baseline gap-2.5 pr-1">
            <Clock className="w-4 h-4 text-slate-400 self-center" />
            <div>
              <div className="font-mono-tabular text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none">
                {formatMMSS(remainingSec)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {activeSprint.status === 'idle'
                  ? 'Auto-starts on first call'
                  : activeSprint.status === 'completed'
                    ? '30-min block complete'
                    : `${formatMMSS(activeSprint.elapsedSeconds)} elapsed of 30:00`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeSprint.status === 'running' ? (
              <button
                type="button"
                onClick={() => onPauseSprint(activeSprint.id)}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartSprint(activeSprint.id)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                {activeSprint.status === 'paused'
                  ? 'Resume 30-Min Block'
                  : activeSprint.status === 'completed'
                    ? 'Restart Block'
                    : 'Start 30-Min Block'}
              </button>
            )}

            {isStarted && activeSprint.status !== 'completed' && (
              <button
                type="button"
                onClick={() => onCompleteSprint(activeSprint.id)}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 whitespace-nowrap cursor-pointer transition-colors"
              >
                Finish Block
              </button>
            )}

            {isStarted && (
              <button
                type="button"
                onClick={() => onResetSprint(activeSprint.id)}
                title="Reset 30-minute block"
                aria-label="Reset 30-minute block"
                className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setTimelineExpanded((v) => !v)}
              aria-label={timelineExpanded ? 'Collapse timeline' : 'Expand timeline'}
              className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {timelineExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive 30-Minute Timeline Track */}
      {timelineExpanded && (
        <div className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-4 space-y-3.5">
          {/* Progress Bar with Minute Scale */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mb-1.5">
              <span>00m</span>
              <span>05m</span>
              <span>15m</span>
              <span>25m</span>
              <span>30m</span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  activeSprint.status === 'completed'
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : activeSprint.status === 'paused'
                      ? 'bg-amber-500'
                      : 'bg-[#B91C1C] dark:bg-red-500'
                }`}
                style={{ width: `${Math.max(activeSprint.status === 'idle' ? 0 : 1.5, progressPct)}%` }}
              />
              {/* Phase dividers at 5m (16.6%), 15m (50%), 25m (83.3%) */}
              <span className="absolute top-0 bottom-0 left-[16.66%] w-px bg-white/80 dark:bg-slate-900/80" />
              <span className="absolute top-0 bottom-0 left-[50%] w-px bg-white/80 dark:bg-slate-900/80" />
              <span className="absolute top-0 bottom-0 left-[83.33%] w-px bg-white/80 dark:bg-slate-900/80" />
            </div>
          </div>

          {/* 4-Phase 30-Minute Pacing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SPRINT_TIMELINE_PHASES.map((phase, idx) => {
              const isCurrent = isStarted && idx === resolvedPhaseIdx && activeSprint.status !== 'completed';
              const isPast =
                activeSprint.status === 'completed' || (isStarted && elapsedMin >= phase.endMin);

              return (
                <div
                  key={phase.id}
                  className={`rounded-lg border px-3 py-2.5 transition-colors ${
                    isCurrent
                      ? 'border-[#B91C1C] bg-red-50/60 dark:border-red-400 dark:bg-red-500/15'
                      : isPast
                        ? 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isCurrent
                          ? 'text-[#B91C1C] dark:text-red-300'
                          : isPast
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {phase.title}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {isPast ? 'Done' : isCurrent ? 'Now' : 'Queued'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                    {phase.detail}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Compact Block Metrics Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span>
                Block Dials:{' '}
                <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                  {activeSprint.dialsCount}
                </strong>
              </span>
              <span>
                Connected:{' '}
                <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                  {activeSprint.connectedCount}
                </strong>
              </span>
              <span>
                Meetings Booked:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  {activeSprint.meetingsBooked}
                </strong>
              </span>
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {activeSprint.status === 'idle'
                ? 'Dial any account below and this 30-minute sprint starts automatically.'
                : activeSprint.status === 'completed' && activeSprint.id === 'morning'
                  ? 'Morning block finished. Switch to Afternoon Call Block for your second 30-minute session.'
                  : 'Log each call to advance stages and queue 15-minute follow-ups.'}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
