import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Footprints,
  MapPin,
  Mic,
  Square,
  Timer,
  Video,
} from 'lucide-react';
import type {
  ClientIssue,
  IssueCategoryKey,
  SiteComplexity,
  SiteWalkthrough,
} from '../types';
import {
  estimateCaptureMinutes,
  GUIDED_ISSUE_CATEGORIES,
  WALKTHROUGH_ZONE_PROMPTS,
} from '../data/scriptsAndSeeds';

interface CaptureWorkspaceProps {
  issues: ClientIssue[];
  walkthroughs: SiteWalkthrough[];
  onAddIssue: (issue: Omit<ClientIssue, 'id' | 'createdAt'>) => void;
  onAnswerIssueQuestion: (issueId: string, qIdx: number, value: string) => void;
  onAddWalkthrough: (wt: Omit<SiteWalkthrough, 'id' | 'createdAt'>) => void;
  onApplyDealValueToRoi: (dealValue: number) => void;
  onNotify: (msg: string) => void;
}

function fmtMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CaptureWorkspace: React.FC<CaptureWorkspaceProps> = ({
  issues,
  walkthroughs,
  onAddIssue,
  onAnswerIssueQuestion,
  onAddWalkthrough,
  onApplyDealValueToRoi,
  onNotify,
}) => {
  const [mode, setMode] = useState<'issues' | 'walkthrough'>('issues');

  // Voice Issues state
  const [selectedCategory, setSelectedCategory] = useState<IssueCategoryKey>('leadVolume');
  const [isRecordingIssue, setIsRecordingIssue] = useState(false);
  const [issueTranscriptDraft, setIssueTranscriptDraft] = useState('');
  const [issueHeadlineDraft, setIssueHeadlineDraft] = useState('');
  const speechRef = useRef<{ stop: () => void } | null>(null);

  // Walkthrough Video state
  const [walkLocation, setWalkLocation] = useState('');
  const [walkComplexity, setWalkComplexity] = useState<SiteComplexity>('standard');
  const [walkActive, setWalkActive] = useState(false);
  const [walkSec, setWalkSec] = useState(0);
  const [walkZones, setWalkZones] = useState<string[]>([]);
  const [fastPanWarning, setFastPanWarning] = useState(false);
  const [fastPanCount, setFastPanCount] = useState(0);
  const [cameraStreamActive, setCameraStreamActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!walkActive) return;
    const id = window.setInterval(() => setWalkSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [walkActive]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (speechRef.current) {
        try {
          speechRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startVoiceIssue = () => {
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

    setIsRecordingIssue(true);
    setIssueTranscriptDraft('');

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.onresult = (event) => {
          let text = '';
          for (let i = 0; i < event.results.length; i += 1) {
            text += event.results[i][0].transcript;
          }
          setIssueTranscriptDraft(text.trim());
        };
        rec.onerror = () => {
          // Keep manual/simulated transcript editable
        };
        rec.start();
        speechRef.current = rec;
        return;
      } catch {
        // Fallback below
      }
    }

    // Smooth fallback caption when browser speech recognition is unavailable
    setIssueTranscriptDraft(
      'We are losing commercial bids in Marion and Hamilton County because our website looks dated and we only see 1 to 2 qualified commercial inquiries a month.'
    );
  };

  const stopAndSaveVoiceIssue = () => {
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // ignore
      }
      speechRef.current = null;
    }
    setIsRecordingIssue(false);
    const cat = GUIDED_ISSUE_CATEGORIES[selectedCategory];
    const transcript =
      issueTranscriptDraft.trim() ||
      'Client described commercial bid pipeline and local search visibility gaps during discovery.';
    const headline =
      issueHeadlineDraft.trim() || `${cat.prefix}: Captured Field Priority`;

    onAddIssue({
      category: selectedCategory,
      headline,
      transcript,
      answers: {},
    });
    setIssueTranscriptDraft('');
    setIssueHeadlineDraft('');
    onNotify('Client Issue Card saved. Tap the 3 required follow-up chips below.');
  };

  const startWalkthrough = async () => {
    setWalkActive(true);
    setWalkSec(0);
    setWalkZones([]);
    setFastPanWarning(false);
    setFastPanCount(0);

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        streamRef.current = stream;
        setCameraStreamActive(true);
        window.setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 50);
      } catch {
        setCameraStreamActive(false);
      }
    }
  };

  const stopAndSaveWalkthrough = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraStreamActive(false);
    setWalkActive(false);

    const duration = Math.max(walkSec, 15);
    const zones =
      walkZones.length > 0 ? walkZones : [`Exterior & Main Area (${fmtMMSS(duration)})`];
    const est = estimateCaptureMinutes(duration, zones.length, walkComplexity);

    onAddWalkthrough({
      location:
        walkLocation.trim() || `Commercial Site Walkthrough #${walkthroughs.length + 1}`,
      durationSeconds: duration,
      zones,
      complexity: walkComplexity,
      estimatedCaptureMinutes: est,
      fastPanWarnings: fastPanCount,
    });
    setWalkLocation('');
    onNotify(`Walkthrough saved. Estimated onsite capture needed: ${est} minutes.`);
  };

  const handleMarkZone = () => {
    const zoneNames = [
      'Exterior & Signage',
      'Main Floor / Work Area',
      'Equipment & Focal Points',
      'Secondary Rooms & Access',
      'Additional Work Zone',
    ];
    const name = zoneNames[Math.min(walkZones.length, zoneNames.length - 1)];
    setWalkZones((prev) => [...prev, `${name} (${fmtMMSS(walkSec)})`]);
    onNotify(`Marked zone: ${name}`);
  };

  const liveEstMinutes = estimateCaptureMinutes(walkSec, walkZones.length, walkComplexity);
  const activePromptIdx = Math.min(walkZones.length, WALKTHROUGH_ZONE_PROMPTS.length - 1);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Field Capture
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
            Record client issues with guided expansion chips or run a paced site walkthrough to estimate capture time.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-lg dark:rounded-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('issues')}
            className={`px-3.5 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'issues'
                ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Voice Issues ({issues.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('walkthrough')}
            className={`px-3.5 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'walkthrough'
                ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Site Walkthrough ({walkthroughs.length})
          </button>
        </div>
      </div>

      {mode === 'issues' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Voice Issue Recorder */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Record Client Issue
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Select the issue category, capture the client statement with consent, then complete the 3 required guided questions.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Issue Category
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(GUIDED_ISSUE_CATEGORIES) as IssueCategoryKey[]).map((key) => {
                  const cat = GUIDED_ISSUE_CATEGORIES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedCategory(key)}
                      className={`px-2.5 py-1.5 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                        selectedCategory === key
                          ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                          : 'bg-slate-100 dark:bg-[#141414] dark:border dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="issueHeadlineInput"
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
              >
                Short Issue Headline (Optional)
              </label>
              <input
                id="issueHeadlineInput"
                type="text"
                value={issueHeadlineDraft}
                onChange={(e) => setIssueHeadlineDraft(e.target.value)}
                placeholder="e.g. Missing top 3 Maps pack in Hamilton County"
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              />
            </div>

            {isRecordingIssue && (
              <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-white bg-red-50/70 dark:bg-[#141414] p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-white dark:font-mono-tabular">
                  <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-white animate-pulse" />
                  Recording with visible client consent (Live Transcript)
                </div>
                <textarea
                  rows={3}
                  value={issueTranscriptDraft}
                  onChange={(e) => setIssueTranscriptDraft(e.target.value)}
                  className="w-full rounded-md dark:rounded-xs border border-red-200/80 dark:border-zinc-700 bg-white dark:bg-[#070707] p-2 text-xs text-slate-900 dark:text-white outline-none focus:border-white"
                />
              </div>
            )}

            <button
              type="button"
              onClick={isRecordingIssue ? stopAndSaveVoiceIssue : startVoiceIssue}
              className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg dark:rounded-xs text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                isRecordingIssue
                  ? 'bg-neutral-900 hover:bg-neutral-800 dark:bg-zinc-200 dark:hover:bg-white text-white dark:text-black'
                  : 'bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black'
              }`}
            >
              {isRecordingIssue ? (
                <>
                  <Square className="w-4 h-4" />
                  Stop &amp; Create Client Issue Card
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  Start Voice Issue Capture
                </>
              )}
            </button>
          </div>

          {/* Right: Captured Client Issue Cards & Guided Follow-Up Questions */}
          <div className="lg:col-span-7 space-y-4">
            {issues.map((issue) => {
              const cat = GUIDED_ISSUE_CATEGORIES[issue.category] ?? GUIDED_ISSUE_CATEGORIES.leadVolume;
              const answeredCount = Object.keys(issue.answers).length;
              const totalQuestions = cat.questions.length;

              return (
                <article
                  key={issue.id}
                  className="bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#B91C1C] dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                        {cat.prefix}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {issue.headline}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 tabular-nums dark:font-mono-tabular ${
                        answeredCount === totalQuestions
                          ? 'text-emerald-700 dark:text-white'
                          : 'text-amber-700 dark:text-zinc-400'
                      }`}
                    >
                      {answeredCount}/{totalQuestions} Complete
                    </span>
                  </div>

                  <blockquote className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed border-t border-b border-slate-100 dark:border-zinc-800 py-3">
                    &ldquo;{issue.transcript}&rdquo;
                  </blockquote>

                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                      Guided Follow-Up Expansion (Required)
                    </div>
                    {cat.questions.map((qObj, qIdx) => {
                      const chosen = issue.answers[qIdx];
                      return (
                        <div key={qIdx} className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                            {qIdx + 1}. {qObj.q}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {qObj.chips.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => onAnswerIssueQuestion(issue.id, qIdx, chip)}
                                className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                                  chosen === chip
                                    ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                                    : 'bg-slate-100 dark:bg-[#141414] dark:border dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200/70 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {chip}
                              </button>
                            ))}

                            {qObj.feedsRoiDeal && chosen && (
                              <button
                                type="button"
                                onClick={() => {
                                  const numeric = Number(chosen.replace(/[^\d]/g, ''));
                                  if (numeric > 0) onApplyDealValueToRoi(numeric);
                                }}
                                className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline cursor-pointer"
                              >
                                Send {chosen} to ROI Calc
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        /* Mode 2: Guided Site Walkthrough & Capture Time Estimator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
            {!walkActive ? (
              <>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Walk-Slow Site Walkthrough &amp; Time Estimator
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Walk at half speed, hold 3 seconds on signage and work areas, and tap Mark Zone to compute total onsite capture time rounded to 15-minute blocks.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="walkLocationInput"
                    className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                  >
                    Site / Facility Label
                  </label>
                  <input
                    id="walkLocationInput"
                    type="text"
                    value={walkLocation}
                    onChange={(e) => setWalkLocation(e.target.value)}
                    placeholder="e.g. Rich Roofing HQ & Fleet Yard (Marion Co.)"
                    className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Site Complexity Multiplier
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['standard', 'Standard (1.0x)'],
                        ['detailed', 'Detailed (1.5x)'],
                        ['multiArea', 'Multi-Area (2.0x)'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setWalkComplexity(key)}
                        className={`min-h-[40px] px-3 py-2 rounded-lg dark:rounded-xs text-xs font-semibold cursor-pointer transition-colors ${
                          walkComplexity === key
                            ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                            : 'bg-slate-100 dark:bg-[#141414] dark:border dark:border-zinc-800 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-400 pt-1">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-white shrink-0 mt-0.5" />
                    <span>Formula: 20 min setup buffer + ((12 min x zones + 4 min x walk mins) x complexity), rounded up to 15-min blocks.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-white shrink-0 mt-0.5" />
                    <span>Automatically updates your Onboarding Call Script with the latest capture window estimate.</span>
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={startWalkthrough}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Video className="w-4 h-4" />
                  Start Guided Site Walkthrough
                </button>
              </>
            ) : (
              /* Active Pacing Camera / Viewfinder HUD */
              <div className="relative rounded-xl dark:rounded-xs overflow-hidden bg-black text-white min-h-[380px] flex flex-col justify-between p-4 border dark:border-zinc-700">
                {cameraStreamActive && (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover opacity-70"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/30 to-black/85 pointer-events-none" />

                {/* Top HUD */}
                <div className="relative z-10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md dark:rounded-xs bg-red-600 dark:bg-white dark:text-black text-xs font-semibold font-mono-tabular">
                      <span className="w-2 h-2 rounded-full bg-white dark:bg-black animate-pulse" />
                      REC {fmtMMSS(walkSec)}
                    </div>

                    <div className="flex items-center gap-2">
                      {!cameraStreamActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-300">
                          <Camera className="w-3.5 h-3.5" /> Pacing Coach Active
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setFastPanWarning((prev) => {
                            if (!prev) setFastPanCount((c) => c + 1);
                            return !prev;
                          });
                        }}
                        className="px-2.5 py-1 rounded-md dark:rounded-xs bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer"
                      >
                        {fastPanWarning ? 'Return to Steady Pace' : 'Simulate Fast Pan'}
                      </button>
                    </div>
                  </div>

                  {/* Motion Pacing Banner */}
                  <div
                    className={`rounded-lg dark:rounded-xs px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                      fastPanWarning
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-600/90 dark:bg-zinc-900 dark:border dark:border-zinc-600 text-white'
                    }`}
                  >
                    {fastPanWarning ? (
                      <>
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Slow down your pan for clear detail.</span>
                      </>
                    ) : (
                      <>
                        <Footprints className="w-4 h-4 shrink-0" />
                        <span>Good steady pace. Walk slowly and hold 3 seconds on focal points.</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Center Prompt & Live Estimator */}
                <div className="relative z-10 my-5 rounded-lg dark:rounded-xs bg-black/70 border border-white/20 p-4 space-y-2">
                  <div className="text-[11px] font-semibold text-red-300 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                    Current Zone Instruction
                  </div>
                  <p className="text-sm font-medium leading-snug">
                    {WALKTHROUGH_ZONE_PROMPTS[activePromptIdx]}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-zinc-200 tabular-nums border-t border-white/10">
                    <span>
                      Zones Marked: <strong className="text-white">{walkZones.length}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 dark:text-white font-semibold font-mono-tabular">
                      <Timer className="w-3.5 h-3.5" />
                      Est. Capture Needed: {liveEstMinutes} min
                    </span>
                  </div>
                </div>

                {/* Bottom Controls */}
                <div className="relative z-10 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleMarkZone}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-lg dark:rounded-xs bg-white text-black hover:bg-zinc-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    Mark Zone ({walkZones.length + 1})
                  </button>
                  <button
                    type="button"
                    onClick={stopAndSaveWalkthrough}
                    className="min-h-[44px] px-5 py-2 rounded-lg dark:rounded-xs bg-red-600 hover:bg-red-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border dark:border-white text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    Stop &amp; Save
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Saved Site Walkthroughs */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Saved Walkthrough Estimates
              </h3>
              <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums dark:font-mono-tabular">
                {walkthroughs.length} logged
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {walkthroughs.map((wt) => (
                <div key={wt.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {wt.location}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums dark:font-mono-tabular">
                        Walk {fmtMMSS(wt.durationSeconds)} · {wt.zones.length} zones ·{' '}
                        {wt.complexity}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold font-mono-tabular text-[#B91C1C] dark:text-white">
                        {wt.estimatedCaptureMinutes} min
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Capture window
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                    {wt.zones.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
