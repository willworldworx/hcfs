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
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  NavTab,
  TrainingModuleDefinition,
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

export interface TeleprompterProps {
  isOpen: boolean;
  module: TrainingModuleDefinition;
  isScrolling: boolean;
  speed: number;
  fontSize: number;
  isRecording: boolean;
  recordingSec: number;
  countdown: number | null;
  captureSource: 'camera' | 'screen';
  liveStream: MediaStream | null;
  onToggleScroll: () => void;
  onChangeSpeed: (nextSpeed: number) => void;
  onChangeFontSize: (nextSize: number) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCopyScript: () => void;
  onClose: () => void;
}

export const Teleprompter: React.FC<TeleprompterProps> = ({
  isOpen,
  module,
  isScrolling,
  speed,
  fontSize,
  isRecording,
  recordingSec,
  countdown,
  captureSource,
  liveStream,
  onToggleScroll,
  onChangeSpeed,
  onChangeFontSize,
  onStartRecording,
  onStopRecording,
  onCopyScript,
  onClose,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const [overlayLayout, setOverlayLayout] = useState<'full' | 'top-strip'>('full');
  const [backdropOpacity, setBackdropOpacity] = useState<number>(82);
  const [mirrored, setMirrored] = useState<boolean>(false);

  // Smooth requestAnimationFrame auto-scroll inside the overlay
  useEffect(() => {
    if (!isOpen || !isScrolling) return;
    let frameId = 0;
    let lastTs = performance.now();
    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop += speed * dt;
      }
      frameId = requestAnimationFrame(step);
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [isOpen, isScrolling, speed]);

  // Attach live camera stream to optional PiP preview inside the overlay
  useEffect(() => {
    if (!isOpen || !pipVideoRef.current) return;
    if (liveStream && captureSource === 'camera') {
      pipVideoRef.current.srcObject = liveStream;
    } else {
      pipVideoRef.current.srcObject = null;
    }
  }, [isOpen, liveStream, captureSource, overlayLayout]);

  // Keyboard shortcuts while overlay is active (Space = play/pause, Up/Down = speed, Esc = close)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        onToggleScroll();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onChangeSpeed(Math.min(120, speed + 6));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onChangeSpeed(Math.max(10, speed - 6));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, speed, onToggleScroll, onChangeSpeed, onClose]);

  if (!isOpen) return null;

  const resetToTop = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const isTopStrip = overlayLayout === 'top-strip';
  const scrimAlpha = Math.max(0.45, Math.min(0.95, backdropOpacity / 100));

  return (
    <div
      role="dialog"
      aria-modal={!isTopStrip}
      aria-label={`Teleprompter overlay for Module ${module.order}: ${module.title}`}
      className={
        isTopStrip
          ? 'fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-2 pointer-events-none'
          : 'fixed inset-0 z-50 flex flex-col text-white'
      }
      style={
        isTopStrip
          ? undefined
          : { backgroundColor: `rgba(7, 7, 7, ${scrimAlpha})` }
      }
    >
      <div
        className={
          isTopStrip
            ? 'pointer-events-auto w-full max-w-4xl rounded-xl dark:rounded-xs border border-red-900/60 dark:border-zinc-700 shadow-2xl overflow-hidden flex flex-col text-white backdrop-blur-sm'
            : 'w-full h-full flex flex-col'
        }
        style={
          isTopStrip
            ? { backgroundColor: `rgba(10, 10, 10, ${scrimAlpha})` }
            : undefined
        }
      >
        {/* Top Overlay Control Bar */}
        <div className="px-4 py-3 bg-[#0B0B0B]/95 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ScrollText className="w-4 h-4 text-red-400 dark:text-white shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                Module {module.order} · {module.title}
              </div>
              <div className="text-[11px] text-zinc-400 dark:font-mono-tabular hidden sm:block">
                Space to pause/scroll · Up/Down arrows for speed · Esc to exit
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isRecording && (
              <span className="font-mono-tabular text-xs font-bold text-red-400 dark:text-white inline-flex items-center gap-1.5 mr-1 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-red-500 dark:bg-white animate-pulse" />
                REC {fmtMMSS(recordingSec)}
              </span>
            )}

            <button
              type="button"
              onClick={isRecording ? onStopRecording : onStartRecording}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isRecording
                  ? 'bg-white text-black hover:bg-zinc-200'
                  : 'bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5" /> Stop &amp; Save
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5" /> Record {captureSource === 'screen' ? 'Screen' : 'Camera'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleScroll}
              className="min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs border border-red-500/60 bg-red-950/50 hover:bg-red-900/60 dark:border-zinc-500 dark:bg-[#171717] dark:hover:bg-zinc-800 dark:hover:border-white text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {isScrolling ? (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Scroll
                </>
              )}
            </button>

            <button
              type="button"
              onClick={resetToTop}
              aria-label="Reset script to top"
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-zinc-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Top
            </button>

            <button
              type="button"
              onClick={() => setOverlayLayout((m) => (m === 'full' ? 'top-strip' : 'full'))}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-zinc-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title={isTopStrip ? 'Expand to full-screen overlay' : 'Compact top strip near camera lens'}
            >
              {isTopStrip ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5" /> Full
                </>
              ) : (
                <>
                  <Minimize2 className="w-3.5 h-3.5" /> Top Strip
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close teleprompter overlay"
              className="min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-lg dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-zinc-200 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Adjustable Speed, Font Size, Opacity & Mirror Controls */}
        <div className="px-4 py-2.5 bg-[#0E0E0E]/95 border-b border-zinc-800/90 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-300 shrink-0">
          {/* Speed Controls */}
          <div className="flex items-center gap-2 min-w-[200px] flex-1">
            <span className="text-[11px] font-semibold text-zinc-400 dark:font-mono-tabular dark:uppercase whitespace-nowrap">
              Speed
            </span>
            <button
              type="button"
              onClick={() => onChangeSpeed(Math.max(10, speed - 6))}
              aria-label="Decrease scroll speed"
              className="w-7 h-7 rounded dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              aria-label="Teleprompter scroll speed"
              min={10}
              max={120}
              step={2}
              value={speed}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
              className="w-full accent-[#B91C1C] dark:accent-white"
            />
            <button
              type="button"
              onClick={() => onChangeSpeed(Math.min(120, speed + 6))}
              aria-label="Increase scroll speed"
              className="w-7 h-7 rounded dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tabular text-[11px] text-zinc-200 w-12 text-right shrink-0">
              {speed} px/s
            </span>
          </div>

          {/* Font Size Controls */}
          <div className="flex items-center gap-2 min-w-[200px] flex-1">
            <span className="text-[11px] font-semibold text-zinc-400 dark:font-mono-tabular dark:uppercase whitespace-nowrap">
              Font Size
            </span>
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.max(16, fontSize - 2))}
              aria-label="Decrease font size"
              className="w-7 h-7 rounded dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white inline-flex items-center justify-center text-[11px] font-bold shrink-0 cursor-pointer"
            >
              A-
            </button>
            <input
              type="range"
              aria-label="Teleprompter font size"
              min={16}
              max={48}
              step={1}
              value={fontSize}
              onChange={(e) => onChangeFontSize(Number(e.target.value))}
              className="w-full accent-[#B91C1C] dark:accent-white"
            />
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.min(48, fontSize + 2))}
              aria-label="Increase font size"
              className="w-7 h-7 rounded dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white inline-flex items-center justify-center text-[11px] font-bold shrink-0 cursor-pointer"
            >
              A+
            </button>
            <span className="font-mono-tabular text-[11px] text-zinc-200 w-10 text-right shrink-0">
              {fontSize}px
            </span>
          </div>

          {/* Scrim Opacity & Utility Toggles */}
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="whitespace-nowrap dark:font-mono-tabular dark:uppercase">Opacity</span>
              <input
                type="range"
                aria-label="Overlay opacity"
                min={45}
                max={95}
                value={backdropOpacity}
                onChange={(e) => setBackdropOpacity(Number(e.target.value))}
                className="w-16 accent-[#B91C1C] dark:accent-white"
              />
              <span className="font-mono-tabular w-8 text-zinc-300">{backdropOpacity}%</span>
            </label>
            <button
              type="button"
              onClick={() => setMirrored((m) => !m)}
              className={`px-2.5 py-1 rounded dark:rounded-xs border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                mirrored
                  ? 'border-[#B91C1C] bg-[#B91C1C]/30 dark:border-white dark:bg-white dark:text-black text-white'
                  : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800 dark:hover:border-white'
              }`}
            >
              Mirror
            </button>
            <button
              type="button"
              onClick={onCopyScript}
              className="px-2.5 py-1 rounded dark:rounded-xs border border-zinc-700 text-zinc-300 hover:bg-zinc-800 dark:hover:border-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
          </div>
        </div>

        {/* Script Viewport with Focal Eye-Line Band */}
        <div
          className={`relative overflow-hidden ${
            isTopStrip ? 'h-[300px] sm:h-[340px]' : 'flex-1'
          }`}
        >
          {/* Subtle Eye-Line Reading Guide near upper-third (keeps eyes close to webcam) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[24%] h-16 border-y border-red-500/35 bg-red-500/[0.06] dark:border-white/30 dark:bg-white/[0.05] z-10"
          />

          {/* 3-2-1 Countdown Overlay */}
          {countdown !== null && (
            <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center gap-2">
              <div className="text-xs font-semibold tracking-wide text-red-300 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                Starting recording &amp; teleprompter...
              </div>
              <span className="font-mono-tabular text-7xl font-black text-white">
                {countdown}
              </span>
            </div>
          )}

          {/* Optional Live Camera Picture-in-Picture when recording in full overlay */}
          {!isTopStrip && captureSource === 'camera' && liveStream && (
            <div className="hidden sm:block absolute bottom-4 right-5 z-20 w-44 aspect-video rounded-lg dark:rounded-xs overflow-hidden border border-zinc-700 shadow-xl bg-black">
              <video
                ref={pipVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Scrolling Spoken Script */}
          <div
            ref={scrollContainerRef}
            className={`h-full overflow-y-auto px-5 sm:px-10 py-12 ${
              mirrored ? '-scale-x-100' : ''
            }`}
          >
            <div className="max-w-3xl mx-auto space-y-8 pb-48">
              {module.chapters.map((ch) => (
                <div
                  key={ch.id}
                  className="space-y-2.5 pb-6 border-b border-zinc-800/80"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-red-400 dark:text-white font-bold">
                    <span>{ch.timecode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.heading}</span>
                  </div>
                  <div className="text-xs font-semibold text-amber-300 dark:text-zinc-400 dark:font-mono-tabular">
                    {ch.screenCue}
                  </div>
                  <p
                    className="text-white leading-relaxed font-medium tracking-[0.01em]"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {ch.spokenText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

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

  // Teleprompter state (shared across inline studio & screen overlay)
  const [prompterScrolling, setPrompterScrolling] = useState(false);
  const [prompterSpeed, setPrompterSpeed] = useState(32); // px/sec
  const [prompterFontSize, setPrompterFontSize] = useState(24);
  const [teleprompterOverlayOpen, setTeleprompterOverlayOpen] = useState(false);
  const [autoOpenOverlayOnRecord, setAutoOpenOverlayOnRecord] = useState(true);
  const prompterRef = useRef<HTMLDivElement | null>(null);

  // In-app Video Recorder state
  const [captureSource, setCaptureSource] = useState<'camera' | 'screen'>('camera');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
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

  // Smooth inline teleprompter auto-scroll (paused when overlay owns the scroll loop)
  useEffect(() => {
    if (!prompterScrolling || teleprompterOverlayOpen) return;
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
  }, [prompterScrolling, prompterSpeed, teleprompterOverlayOpen]);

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
      setLiveStream(stream);
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }
      if (autoOpenOverlayOnRecord) {
        setTeleprompterOverlayOpen(true);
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
        setLiveStream(null);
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
      setLiveStream(null);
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
          <h1 className="font-editorial text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Heritage Workflow Training Academy
          </h1>
          <p className="text-sm text-neutral-600 dark:text-zinc-400 mt-0.5">
            Step-by-step workflow lessons with spoken teleprompter scripts, in-app video studio, hands-on drills, and team certification.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-lg font-bold font-mono-tabular text-emerald-600 dark:text-white">
              {certifiedCount} / {HERITAGE_TRAINING_MODULES.length}
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:text-[10px]">
              Modules Certified
            </div>
          </div>

          <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs">
            <button
              type="button"
              onClick={() => setStudioMode('learn')}
              className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold cursor-pointer transition-colors ${
                studioMode === 'learn'
                  ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Watch &amp; Practice
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('studio')}
              className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold cursor-pointer transition-colors ${
                studioMode === 'studio'
                  ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Script &amp; Video Studio
            </button>
          </div>
        </div>
      </div>

      {/* Quick-Start Orientation Strip */}
      <div className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-neutral-700 dark:text-zinc-300">
          <strong className="text-[#B91C1C] dark:text-white dark:font-mono-tabular">Quick-Start Daily Rhythm:</strong>{' '}
          Sign in with your Google seat, run your Morning &amp; Afternoon 30-minute call sprints inside <strong>Calls</strong>, then complete the 3 core workflow certifications below.
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('calls')}
          className="text-[#B91C1C] dark:text-white font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
              className={`text-left rounded-xl dark:rounded-xs border p-4 transition-colors cursor-pointer space-y-2 ${
                isSelected
                  ? 'bg-red-50/70 dark:bg-[#171717] border-[#B91C1C] dark:border-white'
                  : 'bg-white dark:bg-[#0E0E0E] border-neutral-200 dark:border-zinc-800 hover:border-red-300 dark:hover:border-zinc-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-tabular font-bold text-[#B91C1C] dark:text-white">
                  MODULE {mod.order} · {mod.durationLabel}
                </span>
                {prog?.quizPassed ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-white">
                    <Award className="w-3.5 h-3.5" /> Certified
                  </span>
                ) : hasSharedVideo ? (
                  <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-zinc-400">
                    <Film className="w-3 h-3" /> Video Live
                  </span>
                ) : (
                  <span className="text-neutral-500 dark:text-zinc-400">Script Ready</span>
                )}
              </div>
              <div className="font-editorial text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                {mod.title}
              </div>
              <div className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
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
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-tabular font-semibold text-[#B91C1C] dark:text-zinc-400">
                    MODULE {activeModule.order} TRAINING VIDEO
                  </div>
                  <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    {activeModule.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStudioMode('studio')}
                  className="px-3 py-1.5 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 hover:bg-neutral-50 dark:hover:bg-zinc-900 dark:hover:border-white text-xs font-semibold text-neutral-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Video className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white" />
                  {hasAnyVideo ? 'Replace / Record Video' : 'Record or Add Video'}
                </button>
              </div>

              {/* Embedded Video Stage */}
              <div className="aspect-video w-full bg-[#090909] relative flex items-center justify-center">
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
                    <div className="w-12 h-12 rounded-xl dark:rounded-xs bg-[#B91C1C]/20 border border-[#B91C1C]/40 dark:bg-[#141414] dark:border-zinc-700 flex items-center justify-center mx-auto">
                      <Film className="w-6 h-6 text-red-400 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-editorial text-base font-bold text-white">
                        Your Heritage Training Script Is Ready to Record
                      </h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Open the built-in Teleprompter Studio to record this video with your camera or screen, upload an MP4/MOV file, or paste a shared YouTube, Loom, or Drive link for your whole team.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStudioMode('studio')}
                        className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ScrollText className="w-3.5 h-3.5" />
                        Open Teleprompter &amp; Record
                      </button>
                      <label className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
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
                <div className="px-4 py-2.5 bg-neutral-50 dark:bg-[#0B0B0B] border-t border-neutral-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-neutral-600 dark:text-zinc-400 truncate">
                    Playing local video: <strong className="text-neutral-900 dark:text-white">{localVideoName}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadLocalVideo}
                      className="text-[#B91C1C] dark:text-white font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download File
                    </button>
                    <button
                      type="button"
                      onClick={handleClearLocalVideo}
                      className="text-neutral-500 dark:text-zinc-400 hover:text-red-500 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Spoken Script Chapters Reference */}
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Spoken Video Script &amp; Screen Cues
                </h3>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTeleprompterOverlayOpen(true)}
                    className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Launch Teleprompter Overlay
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="text-xs font-semibold text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Script
                  </button>
                </div>
              </div>
              <div className="divide-y divide-neutral-200 dark:divide-zinc-800">
                {activeModule.chapters.map((ch) => (
                  <div key={ch.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">
                        {ch.heading}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#B91C1C] dark:text-zinc-300 font-semibold">
                        {ch.timecode}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-amber-700 dark:text-zinc-400 dark:font-mono-tabular">
                      {ch.screenCue}
                    </div>
                    <p className="text-xs text-neutral-700 dark:text-zinc-300 leading-relaxed">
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
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                  Hands-On Workflow Drill
                </h3>
                <span className="font-mono-tabular text-xs font-semibold text-[#B91C1C] dark:text-white">
                  {activeProgress.completedStepIds.length}/{activeModule.steps.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {activeModule.steps.map((step) => {
                  const checked = activeProgress.completedStepIds.includes(step.id);
                  return (
                    <div
                      key={step.id}
                      className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 dark:bg-[#0B0B0B] p-3 space-y-1.5"
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleStep(activeModule.id, step.id)}
                          className="mt-0.5 h-4 w-4 rounded accent-[#B91C1C] dark:accent-white"
                        />
                        <div className="space-y-0.5">
                          <div
                            className={`text-xs font-semibold ${
                              checked
                                ? 'line-through text-neutral-400 dark:text-zinc-500'
                                : 'text-neutral-900 dark:text-white'
                            }`}
                          >
                            {step.label}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-zinc-400 leading-relaxed">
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
                className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>{activeModule.practiceCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Question Certification Check */}
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                  Workflow Certification Check
                </h3>
                {activeProgress.quizPassed && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-white dark:font-mono-tabular">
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
                      <div className="text-xs font-semibold text-neutral-900 dark:text-white">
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
                              className={`w-full text-left px-3 py-2 rounded-lg dark:rounded-xs border text-xs transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#B91C1C] bg-red-50/70 dark:border-white dark:bg-[#171717] text-neutral-900 dark:text-white font-semibold'
                                  : 'border-neutral-200 dark:border-zinc-800 text-neutral-700 dark:text-zinc-300 hover:bg-neutral-50 dark:hover:bg-[#141414]'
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
                              ? 'text-emerald-600 dark:text-white'
                              : 'text-amber-600 dark:text-zinc-400'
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
                className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs border border-[#B91C1C] text-[#B91C1C] dark:text-white dark:border-white hover:bg-red-50 dark:hover:bg-white dark:hover:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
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
          <div className="lg:col-span-7 bg-[#090909] text-white border border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-[#0E0E0E]">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-red-400 dark:text-white" />
                <span className="text-xs font-bold">
                  Teleprompter — Module {activeModule.order}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTeleprompterOverlayOpen(true)}
                  className="px-3 py-1.5 rounded-md dark:rounded-xs bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" /> Screen Overlay
                </button>
                <button
                  type="button"
                  onClick={() => setPrompterScrolling((v) => !v)}
                  className="px-3 py-1.5 rounded-md dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-[#171717] dark:hover:bg-zinc-800 dark:border dark:border-zinc-600 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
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
                  className="px-2.5 py-1.5 rounded-md dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-xs inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Top
                </button>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="px-2.5 py-1.5 rounded-md dark:rounded-xs border border-zinc-700 hover:bg-zinc-800 dark:hover:border-white text-xs inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
            </div>

            {/* Speed & Size Sliders */}
            <div className="px-4 py-2.5 border-b border-zinc-800 bg-[#0B0B0B] grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11px] text-zinc-400">
              <label className="flex items-center gap-2">
                <span className="whitespace-nowrap">Scroll Speed</span>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={2}
                  value={prompterSpeed}
                  onChange={(e) => setPrompterSpeed(Number(e.target.value))}
                  className="w-full accent-[#B91C1C] dark:accent-white"
                />
                <span className="font-mono-tabular text-zinc-200 w-12 text-right shrink-0">
                  {prompterSpeed} px/s
                </span>
              </label>
              <label className="flex items-center gap-2">
                <span className="whitespace-nowrap">Text Size</span>
                <input
                  type="range"
                  min={16}
                  max={48}
                  value={prompterFontSize}
                  onChange={(e) => setPrompterFontSize(Number(e.target.value))}
                  className="w-full accent-[#B91C1C] dark:accent-white"
                />
                <span className="font-mono-tabular text-zinc-200 w-9 text-right shrink-0">
                  {prompterFontSize}px
                </span>
              </label>
            </div>

            {/* Scrolling Script Viewport */}
            <div
              ref={prompterRef}
              className="h-[420px] overflow-y-auto px-6 py-6 space-y-6 scroll-smooth"
            >
              {activeModule.chapters.map((ch) => (
                <div key={ch.id} className="space-y-2 pb-4 border-b border-zinc-800/80">
                  <div className="text-xs font-mono-tabular font-bold text-red-400 dark:text-white">
                    {ch.timecode} · {ch.heading}
                  </div>
                  <div className="text-xs font-semibold text-amber-300 dark:text-zinc-400 dark:font-mono-tabular">
                    {ch.screenCue}
                  </div>
                  <p
                    className="leading-relaxed text-zinc-100"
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
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                  1. Record Using Script
                </h3>
                {isRecording && (
                  <span className="font-mono-tabular text-xs font-bold text-[#B91C1C] dark:text-white inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-white animate-pulse" />
                    REC {fmtMMSS(recordingSec)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCaptureSource('camera')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                    captureSource === 'camera'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C] dark:bg-white dark:text-black dark:border-white'
                      : 'border-neutral-200 dark:border-zinc-700 text-neutral-700 dark:text-zinc-300 dark:hover:border-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" /> Camera + Mic
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCaptureSource('screen')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg dark:rounded-xs text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                    captureSource === 'screen'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C] dark:bg-white dark:text-black dark:border-white'
                      : 'border-neutral-200 dark:border-zinc-700 text-neutral-700 dark:text-zinc-300 dark:hover:border-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Screen + Mic
                </button>
              </div>

              <div className="relative aspect-video rounded-lg dark:rounded-xs overflow-hidden bg-black border border-zinc-800 flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {countdown !== null && (
                  <div className="absolute inset-0 bg-black/75 flex items-center justify-center">
                    <span className="font-mono-tabular text-5xl font-bold text-white">
                      {countdown}
                    </span>
                  </div>
                )}
                {!isRecording && countdown === null && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400 px-4 text-center">
                    Click Start Recording below — teleprompter auto-scroll starts after 3-2-1 countdown.
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoOpenOverlayOnRecord}
                  onChange={(e) => setAutoOpenOverlayOnRecord(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#B91C1C] dark:accent-white"
                />
                <span>Open Screen Overlay Teleprompter automatically while recording</span>
              </label>

              <button
                type="button"
                onClick={isRecording ? stopInAppRecording : startInAppRecording}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg dark:rounded-xs text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  isRecording
                    ? 'bg-neutral-900 hover:bg-neutral-800 dark:bg-[#171717] dark:hover:bg-zinc-800 dark:border dark:border-white text-white'
                    : 'bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black'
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
            <div className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-2.5">
              <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                2. Upload a Video File
              </h3>
              <p className="text-xs text-neutral-500 dark:text-zinc-400">
                Recorded on your phone or camera? Attach an MP4, MOV, or WebM directly into Module {activeModule.order}.
              </p>
              <label className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs border border-dashed border-neutral-300 dark:border-zinc-700 hover:border-[#B91C1C] dark:hover:border-white text-xs font-semibold text-neutral-800 dark:text-zinc-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#B91C1C] dark:text-white" />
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
              className="bg-white dark:bg-[#0E0E0E] border border-neutral-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-3"
            >
              <div>
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                  3. Share Hosted Video Link with Team
                </h3>
                <p className="text-xs text-neutral-500 dark:text-zinc-400 mt-0.5">
                  Paste a YouTube, Loom, Vimeo, Google Drive, or direct HTTPS MP4 URL so all 4+ team members play it automatically on phone &amp; computer.
                </p>
              </div>
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://www.loom.com/share/... or https://youtu.be/..."
                disabled={!isAdmin}
                className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-neutral-50 dark:bg-[#070707] px-3 py-2 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white disabled:opacity-60"
              />
              {isAdmin ? (
                <button
                  type="submit"
                  disabled={publishingUrl}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Link2 className="w-4 h-4" />
                  {publishingUrl ? 'Publishing Link...' : 'Publish Shared Video to Team'}
                </button>
              ) : (
                <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                  Only team admins can publish shared links across all seats.
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Screen-Overlay Teleprompter Component */}
      <Teleprompter
        isOpen={teleprompterOverlayOpen}
        module={activeModule}
        isScrolling={prompterScrolling}
        speed={prompterSpeed}
        fontSize={prompterFontSize}
        isRecording={isRecording}
        recordingSec={recordingSec}
        countdown={countdown}
        captureSource={captureSource}
        liveStream={liveStream}
        onToggleScroll={() => setPrompterScrolling((v) => !v)}
        onChangeSpeed={setPrompterSpeed}
        onChangeFontSize={setPrompterFontSize}
        onStartRecording={startInAppRecording}
        onStopRecording={stopInAppRecording}
        onCopyScript={handleCopyScript}
        onClose={() => {
          setTeleprompterOverlayOpen(false);
          if (!isRecording) setPrompterScrolling(false);
        }}
      />
    </div>
  );
};
