import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileText,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AuditedAccount, CallLog, StructuredCallSummary } from '../types';
import { STAGE_SCRIPTS } from '../data/scriptsAndSeeds';
import { getFirebaseIdToken } from '../lib/firebase';

interface CallLogDetailPanelProps {
  log: CallLog;
  account?: AuditedAccount;
  onUpdateSummary: (logId: string, extractedSummary: string) => Promise<void>;
  onOpenFollowUpComposer: (log: CallLog) => void;
  onClose?: () => void;
  onNotify: (message: string) => void;
}

const MAX_SUMMARY_LENGTH = 1500;

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function stripEmDashes(text: string): string {
  return text.replaceAll('—', ', ').replaceAll('–', '-');
}

/**
 * Parses categorized lines back out of a stored `extractedSummary` string so
 * saved AI summaries render with full Project Interest / Budget Status cards
 * even across page reloads.
 */
function parseStructuredFromSummaryText(raw: string | undefined): StructuredCallSummary | null {
  if (!raw || !raw.trim()) return null;

  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let overview = '';
  let projectInterestLevel = '';
  let projectInterestDetail = '';
  let budgetStatusLabel = '';
  let budgetStatusDetail = '';
  let timelineWindow = '';
  let timelineDetail = '';
  let keyPainPoints: string[] = [];
  let nextSteps: string[] = [];
  let matchedStructuredLines = 0;

  for (const line of lines) {
    const overviewMatch = line.match(/^Overview:\s*(.+)$/i);
    if (overviewMatch) {
      overview = overviewMatch[1].trim();
      matchedStructuredLines += 1;
      continue;
    }

    const piMatch = line.match(/^Project Interest(?:\s*\(([^)]+)\))?:\s*(.+)$/i);
    if (piMatch) {
      projectInterestLevel = (piMatch[1] || 'Noted').trim();
      projectInterestDetail = piMatch[2].trim();
      matchedStructuredLines += 1;
      continue;
    }

    const budgetMatch = line.match(/^Budget Status(?:\s*\(([^)]+)\))?:\s*(.+)$/i);
    if (budgetMatch) {
      budgetStatusLabel = (budgetMatch[1] || 'Noted').trim();
      budgetStatusDetail = budgetMatch[2].trim();
      matchedStructuredLines += 1;
      continue;
    }

    const timelineMatch = line.match(/^Decision Timeline(?:\s*\(([^)]+)\))?:\s*(.+)$/i);
    if (timelineMatch) {
      timelineWindow = (timelineMatch[1] || 'Noted').trim();
      timelineDetail = timelineMatch[2].trim();
      matchedStructuredLines += 1;
      continue;
    }

    const painMatch = line.match(/^Key Pain Points:\s*(.+)$/i);
    if (painMatch) {
      keyPainPoints = painMatch[1]
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      matchedStructuredLines += 1;
      continue;
    }

    const nextMatch = line.match(/^Next Steps:\s*(.+)$/i);
    if (nextMatch) {
      nextSteps = nextMatch[1]
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      matchedStructuredLines += 1;
      continue;
    }
  }

  if (matchedStructuredLines < 2) {
    return null;
  }

  return {
    overview,
    projectInterest: {
      level: projectInterestLevel || 'Not Discussed',
      detail: projectInterestDetail || 'Not explicitly stated in transcript.',
    },
    budgetStatus: {
      status: budgetStatusLabel || 'Not Discussed',
      detail: budgetStatusDetail || 'Not explicitly stated in transcript.',
    },
    decisionTimeline: {
      window: timelineWindow || 'Not Discussed',
      detail: timelineDetail || 'Not explicitly stated in transcript.',
    },
    keyPainPoints,
    nextSteps,
  };
}

function statusEmphasisClass(label: string): string {
  const lower = label.toLowerCase();
  if (
    lower.includes('high') ||
    lower.includes('confirmed') ||
    lower.includes('immediate')
  ) {
    return 'text-emerald-700 dark:text-white font-semibold';
  }
  if (
    lower.includes('moderate') ||
    lower.includes('open') ||
    lower.includes('month') ||
    lower.includes('partner') ||
    lower.includes('callback')
  ) {
    return 'text-[#B91C1C] dark:text-zinc-200 font-semibold';
  }
  if (lower.includes('constrained') || lower.includes('low')) {
    return 'text-amber-700 dark:text-zinc-300 font-semibold';
  }
  return 'text-neutral-500 dark:text-zinc-400 font-medium';
}

export const CallLogDetailPanel: React.FC<CallLogDetailPanelProps> = ({
  log,
  account,
  onUpdateSummary,
  onOpenFollowUpComposer,
  onClose,
  onNotify,
}) => {
  const [summaryDraft, setSummaryDraft] = useState(log.extractedSummary ?? '');
  const [freshStructured, setFreshStructured] = useState<StructuredCallSummary | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setSummaryDraft(log.extractedSummary ?? '');
    setFreshStructured(null);
    setErrorMessage(null);
  }, [log.id, log.extractedSummary]);

  const parsedStructured = useMemo(
    () => freshStructured ?? parseStructuredFromSummaryText(summaryDraft),
    [freshStructured, summaryDraft]
  );

  const isDirty = summaryDraft.trim() !== (log.extractedSummary ?? '').trim();
  const hasTranscript = log.transcript.trim().length >= 10;
  const threadId = log.gmailThreadId || account?.gmailThreadId;

  const handleGenerateAiSummary = async () => {
    if (!hasTranscript) {
      setErrorMessage(
        'This call log needs a transcript with at least 10 characters before generating an AI summary.'
      );
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sign in required to run server-side AI call summarization.');
      }

      const res = await fetch('/api/calls/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          transcript: log.transcript,
          context: {
            company: log.company,
            contact: log.contact,
            county: log.county,
            trade: log.trade,
            stage: log.stage,
            outcome: log.outcome,
          },
        }),
      });

      const data = (await res.json()) as {
        extractedSummary?: string;
        structured?: StructuredCallSummary;
        error?: string;
      };

      if (!res.ok || !data.extractedSummary) {
        throw new Error(data.error || 'Could not generate AI call summary.');
      }

      const cleanSummary = stripEmDashes(data.extractedSummary).slice(0, MAX_SUMMARY_LENGTH);
      setSummaryDraft(cleanSummary);
      if (data.structured) {
        setFreshStructured(data.structured);
      }

      await onUpdateSummary(log.id, cleanSummary);
      onNotify(`Generated & saved categorized AI summary for ${log.company}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to generate AI call summary.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveManualSummary = async () => {
    const clean = stripEmDashes(summaryDraft).trim().slice(0, MAX_SUMMARY_LENGTH);
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onUpdateSummary(log.id, clean);
      setSummaryDraft(clean);
      onNotify(`Saved extractedSummary for ${log.company}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save summary.');
    } finally {
      setIsSaving(false);
    }
  };

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(msg);
    } catch {
      onNotify(msg);
    }
  };

  return (
    <section
      aria-label={`Call Log Details for ${log.company}`}
      className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden"
    >
      {/* Detail Header */}
      <div className="px-5 py-4 border-b border-red-100 dark:border-zinc-800 flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
            <span className="font-semibold text-[#B91C1C] dark:text-white dark:font-mono-tabular">
              {STAGE_SCRIPTS[log.stage]?.label ?? log.stage}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{formatDuration(log.durationSeconds)}</span>
            <span aria-hidden="true">·</span>
            <span>Outcome: {log.outcome}</span>
            {log.transcriptionMethod === 'gemini-audio' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 dark:text-zinc-200 font-medium">
                  Verified Audio Transcript
                </span>
              </>
            )}
          </div>
          <h3 className="font-editorial text-lg font-black text-neutral-900 dark:text-white truncate">
            {log.company}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-zinc-400">
            <span>{log.contact}</span>
            <span aria-hidden="true">·</span>
            <span>{log.county} County</span>
            <span aria-hidden="true">·</span>
            <span>{log.trade}</span>
            {threadId && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B91C1C] dark:text-white font-semibold inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3" />
                  Same Thread Locked
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenFollowUpComposer(log)}
            className="min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            {log.followUpShared ? 'Reply in Thread' : 'Follow-Up'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close call log details"
              className="w-9 h-9 rounded-lg dark:rounded-xs text-neutral-500 dark:text-zinc-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 space-y-5">
        {/* AI Summary Generator Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-zinc-800">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-neutral-900 dark:text-white inline-flex items-center gap-1.5 dark:font-mono-tabular">
              <Sparkles className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white" />
              AI Call Summary &amp; Takeaway Categorizer
            </div>
            <p className="text-xs text-neutral-500 dark:text-zinc-400">
              Analyzes the call transcript to auto-fill <code className="font-mono-tabular">extractedSummary</code> with Project Interest, Budget Status, Decision Timeline, and Next Steps.
            </p>
          </div>

          <button
            type="button"
            disabled={isGenerating || !hasTranscript}
            onClick={() => void handleGenerateAiSummary()}
            className="min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors shadow-xs"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : summaryDraft.trim() ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isGenerating
              ? 'Analyzing Transcript...'
              : summaryDraft.trim()
                ? 'Regenerate AI Summary'
                : 'Generate AI Summary'}
          </button>
        </div>

        {/* Error Display */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg dark:rounded-xs border border-red-300 dark:border-white bg-red-50 dark:bg-[#171717] px-3.5 py-2.5 text-xs text-red-800 dark:text-white flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Loading Skeleton during AI Generation */}
        {isGenerating && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-700 bg-red-50/40 dark:bg-[#141414] p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B91C1C] dark:text-white">
              <Loader2 className="w-4 h-4 animate-spin" />
              Extracting Project Interest, Budget Status, Decision Timeline, and Next Steps...
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-md dark:rounded-xs bg-neutral-200/70 dark:bg-zinc-800/80 animate-pulse"
                />
              ))}
            </div>
          </div>
        )}

        {/* Categorized Takeaways Grid (Rendered whenever structured takeaways exist) */}
        {!isGenerating && parsedStructured && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
                Categorized Key Takeaways
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-zinc-300 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Synced with extractedSummary
              </span>
            </div>

            {parsedStructured.overview && (
              <p className="text-xs sm:text-sm text-neutral-800 dark:text-zinc-200 leading-relaxed">
                {parsedStructured.overview}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Project Interest */}
              <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Project Interest
                  </span>
                  <span className={`text-xs ${statusEmphasisClass(parsedStructured.projectInterest.level)}`}>
                    {parsedStructured.projectInterest.level}
                  </span>
                </div>
                <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                  {parsedStructured.projectInterest.detail}
                </p>
              </div>

              {/* Budget Status */}
              <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Budget Status
                  </span>
                  <span className={`text-xs ${statusEmphasisClass(parsedStructured.budgetStatus.status)}`}>
                    {parsedStructured.budgetStatus.status}
                  </span>
                </div>
                <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                  {parsedStructured.budgetStatus.detail}
                </p>
              </div>

              {/* Decision Timeline */}
              <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                    Decision Timeline
                  </span>
                  <span className={`text-xs ${statusEmphasisClass(parsedStructured.decisionTimeline.window)}`}>
                    {parsedStructured.decisionTimeline.window}
                  </span>
                </div>
                <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
                  {parsedStructured.decisionTimeline.detail}
                </p>
              </div>
            </div>

            {(parsedStructured.keyPainPoints.length > 0 || parsedStructured.nextSteps.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {parsedStructured.keyPainPoints.length > 0 && (
                  <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0B0B0B] p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                      Key Pain Points
                    </div>
                    <ul className="space-y-1 text-xs text-neutral-700 dark:text-zinc-300">
                      {parsedStructured.keyPainPoints.map((pt, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <span className="font-mono-tabular text-[#B91C1C] dark:text-white mr-1.5">
                            0{idx + 1}.
                          </span>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {parsedStructured.nextSteps.length > 0 && (
                  <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0B0B0B] p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                      Next Steps
                    </div>
                    <ul className="space-y-1 text-xs text-neutral-700 dark:text-zinc-300">
                      {parsedStructured.nextSteps.map((step, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <span className="font-mono-tabular text-emerald-700 dark:text-white mr-1.5">
                            0{idx + 1}.
                          </span>
                          {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Editable extractedSummary Field */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`extracted-summary-${log.id}`}
              className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 inline-flex items-center gap-1.5 dark:font-mono-tabular"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white" />
              Extracted Summary Field (extractedSummary)
            </label>
            <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
              <span>
                {summaryDraft.length} / {MAX_SUMMARY_LENGTH} chars
              </span>
              {summaryDraft.trim() && (
                <button
                  type="button"
                  onClick={() =>
                    void copyText(summaryDraft, `Copied extractedSummary for ${log.company}.`)
                  }
                  className="text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 font-sans font-semibold cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              )}
            </div>
          </div>

          <textarea
            id={`extracted-summary-${log.id}`}
            rows={6}
            maxLength={MAX_SUMMARY_LENGTH}
            value={summaryDraft}
            onChange={(e) => {
              setFreshStructured(null);
              setSummaryDraft(stripEmDashes(e.target.value));
            }}
            placeholder="Click 'Generate AI Summary' above to analyze the transcript and auto-fill Project Interest, Budget Status, Decision Timeline, and Next Steps..."
            className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2.5 text-xs sm:text-sm text-neutral-900 dark:text-white leading-relaxed outline-none focus:border-[#B91C1C] dark:focus:border-white"
          />

          {isDirty && (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setSummaryDraft(log.extractedSummary ?? '')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 text-xs font-semibold text-neutral-600 dark:text-zinc-300 hover:bg-neutral-50 dark:hover:bg-zinc-900 cursor-pointer"
              >
                Discard Edits
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveManualSummary()}
                className="min-h-[36px] px-4 py-1.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {isSaving ? 'Saving...' : 'Save Summary'}
              </button>
            </div>
          )}
        </div>

        {/* Full Transcribed Call Text */}
        <div className="space-y-2 pt-3 border-t border-neutral-200 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-700 dark:text-zinc-300 inline-flex items-center gap-1.5 dark:font-mono-tabular">
              <FileText className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400" />
              Full Transcribed Call Text
            </span>
            <button
              type="button"
              onClick={() =>
                void copyText(log.transcript, `Copied transcript for ${log.company}.`)
              }
              className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> Copy Transcript
            </button>
          </div>
          <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#070707] p-3.5 text-xs sm:text-sm text-neutral-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
            {log.transcript || 'No transcript recorded for this call.'}
          </div>
        </div>
      </div>
    </section>
  );
};
