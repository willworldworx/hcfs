import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Link2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Square,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import type {
  NavTab,
  TrainingModuleVideoConfig,
  TrainingProgressRecord,
} from '../types';
import { HERITAGE_TRAINING_MODULES } from '../data/trainingCurriculum';
import {
  deleteLocalTrainingVideo,
  loadLocalTrainingVideo,
  parseSafeEmbedVideoUrl,
  saveLocalTrainingVideo,
} from '../lib/videoStore';

interface TrainingWorkspaceProps {
  isAdmin: boolean;
  publishedVideos: Record<string, TrainingModuleVideoConfig>;
  userProgressByModule: Record<string, TrainingProgressRecord>;
  onPublishModuleVideo: (moduleId: string, videoUrl: string, videoTitle: string) => Promise<void>;
  onToggleStep: (moduleId: string, stepId: string) => Promise<void>;
  onSubmitQuiz: (moduleId: string, score: number, passed: boolean) => Promise<void>;
  onNavigateTab: (tab: NavTab) => void;
  onNotify: (msg: string) => void;
}

function fmtMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TrainingWorkspace: React.FC<TrainingWorkspaceProps> = ({
  isAdmin,
  publishedVideos,
  userProgressByModule,
  onPublishModuleVideo,
  onToggleStep,
  onSubmitQuiz,
  onNavigateTab,
  onNotify,
}) => {
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    HERITAGE_TRAINING_MODULES[0].id
  );
  const [studioMode, setStudioMode] = useState<'learn' | 'studio'>('learn');

  // Local uploaded/recorded video URL (from IndexedDB)
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localVideoName, setLocalVideoName] = useState<string>('');
  const [localVideoBlob, setLocalVideoBlob] = useState<Blob | null>(null);

  // Shared URL input
  const [urlDraft, setUrlDraft] = useState<string>('');
  const [publishingUrl, setPublishingUrl] = useState(false);

  // Teleprompter state
  const [prompterScrolling, setPrompterScrolling] = useState(false);
  const [prompterSpeed, setPrompterSpeed] = useState(32); // px/sec
  const [prompterFontSize, setPrompterFontSize] = useState(20);
  const prompterRef = useRef<HTMLDivElement | null>(null);

  // In-app Video Recorder state
  const [captureSource, setCaptureSource] = useState<'camera' | 'screen'>('camera');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Quiz answers state per module
  const [quizSelections, setQuizSelections] = useState<Record<string, number>>({});
  const [quizSubmittedFor, setQuizSubmittedFor] = useState<Record<string, boolean>>({});

  const activeModule = useMemo(
    () =>
      HERITAGE_TRAINING_MODULES.find((m) => m.id === selectedModuleId) ??
      HERITAGE_TRAINING_MODULES[0],
    [selectedModuleId]
  );

  const publishedConfig = publishedVideos[activeModule.id];
  const parsedPublishedEmbed = useMemo(
    () => (publishedConfig?.videoUrl ? parseSafeEmbedVideoUrl(publishedConfig.videoUrl) : null),
    [publishedConfig]
  );

  const activeProgress: TrainingProgressRecord = userProgressByModule[activeModule.id] ?? {
    moduleId: activeModule.id,
    completedStepIds: [],
    quizPassed: false,
  };

  // Load any locally saved recorded/uploaded video for the active module
  useEffect(() => {
    let revokedUrl: string | null = null;
    setUrlDraft(publishedVideos[activeModule.id]?.videoUrl ?? '');
    loadLocalTrainingVideo(activeModule.id).then((stored) => {
      if (stored?.blob) {
        const objUrl = URL.createObjectURL(stored.blob);
        revokedUrl = objUrl;
        setLocalVideoUrl(objUrl);
        setLocalVideoName(stored.filename);
        setLocalVideoBlob(stored.blob);
      } else {
        setLocalVideoUrl(null);
        setLocalVideoName('');
        setLocalVideoBlob(null);
      }
    });
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [activeModule.id, publishedVideos]);

  // Smooth teleprompter auto-scroll
  useEffect(() => {
    if (!prompterScrolling) return;
    let frameId = 0;
    let lastTs = performance.now();
    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (prompterRef.current) {
        prompterRef.current.scrollTop += prompterSpeed * dt;
      }
      frameId = requestAnimationFrame(step);
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [prompterScrolling, prompterSpeed]);

  // Recording duration clock
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Cleanup active recording stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const certifiedCount = useMemo(
    () =>
      HERITAGE_TRAINING_MODULES.filter(
        (m) => userProgressByModule[m.id]?.quizPassed
      ).length,
    [userProgressByModule]
  );

  const fullScriptText = useMemo(() => {
    return activeModule.chapters
      .map(
        (ch) =>
          `[${ch.timecode}] ${ch.heading}\n${ch.screenCue}\n\n${ch.spokenText}`
      )
      .join('\n\n----------------------------------------\n\n');
  }, [activeModule]);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(fullScriptText);
      onNotify(`Copied full teleprompter script for Module ${activeModule.order}.`);
    } catch {
      onNotify('Script ready in teleprompter.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      onNotify('Please select a valid video file (MP4, WebM, or MOV).');
      return;
    }
    try {
      await saveLocalTrainingVideo(activeModule.id, file, file.name);
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
      const nextUrl = URL.createObjectURL(file);
      setLocalVideoUrl(nextUrl);
      setLocalVideoName(file.name);
      setLocalVideoBlob(file);
      onNotify(`Attached "${file.name}" to Module ${activeModule.order} player.`);
      setStudioMode('learn');
    } catch {
      onNotify('Could not store video locally in browser storage.');
    }
  };

  const handlePublishUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (trimmed && !parseSafeEmbedVideoUrl(trimmed)) {
      onNotify('Enter a valid https:// video link (YouTube, Vimeo, Loom, Google Drive, or MP4).');
      return;
    }
    setPublishingUrl(true);
    try {
      await onPublishModuleVideo(activeModule.id, trimmed, activeModule.title);
      if (trimmed) {
        setStudioMode('learn');
      }
    } finally {
      setPublishingUrl(false);
    }
  };

  const startInAppRecording = async () => {
    try {
      let stream: MediaStream;
      if (captureSource === 'screen' && navigator.mediaDevices?.getDisplayMedia) {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream = new MediaStream([
            ...displayStream.getVideoTracks(),
            ...micStream.getAudioTracks(),
          ]);
        } catch {
          stream = displayStream;
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
      }

      streamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }

      // 3-2-1 countdown before rolling
      setCountdown(3);
      await new Promise((r) => window.setTimeout(r, 850));
      setCountdown(2);
      await new Promise((r) => window.setTimeout(r, 850));
      setCountdown(1);
      await new Promise((r) => window.setTimeout(r, 850));
      setCountdown(null);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : 'video/mp4';

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
        const ext = (recorder.mimeType || '').includes('mp4') ? 'mp4' : 'webm';
        const filename = `heritage_${activeModule.id}_training.${ext}`;
        await saveLocalTrainingVideo(activeModule.id, blob, filename);
        if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
        const objUrl = URL.createObjectURL(blob);
        setLocalVideoUrl(objUrl);
        setLocalVideoName(filename);
        setLocalVideoBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }
        onNotify(
          `Recorded training video attached to Module ${activeModule.order}! You can watch it now or download to share via link.`
        );
      };

      recorderRef.current = recorder;
      recorder.start(1000);
      setRecordingSec(0);
      setIsRecording(true);
      setPrompterScrolling(true);
    } catch {
      setCountdown(null);
      onNotify(
        'Camera/screen permission was declined or unavailable. You can still upload a recorded video or paste a hosted link.'
      );
    }
  };

  const stopInAppRecording = () => {
    setPrompterScrolling(false);
    setIsRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleDownloadLocalVideo = () => {
    if (!localVideoBlob) return;
    const url = URL.createObjectURL(localVideoBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = localVideoName || `heritage_${activeModule.id}.webm`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearLocalVideo = async () => {
    await deleteLocalTrainingVideo(activeModule.id);
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    setLocalVideoUrl(null);
    setLocalVideoName('');
    setLocalVideoBlob(null);
    onNotify('Removed local video clip for this module.');
  };

  const handleCheckQuiz = async () => {
    let correct = 0;
    for (const q of activeModule.quiz) {
      if (quizSelections[q.id] === q.correctIndex) {
        correct += 1;
      }
    }
    const passed = correct === activeModule.quiz.length;
    setQuizSubmittedFor((prev) => ({ ...prev, [activeModule.id]: true }));
    await onSubmitQuiz(activeModule.id, correct, passed);
    if (passed) {
      onNotify(`Module ${activeModule.order} Certified (${correct}/${activeModule.quiz.length})!`);
    } else {
      onNotify(`Scored ${correct}/${activeModule.quiz.length}. Review the highlighted answers and retry.`);
    }
  };

  const hasAnyVideo = Boolean(localVideoUrl || parsedPublishedEmbed);

  return (
    <div className="space-y-5">
      {/* Header & Certification Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Heritage Workflow Training Academy
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Step-by-step workflow lessons with spoken teleprompter scripts, in-app video studio, hands-on drills, and team certification.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-lg font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400">
              {certifiedCount} / {HERITAGE_TRAINING_MODULES.length}
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Modules Certified
            </div>
          </div>

          <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-lg">
            <button
              type="button"
              onClick={() => setStudioMode('learn')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                studioMode === 'learn'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Watch &amp; Practice
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('studio')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                studioMode === 'studio'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Script &amp; Video Studio
            </button>
          </div>
        </div>
      </div>

      {/* Quick-Start Orientation Strip */}
      <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-neutral-700 dark:text-neutral-300">
          <strong className="text-[#B91C1C] dark:text-red-400">Quick-Start Daily Rhythm:</strong>{' '}
          Sign in with your Google seat, run your Morning &amp; Afternoon 30-minute call sprints inside <strong>Calls</strong>, then complete the 3 core workflow certifications below.
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('calls')}
          className="text-[#B91C1C] dark:text-red-400 font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Calls
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Core Workflow Module Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {HERITAGE_TRAINING_MODULES.map((mod) => {
          const isSelected = mod.id === activeModule.id;
          const prog = userProgressByModule[mod.id];
          const doneSteps = prog?.completedStepIds?.length ?? 0;
          const hasSharedVideo = Boolean(publishedVideos[mod.id]?.videoUrl);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setSelectedModuleId(mod.id)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-2 ${
                isSelected
                  ? 'bg-red-50/70 dark:bg-red-950/30 border-[#B91C1C] dark:border-red-500'
                  : 'bg-white dark:bg-[#181212] border-neutral-200 dark:border-neutral-800 hover:border-red-300 dark:hover:border-neutral-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-tabular font-bold text-[#B91C1C] dark:text-red-400">
                  MODULE {mod.order} · {mod.durationLabel}
                </span>
                {prog?.quizPassed ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <Award className="w-3.5 h-3.5" /> Certified
                  </span>
                ) : hasSharedVideo ? (
                  <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-400">
                    <Film className="w-3 h-3" /> Video Live
                  </span>
                ) : (
                  <span className="text-neutral-500 dark:text-neutral-400">Script Ready</span>
                )}
              </div>
              <div className="font-editorial text-sm font-bold text-neutral-900 dark:text-neutral-100 leading-snug">
                {mod.title}
              </div>
              <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400">
                Checklist: {doneSteps}/{mod.steps.length} steps
              </div>
            </button>
          );
        })}
      </div>

      {studioMode === 'learn' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Video Player + Chaptered Script Reference */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-tabular font-semibold text-[#B91C1C] dark:text-red-400">
                    MODULE {activeModule.order} TRAINING VIDEO
                  </div>
                  <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                    {activeModule.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStudioMode('studio')}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-[#B91C1C] dark:text-red-400" />
                  {hasAnyVideo ? 'Replace / Record Video' : 'Record or Add Video'}
                </button>
              </div>

              {/* Embedded Video Stage */}
              <div className="aspect-video w-full bg-[#0E0A0A] relative flex items-center justify-center">
                {localVideoUrl ? (
                  <video
                    src={localVideoUrl}
                    controls
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : parsedPublishedEmbed ? (
                  parsedPublishedEmbed.kind === 'iframe' ? (
                    <iframe
                      src={parsedPublishedEmbed.src}
                      title={activeModule.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={parsedPublishedEmbed.src}
                      controls
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  )
                ) : (
                  <div className="p-6 text-center max-w-md space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#B91C1C]/20 border border-[#B91C1C]/40 flex items-center justify-center mx-auto">
                      <Film className="w-6 h-6 text-red-400" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-editorial text-base font-bold text-white">
                        Your Heritage Training Script Is Ready to Record
                      </h3>
                      <p className="text-xs text-neutral-400 leading-relaxed">
                        Open the built-in Teleprompter Studio to record this video with your camera or screen, upload an MP4/MOV file, or paste a shared YouTube, Loom, or Drive link for your whole team.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStudioMode('studio')}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ScrollText className="w-3.5 h-3.5" />
                        Open Teleprompter &amp; Record
                      </button>
                      <label className="min-h-[40px] px-4 py-2 rounded-lg border border-neutral-700 hover:bg-neutral-800 text-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Video
                        <input
                          type="file"
                          accept="video/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {localVideoUrl && (
                <div className="px-4 py-2.5 bg-neutral-50 dark:bg-[#140F0F] border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-600 dark:text-neutral-400 truncate">
                    Playing local video: <strong className="text-neutral-900 dark:text-neutral-100">{localVideoName}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadLocalVideo}
                      className="text-[#B91C1C] dark:text-red-400 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download File
                    </button>
                    <button
                      type="button"
                      onClick={handleClearLocalVideo}
                      className="text-neutral-500 hover:text-red-500 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Spoken Script Chapters Reference */}
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Spoken Video Script &amp; Screen Cues
                </h3>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="text-xs font-semibold text-[#B91C1C] dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Script
                </button>
              </div>
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {activeModule.chapters.map((ch) => (
                  <div key={ch.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        {ch.heading}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-red-400 font-semibold">
                        {ch.timecode}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      {ch.screenCue}
                    </div>
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {ch.spokenText}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Hands-On Workflow Checklist + Certification Check */}
          <div className="lg:col-span-5 space-y-4">
            {/* Interactive Checklist */}
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                  Hands-On Workflow Drill
                </h3>
                <span className="font-mono-tabular text-xs font-semibold text-[#B91C1C] dark:text-red-400">
                  {activeProgress.completedStepIds.length}/{activeModule.steps.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {activeModule.steps.map((step) => {
                  const checked = activeProgress.completedStepIds.includes(step.id);
                  return (
                    <div
                      key={step.id}
                      className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 space-y-1.5"
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleStep(activeModule.id, step.id)}
                          className="mt-0.5 h-4 w-4 rounded accent-[#B91C1C]"
                        />
                        <div className="space-y-0.5">
                          <div
                            className={`text-xs font-semibold ${
                              checked
                                ? 'line-through text-neutral-400 dark:text-neutral-500'
                                : 'text-neutral-900 dark:text-neutral-100'
                            }`}
                          >
                            {step.label}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                            {step.detail}
                          </div>
                        </div>
                      </label>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab(activeModule.practiceTab)}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>{activeModule.practiceCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Question Certification Check */}
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                  Workflow Certification Check
                </h3>
                {activeProgress.quizPassed && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Passed
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {activeModule.quiz.map((q, qIdx) => {
                  const chosen = quizSelections[q.id];
                  const showResult = Boolean(quizSubmittedFor[activeModule.id]);
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div key={q.id} className="space-y-2">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {qIdx + 1}. {q.question}
                      </div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const selected = chosen === optIdx;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setQuizSelections((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#B91C1C] bg-red-50/70 dark:bg-red-950/40 text-neutral-900 dark:text-neutral-100 font-semibold'
                                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {showResult && (
                        <div
                          className={`text-[11px] leading-relaxed ${
                            isCorrect
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isCorrect ? 'Correct: ' : 'Review: '}
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleCheckQuiz}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg border border-[#B91C1C] text-[#B91C1C] dark:text-red-400 dark:border-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" />
                Submit &amp; Certify Module {activeModule.order}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Studio Mode: Teleprompter + In-App Recorder + Upload + Team Video Link Publisher */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Live Teleprompter */}
          <div className="lg:col-span-7 bg-[#0E0A0A] text-white border border-neutral-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2 bg-[#161010]">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-red-400" />
                <span className="text-xs font-bold">
                  Teleprompter — Module {activeModule.order}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrompterScrolling((v) => !v)}
                  className="px-3 py-1.5 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {prompterScrolling ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pause Scroll
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Auto-Scroll
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrompterScrolling(false);
                    if (prompterRef.current) prompterRef.current.scrollTop = 0;
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-neutral-700 hover:bg-neutral-800 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Top
                </button>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="px-2.5 py-1.5 rounded-md border border-neutral-700 hover:bg-neutral-800 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
            </div>

            {/* Speed & Size Sliders */}
            <div className="px-4 py-2.5 border-b border-neutral-800 bg-[#130E0E] grid grid-cols-2 gap-4 text-[11px] text-neutral-400">
              <label className="flex items-center gap-2">
                <span className="whitespace-nowrap">Scroll Speed</span>
                <input
                  type="range"
                  min={12}
                  max={80}
                  value={prompterSpeed}
                  onChange={(e) => setPrompterSpeed(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="whitespace-nowrap">Text Size</span>
                <input
                  type="range"
                  min={15}
                  max={32}
                  value={prompterFontSize}
                  onChange={(e) => setPrompterFontSize(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </label>
            </div>

            {/* Scrolling Script Viewport */}
            <div
              ref={prompterRef}
              className="h-[420px] overflow-y-auto px-6 py-6 space-y-6 scroll-smooth"
            >
              {activeModule.chapters.map((ch) => (
                <div key={ch.id} className="space-y-2 pb-4 border-b border-neutral-800/80">
                  <div className="text-xs font-mono-tabular font-bold text-red-400">
                    {ch.timecode} · {ch.heading}
                  </div>
                  <div className="text-xs font-semibold text-amber-300">{ch.screenCue}</div>
                  <p
                    className="leading-relaxed text-neutral-100"
                    style={{ fontSize: `${prompterFontSize}px` }}
                  >
                    {ch.spokenText}
                  </p>
                </div>
              ))}
              <div className="h-32" />
            </div>
          </div>

          {/* Right 5 cols: Record Video + Upload File + Publish Team Link */}
          <div className="lg:col-span-5 space-y-4">
            {/* 1. In-App Camera/Screen Recorder */}
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                  1. Record Using Script
                </h3>
                {isRecording && (
                  <span className="font-mono-tabular text-xs font-bold text-[#B91C1C] dark:text-red-400 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                    REC {fmtMMSS(recordingSec)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCaptureSource('camera')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                    captureSource === 'camera'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" /> Camera + Mic
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCaptureSource('screen')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                    captureSource === 'screen'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Screen + Mic
                </button>
              </div>

              <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-neutral-800 flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {countdown !== null && (
                  <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                    <span className="font-mono-tabular text-5xl font-bold text-white">
                      {countdown}
                    </span>
                  </div>
                )}
                {!isRecording && countdown === null && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-neutral-400 px-4 text-center">
                    Click Start Recording below — teleprompter auto-scroll starts after 3-2-1 countdown.
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={isRecording ? stopInAppRecording : startInAppRecording}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  isRecording
                    ? 'bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 text-white'
                    : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-4 h-4" /> Stop &amp; Attach Video to Module
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" /> Start Recording with Teleprompter
                  </>
                )}
              </button>
            </div>

            {/* 2. Upload Recorded Video File */}
            <div className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-2.5">
              <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                2. Upload a Video File
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Recorded on your phone or camera? Attach an MP4, MOV, or WebM directly into Module {activeModule.order}.
              </p>
              <label className="w-full min-h-[42px] px-4 py-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-[#B91C1C] text-xs font-semibold text-neutral-800 dark:text-neutral-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#B91C1C] dark:text-red-400" />
                <span>Choose Video File (MP4 / MOV / WebM)</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* 3. Publish Shared Video Link for All Team Members */}
            <form
              onSubmit={handlePublishUrl}
              className="bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-3"
            >
              <div>
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
                  3. Share Hosted Video Link with Team
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Paste a YouTube, Loom, Vimeo, Google Drive, or direct HTTPS MP4 URL so all 4+ team members play it automatically on phone &amp; computer.
                </p>
              </div>
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://www.loom.com/share/... or https://youtu.be/..."
                disabled={!isAdmin}
                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C] disabled:opacity-60"
              />
              {isAdmin ? (
                <button
                  type="submit"
                  disabled={publishingUrl}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Link2 className="w-4 h-4" />
                  {publishingUrl ? 'Publishing Link...' : 'Publish Shared Video to Team'}
                </button>
              ) : (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Only team admins can publish shared links across all seats.
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
