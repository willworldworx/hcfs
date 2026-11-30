import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquareQuote,
  PhoneCall,
  ShieldCheck,
  Voicemail,
} from 'lucide-react';
import type { AuditedAccount, SalesStage } from '../types';
import { STAGE_SCRIPTS } from '../data/scriptsAndSeeds';
import {
  buildContextAwareCallScript,
  formatScriptForClipboard,
} from '../data/callingScriptEngine';

interface CallingScriptHelperProps {
  account: AuditedAccount;
  stage: SalesStage;
  latestCaptureMinutes: number;
  mode: 'desk' | 'live';
  checkedPoints?: Record<string, boolean>;
  onTogglePoint?: (pointId: string) => void;
  onSelectStage: (stage: SalesStage) => void;
  onStartCallWithStage?: (stage: SalesStage) => void;
  onCopyFeedback: (message: string) => void;
}

type DeskSectionTab = 'script' | 'industry' | 'objections' | 'voicemail';

const STAGE_KEYS = Object.keys(STAGE_SCRIPTS) as SalesStage[];

export const CallingScriptHelper: React.FC<CallingScriptHelperProps> = ({
  account,
  stage,
  latestCaptureMinutes,
  mode,
  checkedPoints = {},
  onTogglePoint,
  onSelectStage,
  onStartCallWithStage,
  onCopyFeedback,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<DeskSectionTab>('script');
  const [showVoicemailInLive, setShowVoicemailInLive] = useState(false);
  const [localChecked, setLocalChecked] = useState<Record<string, boolean>>({});

  const script = useMemo(
    () =>
      buildContextAwareCallScript({
        account,
        stage,
        latestCaptureMinutes,
      }),
    [account, stage, latestCaptureMinutes]
  );

  const pointKey = (pointId: string) =>
    mode === 'live' ? pointId : `${account.crmId}:${stage}:${pointId}`;

  const isPointChecked = (pointId: string) =>
    Boolean(
      mode === 'live'
        ? checkedPoints[pointId]
        : localChecked[pointKey(pointId)]
    );

  const handleToggle = (pointId: string) => {
    if (mode === 'live' && onTogglePoint) {
      onTogglePoint(pointId);
    } else {
      const k = pointKey(pointId);
      setLocalChecked((prev) => ({ ...prev, [k]: !prev[k] }));
    }
  };

  const completedCount = script.talkingPoints.filter((pt) =>
    isPointChecked(pt.id)
  ).length;

  const copyToClipboard = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopyFeedback(msg);
    } catch {
      onCopyFeedback(msg);
    }
  };

  if (account.trackKey === 'X') {
    return null;
  }

  // LIVE CALL MODE: Streamlined high-contrast speaking layout inside Live Call Modal
  if (mode === 'live') {
    return (
      <div className="space-y-5">
        {/* Auto-Matched Context Bar */}
        <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/60 dark:bg-[#141414] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-neutral-700 dark:text-zinc-300">
              <span className="font-semibold text-[#B91C1C] dark:text-white dark:font-mono-tabular">
                {script.industry.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-neutral-600 dark:text-zinc-400">
                {script.estimatedCallLength}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-neutral-600 dark:text-zinc-400">
                {script.trackLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowVoicemailInLive((v) => !v)}
                className={`px-2.5 py-1 rounded-md dark:rounded-xs text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  showVoicemailInLive
                    ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                    : 'bg-white dark:bg-[#0B0B0B] border border-neutral-300 dark:border-zinc-700 text-neutral-700 dark:text-zinc-200 hover:border-[#B91C1C] dark:hover:border-white'
                }`}
              >
                <Voicemail className="w-3 h-3" />
                {showVoicemailInLive ? 'Hide Voicemail' : 'Voicemail Drop'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(
                    formatScriptForClipboard(script, account),
                    'Full context-aware script copied.'
                  )
                }
                className="px-2.5 py-1 rounded-md dark:rounded-xs bg-white dark:bg-[#0B0B0B] border border-neutral-300 dark:border-zinc-700 text-[11px] font-semibold text-neutral-700 dark:text-zinc-200 hover:border-[#B91C1C] dark:hover:border-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
            </div>
          </div>

          <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
            <span className="font-semibold text-neutral-900 dark:text-white">
              Tone &amp; Pacing ({script.pacingCue.moodLabel} / {script.pacingCue.proficiencyLabel}):
            </span>{' '}
            {script.pacingCue.guidance}
          </p>
        </div>

        {/* Optional Quick Voicemail Drop Card */}
        {showVoicemailInLive && (
          <div className="rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 bg-neutral-50 dark:bg-[#0E0E0E] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900 dark:text-white dark:font-mono-tabular">
                20-Second Voicemail Drop (Read Calmly)
              </span>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(script.voicemailScript, 'Voicemail script copied.')
                }
                className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy Voicemail
              </button>
            </div>
            <p className="text-sm text-neutral-800 dark:text-zinc-200 leading-relaxed">
              “{script.voicemailScript}”
            </p>
          </div>
        )}

        {/* Opening Hook + Industry Bridge */}
        <div className="rounded-xl dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-white dark:bg-[#0E0E0E] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#B91C1C] dark:text-zinc-300 dark:font-mono-tabular">
              Opening Hook · {script.stageLabel}
            </span>
            <span className="text-neutral-500 dark:text-zinc-400">
              Buyers: {script.industry.buyerTitles}
            </span>
          </div>
          <p className="text-base sm:text-lg font-medium text-neutral-900 dark:text-white leading-relaxed">
            “{script.openingHook}”
          </p>
          <div className="pt-2.5 border-t border-neutral-200 dark:border-zinc-800 space-y-1">
            <div className="text-xs font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
              Industry Value Bridge ({account.vertical})
            </div>
            <p className="text-sm text-neutral-700 dark:text-zinc-300 leading-relaxed">
              “{script.industryBridge}”
            </p>
          </div>
        </div>

        {/* Verified Audit Context */}
        <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0E0E0E] p-3.5 text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-neutral-900 dark:text-white dark:font-mono-tabular">
              Verified Site Audit ({account.county} County · {account.vertical})
            </span>
            <span className="font-mono-tabular text-neutral-500 dark:text-zinc-400">
              Typical Bid: {script.industry.typicalBidRange}
            </span>
          </div>
          <p className="text-neutral-700 dark:text-zinc-300 leading-relaxed">
            {script.auditContext}
          </p>
        </div>

        {/* Interactive Talking Points Checklist */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
              Key Talking Points
            </span>
            <span className="font-mono-tabular text-neutral-500 dark:text-zinc-400">
              {completedCount} / {script.talkingPoints.length} covered
            </span>
          </div>
          <div className="space-y-2">
            {script.talkingPoints.map((pt) => {
              const done = isPointChecked(pt.id);
              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => handleToggle(pt.id)}
                  className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg dark:rounded-xs border transition-colors cursor-pointer ${
                    done
                      ? 'border-emerald-300 dark:border-zinc-700 bg-emerald-50/60 dark:bg-[#141414] text-neutral-500 dark:text-zinc-500 line-through'
                      : 'border-neutral-200 dark:border-zinc-800 hover:bg-neutral-50 dark:hover:bg-[#141414] text-neutral-800 dark:text-zinc-200'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded dark:rounded-none border flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-white dark:border-white dark:text-black'
                        : 'border-neutral-400 dark:border-zinc-600'
                    }`}
                  >
                    {done && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-xs sm:text-sm leading-relaxed flex-1">
                    {pt.source !== 'stage' && (
                      <span className="font-semibold text-[#B91C1C] dark:text-white mr-1.5">
                        {pt.source === 'industry' ? '[Trade Cue]' : '[Track Cue]'}
                      </span>
                    )}
                    {pt.text}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Industry Discovery Questions */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
            Industry Discovery Questions ({script.industry.label})
          </div>
          <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 dark:bg-[#0E0E0E] divide-y divide-neutral-100 dark:divide-zinc-800/80">
            {script.discoveryQuestions.map((q, idx) => (
              <div key={idx} className="px-3.5 py-2.5 text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                <span className="font-mono-tabular font-semibold text-[#B91C1C] dark:text-white mr-2">
                  0{idx + 1}.
                </span>
                {q}
              </div>
            ))}
          </div>
        </div>

        {/* Objection Rebuttals (Industry + Stage) */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
            Objection Responses (Industry &amp; Stage)
          </div>
          <div className="space-y-2.5">
            {script.objections.map((obj, idx) => (
              <div
                key={idx}
                className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 dark:bg-[#0E0E0E] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-neutral-900 dark:text-white">
                    “{obj.q}”
                  </span>
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-zinc-400 shrink-0">
                    {obj.source === 'industry' ? script.industry.label : script.stageLabel}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 dark:text-zinc-300 leading-relaxed">
                  {obj.a}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Closing Call-To-Action & Brand Voice Check */}
        <div className="rounded-lg dark:rounded-xs bg-emerald-50/70 dark:bg-[#141414] border border-emerald-200 dark:border-zinc-700 p-3.5 space-y-2 text-xs">
          <div>
            <span className="font-bold text-emerald-800 dark:text-white dark:font-mono-tabular">
              Closing Call-To-Action:{' '}
            </span>
            <span className="text-emerald-950 dark:text-zinc-200">
              {script.closingCta}
            </span>
          </div>
          <div className="pt-2 border-t border-emerald-200/70 dark:border-zinc-800 text-[11px] text-neutral-600 dark:text-zinc-400 flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white shrink-0 mt-0.5" />
            <span>
              <strong className="text-neutral-800 dark:text-zinc-200">Brand Voice:</strong>{' '}
              {script.brandVoiceGuardrails[0]}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // DESK MODE: Context-Aware Pre-Call Calling Script Helper inside CallsWorkspace Queue View
  return (
    <section
      aria-label="Automated Calling Script Helper"
      className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-5 py-4 border-b border-red-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-white dark:font-mono-tabular">
              <MessageSquareQuote className="w-3.5 h-3.5" />
              Automated Calling Script Helper
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-neutral-700 dark:text-zinc-300 font-medium">
              {script.industry.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{script.estimatedCallLength}</span>
          </div>
          <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
            {script.stageLabel} Script for {account.company}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              void copyToClipboard(
                formatScriptForClipboard(script, account),
                `Copied ${script.stageLabel} script for ${account.company}.`
              )
            }
            className="min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Script
          </button>
          {onStartCallWithStage && (
            <button
              type="button"
              onClick={() => onStartCallWithStage(stage)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Dial with Script
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse script helper' : 'Expand script helper'}
            className="w-9 h-9 rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 text-neutral-500 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-[#171717] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-5 space-y-4">
          {/* Controls Row: Account Stage Selector + Content Section Tabs */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {STAGE_KEYS.map((stKey) => (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => onSelectStage(stKey)}
                  className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    stage === stKey
                      ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-[#141414] text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {STAGE_SCRIPTS[stKey].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-zinc-800/80">
              <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs overflow-x-auto no-scrollbar max-w-full">
                {(
                  [
                    ['script', 'Spoken Script'],
                    ['industry', 'Industry Cues'],
                    ['objections', `Objections (${script.objections.length})`],
                    ['voicemail', 'Voicemail & Voice'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    className={`px-3 py-1 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      activeTab === tabKey
                        ? 'bg-white dark:bg-white text-neutral-900 dark:text-black shadow-xs'
                        : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-neutral-500 dark:text-zinc-400 flex items-center gap-1.5">
                <span>Pacing: {script.pacingCue.moodLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{script.pacingCue.proficiencyLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {completedCount}/{script.talkingPoints.length} checked
                </span>
              </div>
            </div>
          </div>

          {/* Tone & Pacing Strip */}
          <div className="rounded-lg dark:rounded-xs bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-zinc-800 px-3.5 py-2.5 text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
            <span className="font-semibold text-neutral-900 dark:text-white">
              Delivery Guidance:
            </span>{' '}
            {script.pacingCue.guidance}
          </div>

          {/* Tab 1: Spoken Script */}
          {activeTab === 'script' && (
            <div className="space-y-4">
              <div className="rounded-lg dark:rounded-xs border border-red-100 dark:border-zinc-700 bg-red-50/40 dark:bg-[#0B0B0B] p-4 space-y-3">
                <div className="text-xs font-semibold text-[#B91C1C] dark:text-zinc-300 dark:font-mono-tabular">
                  01. Opening Hook (Read Naturally)
                </div>
                <p className="text-sm sm:text-base font-medium text-neutral-900 dark:text-white leading-relaxed">
                  “{script.openingHook}”
                </p>
                <div className="pt-2.5 border-t border-red-100 dark:border-zinc-800 space-y-1">
                  <div className="text-xs font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    02. {script.industry.label} Value Bridge
                  </div>
                  <p className="text-sm text-neutral-700 dark:text-zinc-300 leading-relaxed">
                    “{script.industryBridge}”
                  </p>
                </div>
              </div>

              {/* Checkable Talking Points */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-neutral-600 dark:text-zinc-400 dark:font-mono-tabular">
                  03. Stage &amp; Trade Talking Points
                </div>
                <div className="space-y-1.5">
                  {script.talkingPoints.map((pt) => {
                    const done = isPointChecked(pt.id);
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => handleToggle(pt.id)}
                        className={`w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg dark:rounded-xs border transition-colors cursor-pointer ${
                          done
                            ? 'border-emerald-200 dark:border-zinc-700 bg-emerald-50/50 dark:bg-[#141414] text-neutral-500 dark:text-zinc-500 line-through'
                            : 'border-neutral-200 dark:border-zinc-800 hover:bg-neutral-50 dark:hover:bg-[#141414] text-neutral-800 dark:text-zinc-200'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded dark:rounded-none border flex items-center justify-center shrink-0 ${
                            done
                              ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-white dark:border-white dark:text-black'
                              : 'border-neutral-400 dark:border-zinc-600'
                          }`}
                        >
                          {done && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs leading-relaxed">
                          {pt.source !== 'stage' && (
                            <span className="font-semibold text-[#B91C1C] dark:text-white mr-1.5">
                              {pt.source === 'industry' ? '[Trade]' : '[Track]'}
                            </span>
                          )}
                          {pt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Closing CTA */}
              <div className="rounded-lg dark:rounded-xs border border-emerald-200 dark:border-zinc-700 bg-emerald-50/60 dark:bg-[#141414] px-4 py-3 text-xs leading-relaxed">
                <span className="font-bold text-emerald-800 dark:text-white dark:font-mono-tabular">
                  04. Closing Call-To-Action:{' '}
                </span>
                <span className="text-emerald-950 dark:text-zinc-200">
                  {script.closingCta}
                </span>
              </div>
            </div>
          )}

          {/* Tab 2: Industry Cues & Discovery Questions */}
          {activeTab === 'industry' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3 space-y-1">
                  <div className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Target Commercial Buyers
                  </div>
                  <div className="text-neutral-900 dark:text-white leading-relaxed capitalize">
                    {script.industry.buyerTitles}
                  </div>
                </div>
                <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3 space-y-1">
                  <div className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Typical Commercial Scope
                  </div>
                  <div className="text-neutral-900 dark:text-white leading-relaxed">
                    {script.industry.commercialWorkExamples}
                  </div>
                </div>
                <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3 space-y-1">
                  <div className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Reference Bid Benchmark
                  </div>
                  <div className="font-mono-tabular font-semibold text-neutral-900 dark:text-white">
                    {script.industry.typicalBidRange}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
                  Tailored Discovery Questions for {account.vertical}
                </div>
                <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 divide-y divide-neutral-100 dark:divide-zinc-800">
                  {script.discoveryQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 text-xs sm:text-sm text-neutral-800 dark:text-zinc-200 leading-relaxed"
                    >
                      <span className="font-mono-tabular font-semibold text-[#B91C1C] dark:text-white mr-2">
                        0{idx + 1}.
                      </span>
                      {q}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Stage & Industry Objection Rebuttals */}
          {activeTab === 'objections' && (
            <div className="space-y-2.5">
              {script.objections.map((obj, idx) => (
                <div
                  key={idx}
                  className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0B0B0B] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-neutral-900 dark:text-white">
                      “{obj.q}”
                    </span>
                    <span className="text-[11px] font-medium text-[#B91C1C] dark:text-zinc-400 dark:font-mono-tabular">
                      {obj.source === 'industry' ? 'Industry Specific' : script.stageLabel}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-700 dark:text-zinc-300 leading-relaxed">
                    {obj.a}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Tab 4: Voicemail Drop & Brand Voice Standards */}
          {activeTab === 'voicemail' && (
            <div className="space-y-4">
              <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-white inline-flex items-center gap-1.5 dark:font-mono-tabular">
                    <Voicemail className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white" />
                    20-Second Voicemail Drop
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        script.voicemailScript,
                        'Voicemail script copied.'
                      )
                    }
                    className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy Voicemail
                  </button>
                </div>
                <p className="text-sm text-neutral-800 dark:text-zinc-200 leading-relaxed">
                  “{script.voicemailScript}”
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 inline-flex items-center gap-1.5 dark:font-mono-tabular">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white" />
                  Heritage Commercial Partners Brand Voice Standards
                </div>
                <ul className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 divide-y divide-neutral-100 dark:divide-zinc-800 text-xs text-neutral-700 dark:text-zinc-300">
                  {script.brandVoiceGuardrails.map((rule, idx) => (
                    <li key={idx} className="px-3.5 py-2.5 leading-relaxed">
                      <span className="font-mono-tabular font-semibold text-[#B91C1C] dark:text-white mr-2">
                        0{idx + 1}.
                      </span>
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
