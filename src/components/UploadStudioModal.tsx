import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Grid,
  Hash,
  Image as ImageIcon,
  Lightbulb,
  ListPlus,
  Mic,
  MicOff,
  Music2,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Smile,
  Sparkles,
  Type,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import type { AppConfig, CreatorSeries, UserProfile, VideoPost } from '../types';

type StudioStep = 'camera' | 'preview' | 'post';
type FilterKey = 'normal' | 'cinema' | 'gold' | 'noir' | 'vivid';

const FILTER_MAP: Record<FilterKey, { label: string; css: string }> = {
  normal: { label: 'Normal', css: 'none' },
  cinema: { label: 'Cinema', css: 'contrast(1.14) saturate(1.12) brightness(0.96)' },
  gold: { label: 'Amber Gold', css: 'sepia(0.28) saturate(1.35) contrast(1.06)' },
  noir: { label: 'Obsidian', css: 'grayscale(0.92) contrast(1.22)' },
  vivid: { label: 'Vivid', css: 'saturate(1.45) contrast(1.1)' },
};

const AUDIO_TRACKS = [
  'Original Sound',
  'Munnar Mist (Ambient)',
  'Kochi Beat Drop',
  'Warm Acoustic Guitar',
  'Cinematic Pulse',
];

const REEL_IDEAS = [
  'Behind the scenes of your day',
  '15-second transition or outfit reveal',
  'Quick tip or skill tutorial',
  'Sunset drive / nature cinematography',
];

const DRAFTS_STORAGE_KEY = 'mixmeda_upload_drafts_v1';

interface SavedDraft {
  id: string;
  caption: string;
  overlayText: string;
  category: string;
  language: string;
  audioTrack: string;
  madeWithAi: boolean;
  savedAt: string;
}

interface UploadStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  series: CreatorSeries[];
  config: AppConfig;
  users?: UserProfile[];
  onPublished: (video: VideoPost) => void;
}

export function UploadStudioModal({
  isOpen,
  onClose,
  currentUser,
  series,
  config,
  users = [],
  onPublished,
}: UploadStudioModalProps) {
  const [step, setStep] = useState<StudioStep>('camera');

  // Step 1: Camera & Capture State
  const [captureMode, setCaptureMode] = useState<'camera' | 'live'>('camera');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [flashOn, setFlashOn] = useState(false);
  const [videoLengthSec, setVideoLengthSec] = useState<15 | 60 | 180>(15);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState(0);
  const [beautify, setBeautify] = useState(true);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState(AUDIO_TRACKS[0]);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('normal');
  const [cameraPanel, setCameraPanel] = useState<'none' | 'audio' | 'lenses' | 'ideas'>('none');
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);

  // Media Buffer & Preview State
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [mediaType, setMediaType] = useState<'video' | 'image'>('video');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');

  // Step 2: Preview & Edit Tools
  const [sticker, setSticker] = useState('');
  const [voiceoverMuted, setVoiceoverMuted] = useState(false);
  const [frameFit, setFrameFit] = useState<'cover' | 'contain'>('cover');
  const [overlayText, setOverlayText] = useState('');
  const [clipTrimNote, setClipTrimNote] = useState('');
  const [editDrawer, setEditDrawer] = useState<'none' | 'clips' | 'music' | 'text' | 'sticker'>(
    'none'
  );

  // Step 3: Post & Publish State
  const [caption, setCaption] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [category, setCategory] = useState(
    config.categories.find((c) => c !== 'All') || 'Short Films & Acting'
  );
  const [language, setLanguage] = useState(config.languages[0] || 'Malayalam');
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [collaborator, setCollaborator] = useState('');
  const [madeWithAi, setMadeWithAi] = useState(false);
  const [requestPromote, setRequestPromote] = useState(false);
  const [postDrawer, setPostDrawer] = useState<
    'none' | 'hashtags' | 'friends' | 'settings' | 'playlist' | 'collaborator'
  >('none');

  // Upload & Draft State
  const [publishing, setPublishing] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const [error, setError] = useState('');
  const [draftNotice, setDraftNotice] = useState('');
  const [drafts, setDrafts] = useState<SavedDraft[]>(() => {
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedDraft[]) : [];
    } catch {
      return [];
    }
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopCameraStream = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraAvailable(false);
  }, []);

  const resetAll = useCallback(() => {
    stopCameraStream();
    if (localPreviewUrl && localPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setStep('camera');
    setRecording(false);
    setRecordElapsed(0);
    setCountdown(0);
    setMediaFile(null);
    setLocalPreviewUrl('');
    setCoverFile(null);
    setCoverPreviewUrl('');
    setSticker('');
    setOverlayText('');
    setClipTrimNote('');
    setCaption('');
    setCustomTitle('');
    setCollaborator('');
    setMadeWithAi(false);
    setRequestPromote(false);
    setEditDrawer('none');
    setPostDrawer('none');
    setCameraPanel('none');
    setError('');
    setPublishing(false);
    setUploadPercent(0);
    setUploadStage('');
  }, [coverPreviewUrl, localPreviewUrl, stopCameraStream]);

  // Start / Stop live camera feed when on Step 1
  useEffect(() => {
    if (!isOpen || step !== 'camera' || captureMode !== 'camera') {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraAvailable(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 720 }, height: { ideal: 1280 } },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setCameraAvailable(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraAvailable(false);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isOpen, step, captureMode, facingMode, stopCameraStream]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (publishing) return;
    resetAll();
    onClose();
  };

  const captureFirstVideoFrame = (videoUrl: string) => {
    const tempVideo = document.createElement('video');
    tempVideo.src = videoUrl;
    tempVideo.muted = true;
    tempVideo.playsInline = true;
    tempVideo.currentTime = 0.3;
    tempVideo.onloadeddata = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = tempVideo.videoWidth || 720;
        canvas.height = tempVideo.videoHeight || 1280;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
          setCoverPreviewUrl(canvas.toDataURL('image/jpeg', 0.85));
        }
      } catch {
        // ignore canvas capture errors
      }
    };
  };

  const acceptPickedFile = (file: File) => {
    setError('');
    if (localPreviewUrl && localPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v|3gp)$/i.test(file.name);
    setMediaFile(file);
    setLocalPreviewUrl(url);
    setMediaType(isVideo ? 'video' : 'image');
    if (isVideo) {
      captureFirstVideoFrame(url);
    } else {
      setCoverPreviewUrl(url);
    }
    stopCameraStream();
    setStep('preview');
  };

  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    acceptPickedFile(file);
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const beginActualRecording = () => {
    if (!streamRef.current) {
      // No camera stream available — open phone gallery cleanly
      galleryInputRef.current?.click();
      return;
    }
    chunksRef.current = [];
    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const recorder = supportedMime
      ? new MediaRecorder(streamRef.current, { mimeType: supportedMime })
      : new MediaRecorder(streamRef.current);

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };

    recorder.onstop = () => {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setRecording(false);
      const blobType = recorder.mimeType || 'video/webm';
      const ext = blobType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunksRef.current, { type: blobType });
      if (blob.size > 0) {
        const recordedFile = new File([blob], `mixmeda_reel_${Date.now()}.${ext}`, {
          type: blobType,
        });
        acceptPickedFile(recordedFile);
      }
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
    setRecordElapsed(0);

    recordTimerRef.current = setInterval(() => {
      setRecordElapsed((prev) => {
        const next = prev + 1;
        if (next >= videoLengthSec) {
          recorder.stop();
        }
        return next;
      });
    }, 1000);
  };

  const handleRecordButton = () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!cameraAvailable) {
      galleryInputRef.current?.click();
      return;
    }
    if (timerSec > 0 && countdown === 0) {
      setCountdown(timerSec);
      countdownTimerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (countdownTimerRef.current) {
              clearInterval(countdownTimerRef.current);
              countdownTimerRef.current = null;
            }
            beginActualRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return;
    }
    beginActualRecording();
  };

  const handleSaveDraft = () => {
    const newDraft: SavedDraft = {
      id: `draft_${Date.now()}`,
      caption,
      overlayText,
      category,
      language,
      audioTrack: selectedAudio,
      madeWithAi,
      savedAt: new Date().toISOString(),
    };
    const nextDrafts = [newDraft, ...drafts].slice(0, 10);
    setDrafts(nextDrafts);
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(nextDrafts));
    } catch {
      // ignore storage errors
    }
    setDraftNotice('Saved to Drafts!');
    setTimeout(() => {
      setDraftNotice('');
      handleClose();
    }, 900);
  };

  const handlePublish = async () => {
    if (!mediaFile) {
      setError('Please select or record a video first.');
      return;
    }
    setError('');
    setPublishing(true);
    setUploadPercent(0);
    setUploadStage('Uploading video...');

    try {
      const endpoint =
        config.backendStorage.provider === 'custom-rest' && config.backendStorage.uploadEndpoint
          ? config.backendStorage.uploadEndpoint
          : '/api/upload';

      const uploaded = await api.uploadMedia(mediaFile, endpoint, (pct) => {
        setUploadPercent(pct);
        if (pct >= 100) {
          setUploadStage(
            mediaType === 'video' ? 'Converting to 720p HD...' : 'Optimizing photo...'
          );
        }
      });

      let finalThumbnail = uploaded.thumbnailUrl || uploaded.url;
      if (coverFile) {
        setUploadStage('Uploading cover...');
        const coverUploaded = await api.uploadMedia(coverFile, endpoint);
        finalThumbnail = coverUploaded.url;
      }

      setUploadStage('Publishing to mixmeda...');
      const mySeries = series.filter((s) => s.creatorId === currentUser.id);
      const chosenSeries = mySeries.find((s) => s.id === selectedSeriesId);

      const cleanCaption = [
        caption.trim(),
        collaborator.trim() ? `with @${collaborator.trim().replace(/^@/, '')}` : '',
        selectedAudio !== AUDIO_TRACKS[0] ? `♪ ${selectedAudio}` : '',
        madeWithAi ? '#MadeWithAI' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const derivedTitle =
        customTitle.trim() ||
        overlayText.trim() ||
        caption
          .trim()
          .split('\n')[0]
          .replace(/[#@]\S+/g, '')
          .trim()
          .slice(0, 60) ||
        mediaFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') ||
        'mixmeda Reel';

      const { video } = await api.createVideo({
        creatorId: currentUser.id,
        title: derivedTitle,
        caption: cleanCaption,
        category,
        language,
        mediaUrl: uploaded.url,
        thumbnailUrl: finalThumbnail,
        mediaType: uploaded.mediaType,
        durationLabel: uploaded.durationLabel || clipTrimNote || undefined,
        seriesId: chosenSeries?.id,
        seriesTitle: chosenSeries?.title,
        requestPromote,
      });

      onPublished(video);
      resetAll();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload & publish reel');
      setPublishing(false);
    }
  };

  const mySeries = series.filter((s) => s.creatorId === currentUser.id);
  const progressPercent = recording
    ? Math.min(100, Math.round((recordElapsed / videoLengthSec) * 100))
    : step === 'camera'
    ? 28
    : step === 'preview'
    ? 66
    : 100;

  const activeFilterCss = `${FILTER_MAP[activeFilter].css === 'none' ? '' : FILTER_MAP[activeFilter].css} ${
    beautify ? 'brightness(1.06) contrast(0.97)' : ''
  }`.trim();

  return (
    <div className="fixed inset-0 z-50 bg-black flex justify-center">
      {/* Hidden File Pickers for Phone Gallery & Cover */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="video/*,image/*"
        onChange={handleGalleryFileChange}
        className="hidden"
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverFileChange}
        className="hidden"
      />

      <div className="relative w-full max-w-[460px] h-[100dvh] bg-black text-white flex flex-col overflow-hidden">
        {/* ================================================================ */}
        {/* STEP 1: CAMERA / RECORD / GALLERY CAPTURE (Screenshot 3)         */}
        {/* ================================================================ */}
        {step === 'camera' && (
          <div className="relative flex-1 flex flex-col justify-between bg-black overflow-hidden">
            {/* Live Camera Video or Dark Viewfinder */}
            {cameraAvailable && captureMode === 'camera' ? (
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                style={{
                  filter: activeFilterCss || 'none',
                  transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-black flex flex-col items-center justify-center px-6 text-center pointer-events-none">
                {captureMode === 'live' ? (
                  <div className="space-y-2">
                    <div className="w-14 h-14 rounded-full bg-amber-400/15 border border-amber-400/40 flex items-center justify-center mx-auto text-amber-400">
                      <Zap className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-bold text-white">Go Live on mixmeda</div>
                    <p className="text-xs text-zinc-400">
                      Switch to Camera or tap Gallery below to pick and publish a 720p reel.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5 opacity-60">
                    <div className="text-xs text-zinc-500">
                      Tap Record or pick a video from Gallery
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Flash light tint when enabled */}
            {flashOn && (
              <div className="absolute inset-0 bg-white/10 pointer-events-none" />
            )}

            {/* Countdown overlay */}
            {countdown > 0 && (
              <div className="absolute inset-0 z-30 bg-black/50 flex items-center justify-center">
                <div className="font-display text-7xl font-extrabold text-amber-400 animate-pulse">
                  {countdown}
                </div>
              </div>
            )}

            {/* Top Progress Line + Close / Flip / Flash */}
            <div className="relative z-20 pt-2 px-4 space-y-3">
              <div className="w-full h-[3px] bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-start justify-between">
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close camera studio"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/10"
                >
                  <X className="w-6 h-6" />
                </button>

                {recording && (
                  <div className="px-3 py-1 rounded-full bg-rose-600/90 text-white text-xs font-bold tabular-nums flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>
                      {recordElapsed}s / {videoLengthSec === 180 ? '3m' : `${videoLengthSec}s`}
                    </span>
                  </div>
                )}

                <div className="flex flex-col items-center gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
                    }
                    aria-label="Flip camera"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlashOn((f) => !f)}
                    aria-label="Toggle flash"
                    className={`w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 ${
                      flashOn ? 'text-amber-400' : 'text-white'
                    }`}
                  >
                    <Zap className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Vertical Tools Column (Audio, Video Length, Timer, Beautify, More) */}
            <div className="relative z-20 flex-1 flex items-center justify-end pr-4">
              <div className="flex flex-col items-end gap-4">
                <button
                  type="button"
                  onClick={() => setCameraPanel((p) => (p === 'audio' ? 'none' : 'audio'))}
                  className="flex items-center gap-2.5 text-white hover:text-amber-300"
                >
                  <span className="text-xs font-semibold drop-shadow">
                    {selectedAudio === AUDIO_TRACKS[0] ? 'Audio' : selectedAudio}
                  </span>
                  <div className="w-9 h-9 rounded-full bg-black/40 border border-white/15 flex items-center justify-center">
                    <Music2 className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setVideoLengthSec((s) => (s === 15 ? 60 : s === 60 ? 180 : 15))
                  }
                  className="flex items-center gap-2.5 text-white hover:text-amber-300"
                >
                  <span className="text-xs font-semibold drop-shadow">Video Length</span>
                  <div className="w-9 h-9 rounded-full bg-black/40 border-2 border-white flex items-center justify-center text-[11px] font-bold">
                    {videoLengthSec === 180 ? '3m' : videoLengthSec}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
                  className="flex items-center gap-2.5 text-white hover:text-amber-300"
                >
                  <span className="text-xs font-semibold drop-shadow">
                    {timerSec > 0 ? `Timer ${timerSec}s` : 'Timer'}
                  </span>
                  <div
                    className={`w-9 h-9 rounded-full bg-black/40 border flex items-center justify-center ${
                      timerSec > 0
                        ? 'border-amber-400 text-amber-400'
                        : 'border-white/15 text-white'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setBeautify((b) => !b)}
                  className="flex items-center gap-2.5 text-white hover:text-amber-300"
                >
                  <span className="text-xs font-semibold drop-shadow">Beautify</span>
                  <div className="relative w-9 h-9 rounded-full bg-black/40 border border-white/15 flex items-center justify-center">
                    <Smile className="w-4 h-4" />
                    {beautify && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-black" />
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setShowMoreTools((m) => !m)}
                  className="flex items-center gap-2.5 text-white hover:text-amber-300"
                >
                  <span className="text-xs font-semibold drop-shadow">More</span>
                  <div className="w-9 h-9 rounded-full bg-black/40 border border-white/15 flex items-center justify-center">
                    {showMoreTools ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {showMoreTools && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter((f) => (f === 'cinema' ? 'normal' : 'cinema'))}
                    className="flex items-center gap-2.5 text-amber-300"
                  >
                    <span className="text-xs font-semibold drop-shadow">
                      {FILTER_MAP[activeFilter].label}
                    </span>
                    <div className="w-9 h-9 rounded-full bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                      <Palette className="w-4 h-4" />
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Expandable Camera Sub-Panels (Audio / Lenses / Ideas) */}
            {cameraPanel !== 'none' && (
              <div className="relative z-30 mx-4 mb-3 p-3.5 rounded-2xl bg-[#121216]/95 border border-white/15 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    {cameraPanel === 'audio'
                      ? 'Select Background Audio'
                      : cameraPanel === 'lenses'
                      ? 'Select Camera Lens Filter'
                      : 'Reel Ideas & Saved Drafts'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCameraPanel('none')}
                    className="text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {cameraPanel === 'audio' && (
                  <div className="flex flex-wrap gap-1.5">
                    {AUDIO_TRACKS.map((track) => (
                      <button
                        key={track}
                        type="button"
                        onClick={() => {
                          setSelectedAudio(track);
                          setCameraPanel('none');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          selectedAudio === track
                            ? 'bg-amber-400 text-black border-amber-400'
                            : 'bg-black/60 text-zinc-200 border-white/10'
                        }`}
                      >
                        {track}
                      </button>
                    ))}
                  </div>
                )}

                {cameraPanel === 'lenses' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(FILTER_MAP) as FilterKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setActiveFilter(key);
                          setCameraPanel('none');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          activeFilter === key
                            ? 'bg-amber-400 text-black border-amber-400'
                            : 'bg-black/60 text-zinc-200 border-white/10'
                        }`}
                      >
                        {FILTER_MAP[key].label}
                      </button>
                    ))}
                  </div>
                )}

                {cameraPanel === 'ideas' && (
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {REEL_IDEAS.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          setOverlayText(idea);
                          setCameraPanel('none');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl bg-black/50 hover:bg-white/10 border border-white/10 text-xs text-zinc-200"
                      >
                        💡 {idea}
                      </button>
                    ))}
                    {drafts.length > 0 && (
                      <div className="pt-1 border-t border-white/10 space-y-1">
                        <div className="text-[11px] font-bold text-zinc-400">
                          Saved Drafts ({drafts.length})
                        </div>
                        {drafts.slice(0, 3).map((d) => (
                          <div
                            key={d.id}
                            className="px-2.5 py-1.5 rounded-lg bg-black/50 text-[11px] text-zinc-300 truncate"
                          >
                            {d.caption || d.overlayText || d.category}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Controls: Lenses + Big Yellow Record Circle + Gallery / Live / Camera / Ideas */}
            <div className="relative z-20 pb-5 px-5 space-y-5 bg-gradient-to-t from-black via-black/80 to-transparent pt-6">
              <div className="flex items-center justify-center relative">
                <button
                  type="button"
                  onClick={() => setCameraPanel((p) => (p === 'lenses' ? 'none' : 'lenses'))}
                  className="absolute left-6 flex flex-col items-center gap-1 text-white"
                >
                  <div className="w-10 h-10 rounded-xl border border-white/40 bg-black/60 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold">Lenses</span>
                </button>

                {/* Big Yellow/Orange Record Circle inside White Ring */}
                <button
                  type="button"
                  onClick={handleRecordButton}
                  aria-label={recording ? 'Stop recording' : 'Start recording or open gallery'}
                  className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center p-1 transition-transform active:scale-95"
                >
                  <span
                    className={`transition-all ${
                      recording
                        ? 'w-7 h-7 rounded-md bg-rose-500'
                        : 'w-full h-full rounded-full bg-amber-400'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                {/* Gallery Button */}
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="relative w-10 h-10 rounded-lg bg-zinc-800 border border-white/40 flex items-center justify-center overflow-visible">
                    <ImageIcon className="w-5 h-5 text-zinc-200" />
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-black flex items-center justify-center border border-black">
                      <Plus className="w-3 h-3 stroke-[3]" />
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-white">Gallery</span>
                </button>

                {/* Live / Camera Toggle */}
                <div className="flex items-center gap-6 text-sm font-bold">
                  <button
                    type="button"
                    onClick={() => setCaptureMode('live')}
                    className={`pb-1 transition-colors ${
                      captureMode === 'live'
                        ? 'text-white border-b-2 border-amber-400'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Live
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaptureMode('camera')}
                    className={`pb-1 transition-colors ${
                      captureMode === 'camera'
                        ? 'text-white border-b-2 border-amber-400'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Camera
                  </button>
                </div>

                {/* Ideas Button */}
                <button
                  type="button"
                  onClick={() => setCameraPanel((p) => (p === 'ideas' ? 'none' : 'ideas'))}
                  className="flex flex-col items-center gap-1 text-white"
                >
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center">
                    <Lightbulb className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-semibold">Ideas</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* STEP 2: FULLSCREEN VIDEO PREVIEW & EDITOR (Screenshot 2)         */}
        {/* ================================================================ */}
        {step === 'preview' && (
          <div className="relative flex-1 flex flex-col justify-between bg-black overflow-hidden">
            {/* Fullscreen Vertical Media Preview */}
            <div className="relative flex-1 bg-black overflow-hidden">
              {mediaType === 'video' ? (
                <video
                  src={localPreviewUrl}
                  autoPlay
                  loop
                  playsInline
                  muted={voiceoverMuted}
                  style={{ filter: activeFilterCss || 'none' }}
                  className={`w-full h-full ${
                    frameFit === 'cover' ? 'object-cover' : 'object-contain'
                  }`}
                />
              ) : (
                <img
                  src={localPreviewUrl}
                  alt="Preview"
                  style={{ filter: activeFilterCss || 'none' }}
                  className={`w-full h-full ${
                    frameFit === 'cover' ? 'object-cover' : 'object-contain'
                  }`}
                />
              )}

              {/* Live Text / Sticker Overlays */}
              {(overlayText || sticker) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-6 gap-2">
                  {sticker && <div className="text-5xl drop-shadow-lg">{sticker}</div>}
                  {overlayText && (
                    <div className="px-4 py-2 rounded-xl bg-black/65 backdrop-blur-sm border border-white/15 text-white font-display font-bold text-base text-center shadow-lg">
                      {overlayText}
                    </div>
                  )}
                </div>
              )}

              {/* Top Left Back Arrow */}
              <button
                type="button"
                onClick={() => setStep('camera')}
                aria-label="Back to camera"
                className="absolute top-4 left-4 z-20 w-10 h-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              {/* Right Floating Side Icons (Sticker, Filter, Mic, Frame) */}
              <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setEditDrawer((d) => (d === 'sticker' ? 'none' : 'sticker'))
                  }
                  aria-label="Add sticker"
                  className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center border ${
                    sticker
                      ? 'bg-amber-400 text-black border-amber-400'
                      : 'bg-black/45 text-white border-white/15'
                  }`}
                >
                  <Smile className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const keys = Object.keys(FILTER_MAP) as FilterKey[];
                    const nextIdx = (keys.indexOf(activeFilter) + 1) % keys.length;
                    setActiveFilter(keys[nextIdx]);
                  }}
                  aria-label="Cycle color filter"
                  className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center border ${
                    activeFilter !== 'normal'
                      ? 'bg-amber-400 text-black border-amber-400'
                      : 'bg-black/45 text-white border-white/15'
                  }`}
                >
                  <Palette className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setVoiceoverMuted((m) => !m)}
                  aria-label="Toggle audio mute"
                  className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center border ${
                    voiceoverMuted
                      ? 'bg-rose-500 text-white border-rose-500'
                      : 'bg-black/45 text-white border-white/15'
                  }`}
                >
                  {voiceoverMuted ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFrameFit((f) => (f === 'cover' ? 'contain' : 'cover'))}
                  aria-label="Toggle frame fit"
                  className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center border ${
                    frameFit === 'contain'
                      ? 'bg-amber-400 text-black border-amber-400'
                      : 'bg-black/45 text-white border-white/15'
                  }`}
                >
                  <Grid className="w-5 h-5" />
                </button>
              </div>

              {/* Active Filter Toast Chip */}
              {activeFilter !== 'normal' && (
                <div className="absolute top-5 right-4 z-20 px-2.5 py-1 rounded-full bg-black/60 border border-white/15 text-[11px] font-semibold text-amber-300">
                  {FILTER_MAP[activeFilter].label}
                </div>
              )}

              {/* Contextual Editor Drawer (Clips / Music / Text / Sticker) */}
              {editDrawer !== 'none' && (
                <div className="absolute bottom-3 left-3 right-3 z-30 p-3.5 rounded-2xl bg-[#121216]/95 border border-white/15 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      {editDrawer === 'clips'
                        ? 'Edit / Replace Clip'
                        : editDrawer === 'music'
                        ? 'Select Music Track'
                        : editDrawer === 'sticker'
                        ? 'Pick Sticker Overlay'
                        : 'Add On-Screen Text'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditDrawer('none')}
                      className="text-zinc-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {editDrawer === 'clips' && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
                      >
                        Choose Another Video / Photo from Gallery
                      </button>
                      <input
                        type="text"
                        value={clipTrimNote}
                        onChange={(e) => setClipTrimNote(e.target.value)}
                        placeholder="Optional duration label (e.g. 0:15)"
                        className="w-full h-9 px-3 rounded-xl bg-black border border-white/10 text-xs text-white"
                      />
                    </div>
                  )}

                  {editDrawer === 'music' && (
                    <div className="flex flex-wrap gap-1.5">
                      {AUDIO_TRACKS.map((track) => (
                        <button
                          key={track}
                          type="button"
                          onClick={() => {
                            setSelectedAudio(track);
                            setEditDrawer('none');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                            selectedAudio === track
                              ? 'bg-amber-400 text-black border-amber-400'
                              : 'bg-black text-zinc-200 border-white/10'
                          }`}
                        >
                          {track}
                        </button>
                      ))}
                    </div>
                  )}

                  {editDrawer === 'text' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={overlayText}
                        onChange={(e) => setOverlayText(e.target.value)}
                        placeholder="Type title or text on video..."
                        className="flex-1 h-9 px-3 rounded-xl bg-black border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => setEditDrawer('none')}
                        className="px-3 h-9 rounded-xl bg-amber-400 text-black font-bold text-xs"
                      >
                        Done
                      </button>
                    </div>
                  )}

                  {editDrawer === 'sticker' && (
                    <div className="flex items-center gap-2">
                      {['🔥', '🎬', '✨', '❤️', '🎵'].map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setSticker((cur) => (cur === em ? '' : em));
                            setEditDrawer('none');
                          }}
                          className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border ${
                            sticker === em
                              ? 'bg-amber-400/20 border-amber-400'
                              : 'bg-black border-white/10'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                      {sticker && (
                        <button
                          type="button"
                          onClick={() => {
                            setSticker('');
                            setEditDrawer('none');
                          }}
                          className="px-2.5 h-10 rounded-xl bg-white/10 text-xs text-zinc-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Black Bar: Edit Clips | Music | Text | Yellow Next Button */}
            <div className="bg-black border-t border-white/10 px-4 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setEditDrawer((d) => (d === 'clips' ? 'none' : 'clips'))}
                  className="flex flex-col items-center gap-1 text-white hover:text-amber-400"
                >
                  <Scissors className="w-5 h-5" />
                  <span className="text-[11px] font-semibold">Edit Clips</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditDrawer((d) => (d === 'music' ? 'none' : 'music'))}
                  className="flex flex-col items-center gap-1 text-white hover:text-amber-400"
                >
                  <Music2 className="w-5 h-5" />
                  <span className="text-[11px] font-semibold">Music</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditDrawer((d) => (d === 'text' ? 'none' : 'text'))}
                  className="flex flex-col items-center gap-1 text-white hover:text-amber-400"
                >
                  <div className="w-6 h-6 rounded-md border border-white flex items-center justify-center">
                    <Type className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold">Text</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditDrawer('none');
                  setStep('post');
                }}
                className="px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* STEP 3: POST DETAILS, OPTIONS & AUTO-UPLOAD (Screenshot 1)       */}
        {/* ================================================================ */}
        {step === 'post' && (
          <div className="flex-1 flex flex-col justify-between bg-black overflow-hidden">
            {/* Top Navigation Bar */}
            <div className="px-4 pt-3 pb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('preview')}
                disabled={publishing}
                aria-label="Back to video preview"
                className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 disabled:opacity-40"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {mediaType === 'video' ? '720p Auto-Upload' : 'Publish Post'}
              </span>
              <div className="w-9" />
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                  {error}
                </div>
              )}

              {draftNotice && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-semibold">
                  {draftNotice}
                </div>
              )}

              {/* Top 2-Column Cover Preview + Caption Box */}
              <div className="flex gap-3 items-stretch">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="relative w-28 aspect-[3/4] rounded-xl overflow-hidden bg-[#121216] border border-white/15 shrink-0 group"
                >
                  {coverPreviewUrl ? (
                    <img
                      src={coverPreviewUrl}
                      alt="Selected cover"
                      className="w-full h-full object-cover"
                    />
                  ) : mediaType === 'video' ? (
                    <video
                      src={localPreviewUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={localPreviewUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                    <Play className="w-7 h-7 text-white fill-white/80" />
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-black/75 py-1.5 text-[11px] font-bold text-white text-center">
                    Select Cover
                  </div>
                </button>

                <div className="flex-1 rounded-xl border border-white/60 bg-black p-3 flex flex-col">
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write @ for tagging friends and # for hashtags"
                    className="flex-1 w-full bg-transparent text-sm text-white placeholder:text-zinc-400 resize-none focus:outline-none leading-relaxed"
                  />
                </div>
              </div>

              {/* # Hashtags & @ Friends Chips */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPostDrawer((d) => (d === 'hashtags' ? 'none' : 'hashtags'))}
                  className="px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E24] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <Hash className="w-4 h-4 text-zinc-300" />
                  <span>Hashtags</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPostDrawer((d) => (d === 'friends' ? 'none' : 'friends'))}
                  className="px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E24] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <AtSign className="w-4 h-4 text-zinc-300" />
                  <span>Friends</span>
                </button>
              </div>

              {postDrawer === 'hashtags' && (
                <div className="p-3 rounded-xl bg-[#121216] border border-white/10 flex flex-wrap gap-1.5">
                  {['#mixmeda', '#malayalam', '#reels', '#shortfilm', '#music', '#trending'].map(
                    (tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setCaption((c) => `${c}${c && !c.endsWith(' ') ? ' ' : ''}${tag} `)
                        }
                        className="px-2.5 py-1 rounded-lg bg-black border border-white/10 text-xs text-amber-300"
                      >
                        {tag}
                      </button>
                    )
                  )}
                </div>
              )}

              {postDrawer === 'friends' && (
                <div className="p-3 rounded-xl bg-[#121216] border border-white/10 flex flex-wrap gap-1.5">
                  {users.length === 0 ? (
                    <span className="text-xs text-zinc-400">Type @username directly above.</span>
                  ) : (
                    users.slice(0, 8).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          setCaption(
                            (c) => `${c}${c && !c.endsWith(' ') ? ' ' : ''}@${u.username} `
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-black border border-white/10 text-xs text-white"
                      >
                        @{u.username}
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Menu List Rows (Post Settings, Playlist, Add Collaborator, Made with AI) */}
              <div className="space-y-2.5">
                {/* Post Settings Row */}
                <div className="rounded-xl bg-[#141418] border border-white/5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPostDrawer((d) => (d === 'settings' ? 'none' : 'settings'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-zinc-200" />
                      <div>
                        <div className="text-sm font-semibold text-white">Post Settings</div>
                        <div className="text-[11px] text-zinc-400">
                          {category} · {language}
                        </div>
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 text-zinc-400 transition-transform ${
                        postDrawer === 'settings' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {postDrawer === 'settings' && (
                    <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/5">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Reel Title (Optional)
                        </label>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="Auto-filled from caption or filename"
                          className="w-full h-9 px-3 rounded-lg bg-black border border-white/10 text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">Category</label>
                          <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-black border border-white/10 text-xs text-white"
                          >
                            {config.categories
                              .filter((c) => c !== 'All')
                              .map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">Language</label>
                          <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-black border border-white/10 text-xs text-white"
                          >
                            {config.languages.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {config.features.enablePromotions && (
                        <label className="flex items-center justify-between text-xs text-zinc-200 cursor-pointer pt-1">
                          <span>Request Admin Promotion Boost</span>
                          <input
                            type="checkbox"
                            checked={requestPromote}
                            onChange={(e) => setRequestPromote(e.target.checked)}
                            className="w-4 h-4 accent-amber-400"
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>

                {/* Playlist / MixMeda Series Row */}
                <div className="rounded-xl bg-[#141418] border border-white/5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPostDrawer((d) => (d === 'playlist' ? 'none' : 'playlist'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-3">
                      <ListPlus className="w-5 h-5 text-zinc-200" />
                      <span className="text-sm font-semibold text-white">Playlist</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <span>
                        {mySeries.find((s) => s.id === selectedSeriesId)?.title || 'Add'}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>

                  {postDrawer === 'playlist' && (
                    <div className="px-4 pb-3.5 pt-1 border-t border-white/5">
                      {mySeries.length === 0 ? (
                        <div className="text-xs text-zinc-400">
                          No series created yet. Create a series from your Profile &rarr; Creator
                          Account.
                        </div>
                      ) : (
                        <select
                          value={selectedSeriesId}
                          onChange={(e) => setSelectedSeriesId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-black border border-white/10 text-xs text-white"
                        >
                          <option value="">Standalone Reel</option>
                          {mySeries.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                {/* Add Collaborator Row */}
                <div className="rounded-xl bg-[#141418] border border-white/5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setPostDrawer((d) => (d === 'collaborator' ? 'none' : 'collaborator'))
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-5 h-5 text-zinc-200" />
                      <span className="text-sm font-semibold text-white">Add Collaborator</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      {collaborator && <span className="text-amber-300">@{collaborator}</span>}
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>

                  {postDrawer === 'collaborator' && (
                    <div className="px-4 pb-3.5 pt-1 border-t border-white/5">
                      <input
                        type="text"
                        value={collaborator}
                        onChange={(e) => setCollaborator(e.target.value)}
                        placeholder="Collaborator @username"
                        className="w-full h-9 px-3 rounded-lg bg-black border border-white/10 text-xs text-white"
                      />
                    </div>
                  )}
                </div>

                {/* Made with AI Toggle Card */}
                <div className="rounded-xl bg-[#141418] border border-white/5 px-4 py-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white">Made with AI</div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Turn this on if AI tools were used for making this content
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={madeWithAi}
                    onClick={() => setMadeWithAi((v) => !v)}
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                      madeWithAi ? 'bg-amber-400' : 'bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                        madeWithAi ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Automatic 720p Upload Progress Banner */}
              {publishing && (
                <div className="p-3.5 rounded-xl bg-[#121216] border border-amber-400/40 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-400">{uploadStage}</span>
                    <span className="text-white tabular-nums">{uploadPercent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full bg-amber-400 transition-all duration-300 ${
                        uploadPercent >= 100 ? 'animate-pulse' : ''
                      }`}
                      style={{ width: `${uploadPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Bar: Drafts | Post | Promote/Schedule Icon */}
            <div className="px-4 py-3.5 bg-black border-t border-white/10 flex items-center gap-2.5">
              <button
                type="button"
                disabled={publishing}
                onClick={handleSaveDraft}
                className="flex-1 h-12 rounded-xl bg-[#141418] hover:bg-[#1C1C22] border border-white/15 text-white font-bold text-sm disabled:opacity-40"
              >
                Drafts
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="flex-1 h-12 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {publishing ? (
                  <span>Uploading...</span>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Post</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => setRequestPromote((p) => !p)}
                title="Toggle Admin Promotion Request"
                className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                  requestPromote
                    ? 'bg-amber-400/20 border-amber-400 text-amber-400'
                    : 'bg-[#141418] border-white/15 text-white hover:bg-[#1C1C22]'
                }`}
              >
                <CalendarClock className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
