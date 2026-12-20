import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  CopyPlus,
  Download,
  FileText,
  Film,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  DEVELOPER_CREDIT,
  OFFICIAL_BRAND_LOGOS,
  POLLINATIONS_IMAGE_MODELS,
  PROMO_BADGES,
  STUDIO_ASSETS,
  STUDIO_BRANCHES,
} from '../../data/studioDefaults';
import {
  autoCutSilenceWav,
  generateRoyaltyFreeTrackWav,
  playStudioSfx,
  ROYALTY_FREE_MUSIC_PRESETS,
  type MusicPresetMeta,
  type StudioSfxId,
} from '../../lib/audioStudio';
import type {
  CustomLutPreset,
  LutPreset,
  MaskPreset,
  ProductMediaItem,
  PromoBadgeId,
  StudioProject,
  StudioSettings,
  SubtitleStyle,
  TextAnimation,
  TimelineClip,
  TransitionPreset,
} from '../../types/studio';

interface HollywoodEditorViewProps {
  activeProject: StudioProject;
  settings: StudioSettings;
  projects?: StudioProject[];
  productLibrary?: ProductMediaItem[];
  customLuts?: CustomLutPreset[];
  onSaveCustomLut?: (preset: CustomLutPreset) => void;
  onDeleteCustomLut?: (id: string) => void;
  onSelectProject?: (projectId: string) => void;
  onDuplicateProject?: (projectId: string) => void;
  onCreateNewProject?: () => void;
  onUpdateProject: (project: StudioProject) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const LUT_OVERLAYS: Record<LutPreset, string> = {
  none: 'rgba(0,0,0,0)',
  'industrial-blue': 'rgba(11, 79, 158, 0.22)',
  'cinematic-teal': 'rgba(13, 148, 136, 0.19)',
  'emerald-brand': 'rgba(15, 138, 95, 0.18)',
  'warm-gold': 'rgba(217, 119, 6, 0.16)',
  'high-contrast': 'rgba(5, 9, 18, 0.18)',
};

function getCanvasSize(ratio: StudioProject['aspectRatio']) {
  if (ratio === '16:9') return { w: 1280, h: 720 };
  if (ratio === '4:5') return { w: 864, h: 1080 };
  if (ratio === '1:1') return { w: 960, h: 960 };
  return { w: 720, h: 1280 };
}

function formatTimecode(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function formatSrtTime(sec: number) {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 255, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

const BRAND_TEMPLATES = [
  { label: 'البانر الرسمي والوكالات', url: STUDIO_ASSETS.banner, subtitle: 'شركة جنة الحارث · وكالات عالمية أصلية' },
  { label: 'مضخة طرد مركزي', url: STUDIO_ASSETS.centrifugal, subtitle: 'مضخات طرد مركزي · قوة وثبات' },
  { label: 'غاطسات ستانلس', url: STUDIO_ASSETS.submersible, subtitle: 'غاطسات أصلية · ورشة فحص وربط' },
  { label: 'منظومة حريق', url: STUDIO_ASSETS.fireSystem, subtitle: 'منظومات حريق معتمدة' },
  { label: 'ماطور كهرباء', url: STUDIO_ASSETS.electricMotor, subtitle: 'ماطورات كهربائية أصلية' },
  { label: 'شعارات الوكالات (الورقة)', url: STUDIO_ASSETS.brandsSheet, subtitle: 'HLEM · GM · GENERAL TECH · TURKSAN' },
];

export function HollywoodEditorView({
  activeProject,
  settings,
  projects,
  productLibrary = [],
  customLuts = [],
  onSaveCustomLut,
  onDeleteCustomLut,
  onSelectProject,
  onDuplicateProject,
  onCreateNewProject,
  onUpdateProject,
  onNotify,
}: HollywoodEditorViewProps) {
  const [selectedClipId, setSelectedClipId] = useState<string>(activeProject.clips[0]?.id || '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [cuttingSilence, setCuttingSilence] = useState(false);
  const [generatingMusicId, setGeneratingMusicId] = useState<string | null>(null);
  const [newLutName, setNewLutName] = useState('');
  const dragSubRef = useRef<{ active: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });
  const [exportProgress, setExportProgress] = useState(0);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);
  const [aiImgPrompt, setAiImgPrompt] = useState('');
  const [aiImgModel, setAiImgModel] = useState<string>('flux');
  const [generatingAiImg, setGeneratingAiImg] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [adrRecording, setAdrRecording] = useState(false);
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);
  const [mp4Converting, setMp4Converting] = useState(false);
  const [batchRatioExporting, setBatchRatioExporting] = useState(false);
  const [dragClipIdx, setDragClipIdx] = useState<number | null>(null);
  const [thumbModalOpen, setThumbModalOpen] = useState(false);
  const [thumbPreviews, setThumbPreviews] = useState<{ label: string; dataUrl: string }[]>([]);
  const [inspectorTab, setInspectorTab] = useState<'scene' | 'color' | 'brand' | 'fx' | 'audio'>('scene');
  const [autoSubScript, setAutoSubScript] = useState('');
  const [autoSubWords, setAutoSubWords] = useState(4);
  const [autoSubLoading, setAutoSubLoading] = useState(false);
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>('Charon');
  const [ttsMood, setTtsMood] = useState<'commercial' | 'friendly' | 'luxury' | 'documentary'>('commercial');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [splitPreview, setSplitPreview] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [vsNameA, setVsNameA] = useState('مضخة تركية 2HP');
  const [vsSpecA, setVsSpecA] = useState('دفع 42م · صوت هادئ · ضمان سنة');
  const [vsNameB, setVsNameB] = useState('مضخة إيرانية 2HP');
  const [vsSpecB, setVsSpecB] = useState('دفع 38م · سعر اقتصادي · فحص ورشة');
  const [promoTitle, setPromoTitle] = useState('عرض خاص لفترة محدودة');
  const [promoOldPrice, setPromoOldPrice] = useState('$185');
  const [promoNewPrice, setPromoNewPrice] = useState('$149');
  const [promoBadge, setPromoBadge] = useState('كمية محدودة · توصيل مجاني');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');
  const [voicePeaks, setVoicePeaks] = useState<number[]>([]);
  const [musicPeaks, setMusicPeaks] = useState<number[]>([]);
  const [newTplName, setNewTplName] = useState('');
  const [customTemplates, setCustomTemplates] = useState<
    { id: string; name: string; preset: Partial<StudioProject> }[]
  >(() => {
    try {
      const raw = localStorage.getItem('jannah_editor_templates_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const adrRecorderRef = useRef<MediaRecorder | null>(null);
  const adrChunksRef = useRef<Blob[]>([]);
  const storyInputRef = useRef<HTMLInputElement>(null);
  const pipInputRef = useRef<HTMLInputElement>(null);
  const transcribeInputRef = useRef<HTMLInputElement>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement>(null);
  const musicAudioRef = useRef<HTMLAudioElement>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const videoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/video/ffmpeg-status')
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: boolean }) => setFfmpegAvailable(Boolean(d.available)))
      .catch(() => setFfmpegAvailable(false));
  }, []);

  const clips = activeProject.clips;
  const totalDuration = useMemo(
    () => Math.max(1, clips.reduce((acc, c) => acc + c.durationSec / Math.max(0.5, c.speed), 0)),
    [clips]
  );

  const selectedClip = clips.find((c) => c.id === selectedClipId) || clips[0];

  const commitChange = useCallback(
    (next: StudioProject) => {
      setUndoStack((prev) => [...prev.slice(-19), activeProject]);
      setRedoStack([]);
      onUpdateProject({ ...next, updatedAt: new Date().toISOString() });
    },
    [activeProject, onUpdateProject]
  );

  const undo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, activeProject]);
    onUpdateProject(prev);
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, activeProject]);
    onUpdateProject(next);
  };

  const loadImage = useCallback((url: string): HTMLImageElement | null => {
    if (!url) return null;
    const cached = imgCacheRef.current.get(url);
    if (cached) return cached;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imgCacheRef.current.set(url, img);
    return img;
  }, []);

  const loadVideo = useCallback((url: string): HTMLVideoElement | null => {
    if (!url) return null;
    const cached = videoCacheRef.current.get(url);
    if (cached) return cached;
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.src = url;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    videoCacheRef.current.set(url, vid);
    return vid;
  }, []);

  const renderFrame = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h } = getCanvasSize(activeProject.aspectRatio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      // Background
      ctx.fillStyle = '#050912';
      ctx.fillRect(0, 0, w, h);

      // Find active clip
      let cursor = 0;
      let active: TimelineClip | null = clips[0] || null;
      let localTime = 0;
      let activeEffDur = 1;
      for (const c of clips) {
        const effDur = c.durationSec / Math.max(0.5, c.speed);
        if (timeSec >= cursor && timeSec < cursor + effDur) {
          active = c;
          localTime = timeSec - cursor;
          activeEffDur = effDur;
          break;
        }
        cursor += effDur;
      }
      if (!active) return;

      const progress = Math.max(0, Math.min(1, localTime / Math.max(0.1, activeEffDur)));

      // BPM-synced impact micro-shake across the frame
      const shakeEnabled = Boolean(activeProject.impactShake);
      if (shakeEnabled) {
        const bpm = activeProject.bpm || 120;
        const beatDur = 60 / Math.max(60, Math.min(200, bpm));
        const beatPhase = (timeSec % beatDur) / beatDur;
        const impulse = beatPhase < 0.2 ? Math.pow(1 - beatPhase / 0.2, 2) : 0;
        const amp = Math.min(w, h) * 0.014 * impulse;
        const sx = Math.sin(timeSec * 89.3) * amp;
        const sy = Math.cos(timeSec * 113.7) * amp;
        ctx.save();
        ctx.translate(sx, sy);
      }

      // Determine drawable media (image OR real HTMLVideoElement)
      let drawable: HTMLImageElement | HTMLVideoElement | null = null;
      let mw = 0;
      let mh = 0;

      if (active.mediaType === 'video') {
        const vid = loadVideo(active.sourceUrl);
        if (vid && vid.readyState >= 2) {
          const targetT = Math.min(vid.duration || 10, localTime * active.speed);
          if (Math.abs(vid.currentTime - targetT) > 0.16) {
            vid.currentTime = targetT;
          }
          drawable = vid;
          mw = vid.videoWidth;
          mh = vid.videoHeight;
        }
      } else {
        const img = loadImage(active.sourceUrl);
        if (img && img.complete && img.naturalWidth > 0) {
          drawable = img;
          mw = img.naturalWidth;
          mh = img.naturalHeight;
        }
      }

      if (drawable && mw > 0 && mh > 0) {
        ctx.save();

        // Mask clipping
        if (active.mask === 'circle') {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.44, 0, Math.PI * 2);
          ctx.clip();
        } else if (active.mask === 'rounded') {
          const pad = Math.min(w, h) * 0.05;
          ctx.beginPath();
          ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 36);
          ctx.clip();
        }

        // Compute scale & camera motion
        const kfScale = active.scaleStart + (active.scaleEnd - active.scaleStart) * progress;
        const moveScale =
          active.cameraMove === 'zoom-in'
            ? kfScale * (1 + progress * 0.06)
            : active.cameraMove === 'zoom-out'
              ? kfScale * (1.06 - progress * 0.06)
              : kfScale;
        const panX =
          active.cameraMove === 'pan-left'
            ? (0.5 - progress) * w * 0.08
            : active.cameraMove === 'pan-right'
              ? (progress - 0.5) * w * 0.08
              : 0;
        const panY = active.cameraMove === 'tilt-up' ? (0.5 - progress) * h * 0.07 : 0;

        // Smart fit: use contain-on-blur for banner so logos are never cropped
        const isBanner = active.sourceUrl === STUDIO_ASSETS.banner || active.sourceUrl === STUDIO_ASSETS.brandsSheet;
        if (isBanner) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          const fitRatio = Math.min(w / mw, h / mh);
          const dw = mw * fitRatio * moveScale;
          const dh = mh * fitRatio * moveScale;
          ctx.filter = `brightness(${active.brightness}%) contrast(${active.contrast}%) saturate(${active.saturation}%)`;
          ctx.drawImage(drawable, (w - dw) / 2 + panX, (h - dh) / 2 + panY, dw, dh);
        } else {
          const baseRatio = Math.max(w / mw, h / mh);
          const dw = mw * baseRatio * moveScale;
          const dh = mh * baseRatio * moveScale;
          const offsetX = ((active.posX || 0) / 100) * w;
          const offsetY = ((active.posY || 0) / 100) * h;
          const rotRad = ((active.rotation || 0) * Math.PI) / 180;

          ctx.globalAlpha = Math.max(0, Math.min(1, active.opacity));
          ctx.filter = `brightness(${active.brightness}%) contrast(${active.contrast}%) saturate(${active.saturation}%)`;
          if (rotRad !== 0 || offsetX !== 0 || offsetY !== 0) {
            ctx.translate(w / 2 + offsetX, h / 2 + offsetY);
            ctx.rotate(rotRad);
            ctx.translate(-w / 2, -h / 2);
          }
          const dx = (w - dw) / 2 + panX;
          const dy = (h - dh) / 2 + panY;

          if (active.chromaKeyEnabled) {
            if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
            const off = offscreenRef.current;
            off.width = Math.min(640, mw);
            off.height = Math.round((off.width * mh) / mw);
            const octx = off.getContext('2d');
            if (octx) {
              octx.drawImage(drawable, 0, 0, off.width, off.height);
              const imgData = octx.getImageData(0, 0, off.width, off.height);
              const d = imgData.data;
              const key = hexToRgb(active.chromaKeyColor);
              const tol = active.chromaKeyTolerance * 2.4;
              for (let i = 0; i < d.length; i += 4) {
                const dist = Math.hypot(d[i] - key.r, d[i + 1] - key.g, d[i + 2] - key.b);
                if (dist < tol) d[i + 3] = 0;
              }
              octx.putImageData(imgData, 0, 0);
              ctx.drawImage(off, dx, dy, dw, dh);
            }
          } else {
            ctx.drawImage(drawable, dx, dy, dw, dh);
          }
        }
        ctx.restore();
      }

      // LUT color wash
      if (active.lut !== 'none') {
        ctx.fillStyle = LUT_OVERLAYS[active.lut];
        ctx.fillRect(0, 0, w, h);
      }

      // Optional Before & After Split Wipe Comparison
      if (activeProject.beforeAfterMode) {
        const splitX = Math.round(w * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(progress * Math.PI * 2 - Math.PI / 2))));
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, h);
        ctx.clip();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.fillRect(0, 0, splitX, h);
        ctx.restore();
        ctx.fillStyle = '#10B981';
        ctx.fillRect(splitX - 2, 0, 4, h);
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.025)}px Cairo, sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'right';
        ctx.fillText(activeProject.beforeLabel || 'قبل الفحص', Math.max(76, splitX - 14), h * 0.5);
        ctx.textAlign = 'left';
        ctx.fillText(activeProject.afterLabel || 'بعد التشغيل', Math.min(w - 76, splitX + 14), h * 0.5);
      }

      // Mask overlays
      if (active.mask === 'cinematic-bars') {
        const barH = Math.round(h * 0.095);
        ctx.fillStyle = '#03060C';
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);
      } else if (active.mask === 'vignette') {
        const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(4,7,14,0.7)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Entry Transition (9 Pro Modes)
      if (localTime < 0.5 && active.transition !== 'none') {
        const tp = localTime / 0.5;
        if (active.transition === 'fade') {
          ctx.fillStyle = `rgba(5, 9, 18, ${(1 - tp) * 0.92})`;
          ctx.fillRect(0, 0, w, h);
        } else if (active.transition === 'wipe') {
          ctx.fillStyle = '#050912';
          ctx.fillRect(0, 0, w * (1 - tp), h);
        } else if (active.transition === 'slide-left') {
          ctx.fillStyle = `rgba(11, 79, 158, ${(1 - tp) * 0.45})`;
          ctx.fillRect(w * tp, 0, w * (1 - tp), h);
        } else if (active.transition === 'zoom-cross') {
          ctx.save();
          ctx.globalAlpha = (1 - tp) * 0.55;
          ctx.fillStyle = '#00e5ff';
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        } else if (active.transition === 'glitch-laser') {
          ctx.save();
          const slices = 7;
          const sh = h / slices;
          for (let i = 0; i < slices; i++) {
            const offset = Math.sin(i * 19 + timeSec * 70) * (1 - tp) * 44;
            ctx.fillStyle = i % 2 === 0 ? `rgba(0,229,255,${(1 - tp) * 0.45})` : `rgba(255,46,99,${(1 - tp) * 0.4})`;
            ctx.fillRect(offset, i * sh, w * 0.42, sh * 0.48);
          }
          ctx.restore();
        } else if (active.transition === 'whip-pan') {
          ctx.save();
          const grad = ctx.createLinearGradient(0, 0, w, 0);
          grad.addColorStop(0, `rgba(2,6,23,${(1 - tp) * 0.9})`);
          grad.addColorStop(0.5, `rgba(0,229,255,${(1 - tp) * 0.35})`);
          grad.addColorStop(1, 'rgba(2,6,23,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(w * (tp - 0.3), 0, w * 0.85, h);
          ctx.restore();
        } else if (active.transition === 'flash-white') {
          ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - tp, 2) * 0.92})`;
          ctx.fillRect(0, 0, w, h);
        } else if (active.transition === 'zoom-blur') {
          const rg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
          rg.addColorStop(0, `rgba(255,255,255,${(1 - tp) * 0.65})`);
          rg.addColorStop(0.5, `rgba(16,245,160,${(1 - tp) * 0.25})`);
          rg.addColorStop(1, `rgba(5,9,18,${(1 - tp) * 0.75})`);
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, w, h);
        }
      }

      // Ambient Cinema Particles Layer (sparks / bokeh / laser-rain)
      if (activeProject.particlesMode && activeProject.particlesMode !== 'none') {
        ctx.save();
        if (activeProject.particlesMode === 'sparks') {
          for (let i = 0; i < 34; i++) {
            const px = ((i * 97 + timeSec * (45 + (i % 5) * 14)) % (w + 60)) - 30;
            const py = h - (((i * 151 + timeSec * (85 + (i % 4) * 24)) % (h + 40)) - 20);
            ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#fb923c';
            ctx.globalAlpha = 0.45 + 0.35 * Math.sin(timeSec * 8 + i);
            ctx.beginPath();
            ctx.arc(px, py, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeProject.particlesMode === 'bokeh') {
          for (let i = 0; i < 14; i++) {
            const bx = ((i * 173 + Math.sin(timeSec * 0.8 + i) * 40) % w + w) % w;
            const by = ((i * 131 + Math.cos(timeSec * 0.6 + i) * 35) % h + h) % h;
            const r = 18 + (i % 4) * 14;
            const bg = ctx.createRadialGradient(bx, by, 1, bx, by, r);
            bg.addColorStop(0, i % 2 === 0 ? 'rgba(0,229,255,0.22)' : 'rgba(16,245,160,0.2)');
            bg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeProject.particlesMode === 'laser-rain') {
          ctx.lineWidth = 2;
          for (let i = 0; i < 22; i++) {
            const rx = ((i * 89 + timeSec * 120) % (w + 120)) - 60;
            const ry = ((i * 137 + timeSec * 380) % (h + 120)) - 60;
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(0,229,255,0.38)' : 'rgba(16,245,160,0.32)';
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 18, ry + 56);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Top brands ribbon
      if (activeProject.showBrandsStrip && active.sourceUrl !== STUDIO_ASSETS.banner) {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 9, 18, 0.78)';
        ctx.fillRect(0, 0, w, 40);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(0, 40, w, 2);
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.02)}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.direction = 'ltr';
        ctx.fillText('HLEM  •  GM  •  GENERAL TECH  •  JANATI PUMP  •  TURKSAN POMPA  •  D&FU ALHARETH', w / 2, 26);
        ctx.restore();
      }

      // Bottom readability gradient
      const bottomGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
      bottomGrad.addColorStop(0, 'rgba(5,9,18,0)');
      bottomGrad.addColorStop(1, 'rgba(5,9,18,0.88)');
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      // Logo / Official Partner Brand Watermark overlay (configurable corner, opacity, scale)
      const chosenLogoUrl = activeProject.brandLogoUrl || settings.logoUrl;
      if (activeProject.showLogo && active.sourceUrl !== STUDIO_ASSETS.banner && chosenLogoUrl) {
        const logoImg = loadImage(chosenLogoUrl);
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const scaleF = activeProject.logoScale ?? 1;
          const boxH = Math.round(Math.min(w, h) * 0.105 * scaleF);
          const boxW = Math.round(boxH * 1.45);
          const corner = activeProject.logoCorner || 'top-right';
          const topMargin = activeProject.showBrandsStrip ? 54 : 24;
          const lx = corner.endsWith('left') ? 24 : w - boxW - 24;
          const ly = corner.startsWith('bottom') ? h - boxH - (activeProject.showPhoneBar ? 86 : 28) : topMargin;
          ctx.save();
          ctx.globalAlpha = Math.max(0.2, Math.min(1, activeProject.logoOpacity ?? 1));
          ctx.shadowColor = 'rgba(0,0,0,0.45)';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(lx, ly, boxW, boxH, 12);
          ctx.fill();
          ctx.shadowBlur = 0;
          const pad = 8;
          const ar = Math.min((boxW - pad * 2) / logoImg.naturalWidth, (boxH - pad * 2) / logoImg.naturalHeight);
          const lw = logoImg.naturalWidth * ar;
          const lh = logoImg.naturalHeight * ar;
          ctx.drawImage(logoImg, lx + (boxW - lw) / 2, ly + (boxH - lh) / 2, lw, lh);
          ctx.restore();
        }
      }

      // Picture-in-Picture (PiP) Overlay
      if (activeProject.pipEnabled && activeProject.pipUrl) {
        const pipImg = loadImage(activeProject.pipUrl);
        if (pipImg && pipImg.complete && pipImg.naturalWidth > 0) {
          const ps = Math.max(0.14, Math.min(0.42, activeProject.pipScale ?? 0.24));
          const pw = Math.round(Math.min(w, h) * ps * 1.25);
          const ph = Math.round(pw * (pipImg.naturalHeight / Math.max(1, pipImg.naturalWidth)));
          const clampedH = Math.min(ph, Math.round(h * 0.36));
          const pc = activeProject.pipCorner || 'bottom-left';
          const px = pc.endsWith('left') ? 26 : w - pw - 26;
          const py = pc.startsWith('bottom') ? h - clampedH - (activeProject.showPhoneBar ? 92 : 34) : activeProject.showBrandsStrip ? 56 : 26;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, clampedH, 16);
          ctx.fillStyle = '#070C16';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#06b6d4';
          ctx.stroke();
          ctx.clip();
          ctx.drawImage(pipImg, px, py, pw, clampedH);
          ctx.restore();
        }
      }

      // Promo Badge Overlay
      const activeBadge = PROMO_BADGES.find((b) => b.id === activeProject.promoBadge && b.id !== 'none');
      if (activeBadge) {
        ctx.save();
        const bFont = Math.round(Math.min(w, h) * 0.025);
        ctx.font = `800 ${bFont}px Cairo, sans-serif`;
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        const bw = ctx.measureText(activeBadge.shortText).width + 34;
        const bh = bFont + 20;
        const bx = 24;
        const by = activeProject.showBrandsStrip ? 56 : 24;
        ctx.fillStyle = activeBadge.color;
        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 999);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(activeBadge.shortText, bx + bw / 2, by + bh - 12);
        ctx.restore();
      }

      // Animated Subtitle (Hormozi Word-by-Word OR classic / reels-glow / emerald-box)
      const subText = (active.subtitle || '').trim();
      if (subText) {
        const subScale = Math.max(0.7, Math.min(1.6, activeProject.subtitleScale || 1));
        const subOffsetX = ((activeProject.subtitlePosX || 0) / 100) * w;
        const subOffsetY = ((activeProject.subtitlePosY || 0) / 100) * h;
        ctx.save();
        ctx.translate(subOffsetX, subOffsetY);
        if (activeProject.autoCaptionsHormozi) {
          const words = subText.split(/\s+/).filter(Boolean);
          const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));
          const chunkStart = Math.floor(activeWordIdx / 4) * 4;
          const visibleWords = words.slice(chunkStart, chunkStart + 4);
          const localActive = activeWordIdx - chunkStart;
          const fontSize = Math.round(Math.min(w, h) * 0.056 * subScale);
          ctx.font = `900 ${fontSize}px Cairo, sans-serif`;
          ctx.direction = 'rtl';
          ctx.textAlign = 'center';
          const gap = Math.round(fontSize * 0.45);
          const widths = visibleWords.map((wd) => ctx.measureText(wd).width);
          const totalW = widths.reduce((a, b) => a + b, 0) + gap * (visibleWords.length - 1);
          let cursorX = w / 2 + totalW / 2;
          const ty = h - (activeProject.showPhoneBar ? 136 : 88);
          const hiColor = activeProject.captionColor || '#facc15';
          visibleWords.forEach((wd, idx) => {
            const ww = widths[idx];
            const centerX = cursorX - ww / 2;
            if (idx === localActive) {
              ctx.save();
              ctx.translate(centerX, ty - fontSize * 0.25);
              ctx.scale(1.12, 1.12);
              ctx.fillStyle = hiColor;
              ctx.shadowColor = hiColor;
              ctx.shadowBlur = 18;
              ctx.beginPath();
              ctx.roundRect(-ww / 2 - 14, -fontSize * 0.72, ww + 28, fontSize + 18, 12);
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = '#020617';
              ctx.fillText(wd, 0, fontSize * 0.28);
              ctx.restore();
            } else {
              ctx.lineWidth = 7;
              ctx.strokeStyle = 'rgba(0,0,0,0.92)';
              ctx.strokeText(wd, centerX, ty);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillText(wd, centerX, ty);
            }
            cursorX -= ww + gap;
          });
        } else {
          const subStyle: SubtitleStyle = activeProject.subtitleStyle || 'classic';
          const fontSize = Math.round(Math.min(w, h) * (subStyle === 'reels-glow' ? 0.052 : 0.044) * subScale);
          ctx.font = `800 ${fontSize}px Cairo, sans-serif`;
          ctx.textAlign = 'center';
          ctx.direction = 'rtl';

          let displayTxt = subText;
          let yOffset = 0;
          let alpha = 1;
          if (active.textAnim === 'typewriter') {
            displayTxt = subText.slice(0, Math.max(1, Math.floor(subText.length * Math.min(1, progress * 1.45))));
          } else if (active.textAnim === 'fade-up') {
            const t = Math.min(1, progress * 3.5);
            alpha = t;
            yOffset = (1 - t) * 28;
          } else if (active.textAnim === 'pop') {
            const t = Math.min(1, progress * 4);
            const cy = h - (activeProject.showPhoneBar ? 132 : 80);
            ctx.translate(w / 2, cy);
            const s = 0.78 + 0.22 * t;
            ctx.scale(s, s);
            ctx.translate(-w / 2, -cy);
          } else if (active.textAnim === 'slide-in') {
            const t = Math.min(1, progress * 3.5);
            ctx.translate((1 - t) * 80, 0);
          }

          const ty = h - (activeProject.showPhoneBar ? 128 : 76) + yOffset;
          ctx.globalAlpha = alpha;
          if (subStyle === 'reels-glow') {
            ctx.lineWidth = 8;
            ctx.strokeStyle = 'rgba(0,0,0,0.92)';
            ctx.strokeText(displayTxt, w / 2, ty);
            ctx.shadowColor = '#10B981';
            ctx.shadowBlur = 18;
            ctx.fillStyle = '#FACC15';
            ctx.fillText(displayTxt, w / 2, ty);
          } else if (subStyle === 'emerald-box') {
            ctx.fillStyle = 'rgba(5, 150, 105, 0.92)';
            const textW = Math.min(w - 60, ctx.measureText(displayTxt).width + 48);
            ctx.beginPath();
            ctx.roundRect((w - textW) / 2, ty - fontSize - 6, textW, fontSize + 24, 16);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(displayTxt, w / 2, ty);
          } else {
            ctx.fillStyle = 'rgba(5, 9, 18, 0.78)';
            const textW = Math.min(w - 60, ctx.measureText(displayTxt).width + 44);
            ctx.beginPath();
            ctx.roundRect((w - textW) / 2, ty - fontSize - 6, textW, fontSize + 24, 14);
            ctx.fill();
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#F8FAFC';
            ctx.fillText(displayTxt, w / 2, ty);
          }
        }
        ctx.restore();
      }

      // Phone & Brand Bar
      if (activeProject.showPhoneBar) {
        ctx.fillStyle = 'rgba(11, 79, 158, 0.94)';
        ctx.fillRect(0, h - 60, w, 60);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(0, h - 64, w, 4);
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.028)}px Cairo, sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillText(`${settings.companyNameAr}  ·  توصيل مجاني داخل بغداد  ·  ${settings.phone}`, w / 2, h - 20);
      }

      if (activeProject.showDeveloperTag) {
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(226,232,240,0.75)';
        ctx.textAlign = 'left';
        ctx.direction = 'ltr';
        ctx.fillText(`Studio by ${DEVELOPER_CREDIT.name} ${DEVELOPER_CREDIT.handle}`, 20, activeProject.showBrandsStrip ? 62 : 28);
      }

      // Viral Laser Neon Edge Frame
      if (activeProject.laserFrame) {
        ctx.save();
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#00e5ff');
        grad.addColorStop(0.5, '#2563eb');
        grad.addColorStop(1, '#10f5a0');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(6, Math.round(Math.min(w, h) * 0.01));
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 18;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.restore();
      }

      // Subtle Animated Film Grain Texture
      if (activeProject.filmGrain) {
        ctx.save();
        ctx.globalAlpha = 0.055;
        ctx.fillStyle = '#FFFFFF';
        const seed = Math.floor(timeSec * 18);
        for (let i = 0; i < 160; i++) {
          const gx = ((i * 73 + seed * 37) % 997) / 997 * w;
          const gy = ((i * 191 + seed * 89) % 991) / 991 * h;
          ctx.fillRect(gx, gy, 2, 2);
        }
        ctx.restore();
      }

      // Scrolling News / Offer Ticker Marquee
      if (activeProject.tickerEnabled) {
        const tickerMsg =
          (activeProject.tickerText || '').trim() ||
          `توصيل مجاني داخل بغداد  ★  ضمان وفحص قبل التسليم  ★  ${settings.companyNameAr}  ★  ${settings.phone}  ★  وكالات أصلية 100%  ★`;
        const barH = Math.round(Math.min(w, h) * 0.055);
        const ty = activeProject.tickerPosition === 'top' ? 0 : h - (activeProject.showPhoneBar ? 64 + barH : barH);
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fillRect(0, ty, w, barH);
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(0, ty, w, 2);
        ctx.fillStyle = '#10f5a0';
        ctx.fillRect(0, ty + barH - 2, w, 2);
        ctx.font = `800 ${Math.round(barH * 0.56)}px Cairo, sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.direction = 'rtl';
        ctx.textAlign = 'left';
        const fullLoop = `${tickerMsg}     •     ${tickerMsg}`;
        const tw = Math.max(w, ctx.measureText(tickerMsg).width + 120);
        const scrollX = ((timeSec * 145) % tw) - tw * 0.2;
        ctx.fillText(fullLoop, scrollX, ty + barH * 0.68);
        ctx.restore();
      }

      // Top Kinetic Reels Progress Bar
      if (activeProject.showProgressBar) {
        const pRatio = Math.max(0, Math.min(1, timeSec / Math.max(0.1, totalDuration)));
        const pgH = Math.max(6, Math.round(h * 0.008));
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(0, 0, w, pgH);
        const pgGrad = ctx.createLinearGradient(0, 0, w, 0);
        pgGrad.addColorStop(0, '#00e5ff');
        pgGrad.addColorStop(0.5, '#3b82f6');
        pgGrad.addColorStop(1, '#10f5a0');
        ctx.fillStyle = pgGrad;
        ctx.fillRect(0, 0, w * pRatio, pgH);
        ctx.restore();
      }

      // Smooth Clip Fade-out (last 0.35s)
      if (activeProject.fadeOutClips && localTime > activeEffDur - 0.35) {
        const fo = Math.max(0, Math.min(1, (localTime - (activeEffDur - 0.35)) / 0.35));
        ctx.save();
        ctx.fillStyle = `rgba(3, 6, 12, ${fo * 0.85})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Broadcast Lower-Third Overlay
      if (
        activeProject.lowerThirdEnabled &&
        timeSec >= (activeProject.logoIntroEnabled ? 2.0 : 0.3) &&
        timeSec < totalDuration - (activeProject.showBranchesEndCard ? 2.4 : 0.4)
      ) {
        const ltTitle = (activeProject.lowerThirdTitle || active.title || settings.companyNameAr).trim();
        const ltSub = (activeProject.lowerThirdSubtitle || `${settings.companyNameAr} • ${settings.phone}`).trim();
        const ltAlpha = Math.min(1, Math.max(0, (timeSec - (activeProject.logoIntroEnabled ? 2.0 : 0.3)) / 0.35));
        const slideOffset = (1 - ltAlpha) * 60;
        const ltW = Math.min(w * 0.68, 620);
        const ltH = Math.round(Math.min(w, h) * 0.115);
        const ltX = w - ltW - Math.round(w * 0.04) + slideOffset;
        const ltY = h - ltH - Math.round(h * (activeProject.tickerEnabled && (activeProject.tickerPosition || 'bottom') === 'bottom' ? 0.13 : 0.07));
        ctx.save();
        ctx.globalAlpha = ltAlpha;
        ctx.fillStyle = 'rgba(7, 12, 22, 0.88)';
        ctx.beginPath();
        ctx.roundRect(ltX, ltY, ltW, ltH, 12);
        ctx.fill();
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(ltX + ltW - 7, ltY + 10, 7, ltH - 20);
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${Math.round(ltH * 0.36)}px Cairo, sans-serif`;
        ctx.fillText(ltTitle.slice(0, 34), ltX + ltW - 22, ltY + ltH * 0.46);
        ctx.fillStyle = '#67e8f9';
        ctx.font = `600 ${Math.round(ltH * 0.24)}px Cairo, sans-serif`;
        ctx.fillText(ltSub.slice(0, 48), ltX + ltW - 22, ltY + ltH * 0.78);
        ctx.restore();
      }

      // Viral Hook Flash Title Card (first 2.2 seconds)
      if (activeProject.hookFlashText?.trim() && timeSec < 2.2) {
        const hp = timeSec / 2.2;
        const alpha = hp < 0.15 ? hp / 0.15 : hp > 0.8 ? (1 - hp) / 0.2 : 1;
        const zoom = 1 + (1 - Math.min(1, hp * 4)) * 0.12;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(0, h * 0.24, w, h * 0.22);
        ctx.translate(w / 2, h * 0.35);
        ctx.scale(zoom, zoom);
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(Math.min(w, h) * 0.068)}px Cairo, sans-serif`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 8;
        ctx.strokeText(activeProject.hookFlashText.trim(), 0, 12);
        const hg = ctx.createLinearGradient(-220, 0, 220, 0);
        hg.addColorStop(0, '#00e5ff');
        hg.addColorStop(0.5, '#facc15');
        hg.addColorStop(1, '#10f5a0');
        ctx.fillStyle = hg;
        ctx.fillText(activeProject.hookFlashText.trim(), 0, 12);
        ctx.restore();
      }

      // CTA WhatsApp Flash Pulse (last 3 seconds before end card)
      if (activeProject.ctaFlashEnd && timeSec > totalDuration - 3.2 && timeSec < totalDuration - 0.1) {
        const pulse = 1 + Math.sin(timeSec * 12) * 0.04;
        ctx.save();
        ctx.translate(w / 2, h * 0.74);
        ctx.scale(pulse, pulse);
        const bw = Math.min(w * 0.84, 520);
        const bh = 62;
        ctx.fillStyle = '#059669';
        ctx.shadowColor = '#10f5a0';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 999);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.round(Math.min(w, h) * 0.036)}px Cairo, sans-serif`;
        ctx.fillText(`اطلب الآن واتساب: ${settings.phone}`, 0, 11);
        ctx.restore();
      }

      // 3D-feel Laser Logo Reveal Intro (first 2.0 seconds)
      if (activeProject.logoIntroEnabled && timeSec < 2.0) {
        const ip = timeSec / 2.0;
        const fade = ip > 0.78 ? (1 - ip) / 0.22 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = 'rgba(2, 6, 20, 0.94)';
        ctx.fillRect(0, 0, w, h);

        // Rotating Neon Laser Rings
        ctx.save();
        ctx.translate(w / 2, h * 0.44);
        ctx.rotate(timeSec * 2.2);
        const r1 = Math.min(w, h) * (0.16 + ip * 0.08);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 5;
        ctx.setLineDash([42, 18]);
        ctx.beginPath();
        ctx.arc(0, 0, r1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(-timeSec * 3.8);
        ctx.strokeStyle = '#10f5a0';
        ctx.lineWidth = 3;
        ctx.setLineDash([24, 24]);
        ctx.beginPath();
        ctx.arc(0, 0, r1 * 1.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Official Logo Emblem
        const logoImg = loadImage(activeProject.brandLogoUrl || settings.logoUrl);
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const boxS = Math.min(w, h) * 0.24 * Math.min(1, ip * 2.6);
          ctx.save();
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = '#00e5ff';
          ctx.shadowBlur = 32;
          ctx.beginPath();
          ctx.roundRect(w / 2 - boxS / 2, h * 0.44 - boxS / 2, boxS, boxS, 28);
          ctx.fill();
          ctx.shadowBlur = 0;
          const ar = Math.min((boxS - 20) / logoImg.naturalWidth, (boxS - 20) / logoImg.naturalHeight);
          const lw = logoImg.naturalWidth * ar;
          const lh = logoImg.naturalHeight * ar;
          ctx.drawImage(logoImg, w / 2 - lw / 2, h * 0.44 - lh / 2, lw, lh);
          ctx.restore();
        }

        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(Math.min(w, h) * 0.052)}px Cairo, sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(settings.companyNameAr, w / 2, h * 0.72);
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.025)}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = '#00e5ff';
        ctx.fillText('JANNAH AI CREATIVE STUDIO — ULTRA', w / 2, h * 0.78);
        ctx.restore();
      }

      // Branches End Card
      if (activeProject.showBranchesEndCard && timeSec > totalDuration - 2.3) {
        const endAlpha = Math.min(1, (timeSec - (totalDuration - 2.3)) / 0.5);
        ctx.save();
        ctx.globalAlpha = endAlpha;
        ctx.fillStyle = 'rgba(5, 9, 18, 0.95)';
        ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillStyle = '#10B981';
        ctx.font = `800 ${Math.round(w * 0.048)}px Cairo, sans-serif`;
        ctx.fillText(settings.companyNameAr, w / 2, h * 0.34);
        ctx.fillStyle = '#93C5FD';
        ctx.font = `600 ${Math.round(w * 0.025)}px "IBM Plex Mono", monospace`;
        ctx.fillText('HLEM • GM • GENERAL TECH • JANATI PUMP • TURKSAN • D&FU', w / 2, h * 0.41);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = `600 ${Math.round(w * 0.028)}px Cairo, sans-serif`;
        STUDIO_BRANCHES.forEach((b, i) => {
          ctx.fillText(b.addressAr, w / 2, h * (0.51 + i * 0.072));
        });
        ctx.fillStyle = '#34D399';
        ctx.font = `800 ${Math.round(w * 0.042)}px "IBM Plex Mono", monospace`;
        ctx.fillText(settings.phone, w / 2, h * 0.8);
        ctx.restore();
      }

      // Promo Countdown Overlay
      if (activeProject.countdownEnabled) {
        const totalCountdown = Math.max(3, Math.min(120, Math.round(activeProject.countdownSeconds || 10)));
        const remaining = Math.max(0, Math.ceil(totalCountdown - timeSec));
        const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
        const ss = String(remaining % 60).padStart(2, '0');
        const label = (activeProject.countdownText || 'ينتهي العرض خلال').trim();
        const boxW = Math.round(w * 0.44);
        const boxH = Math.round(Math.min(w, h) * 0.115);
        const bx = Math.round((w - boxW) / 2);
        const by = Math.round(h * 0.065);
        const pulse = remaining <= 3 && remaining > 0 ? 1 + 0.05 * Math.sin(timeSec * 16) : 1;

        ctx.save();
        ctx.translate(bx + boxW / 2, by + boxH / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-(bx + boxW / 2), -(by + boxH / 2));

        ctx.fillStyle = remaining <= 3 ? 'rgba(185, 28, 28, 0.92)' : 'rgba(6, 15, 32, 0.88)';
        ctx.strokeStyle = remaining <= 3 ? '#fca5a5' : '#00e5ff';
        ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.004));
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, Math.round(boxH * 0.28));
        ctx.fill();
        ctx.stroke();

        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `700 ${Math.round(boxH * 0.28)}px Cairo, sans-serif`;
        ctx.fillText(label, bx + boxW / 2, by + boxH * 0.36);

        ctx.direction = 'ltr';
        ctx.fillStyle = remaining <= 3 ? '#fef08a' : '#38bdf8';
        ctx.font = `900 ${Math.round(boxH * 0.44)}px "IBM Plex Mono", monospace`;
        ctx.fillText(`${mm}:${ss}`, bx + boxW / 2, by + boxH * 0.82);
        ctx.restore();
      }

      if (shakeEnabled) {
        ctx.restore();
      }
    },
    [activeProject, clips, loadImage, loadVideo, settings.companyNameAr, settings.logoUrl, settings.phone, totalDuration]
  );

  // Sync audio volumes + Real Auto-Ducking when voiceover plays
  useEffect(() => {
    if (voiceAudioRef.current) voiceAudioRef.current.volume = Math.max(0, Math.min(1, activeProject.voiceVolume));
    if (musicAudioRef.current) {
      const duckFactor = activeProject.autoDucking && activeProject.voiceoverDataUrl && isPlaying ? 0.3 : 1;
      musicAudioRef.current.volume = Math.max(0, Math.min(1, activeProject.musicVolume * duckFactor));
    }
  }, [activeProject.voiceVolume, activeProject.musicVolume, activeProject.autoDucking, activeProject.voiceoverDataUrl, isPlaying]);

  useEffect(() => {
    renderFrame(currentTime);
  }, [currentTime, renderFrame]);

  // Real Audio Waveform Peak Extractor (Voiceover & Music)
  useEffect(() => {
    let alive = true;
    const decodePeaks = async (dataUrl: string | undefined, setter: (v: number[]) => void) => {
      if (!dataUrl) {
        setter([]);
        return;
      }
      try {
        const resp = await fetch(dataUrl);
        const buf = await resp.arrayBuffer();
        const actx = new AudioContext();
        const audioBuf = await actx.decodeAudioData(buf);
        const raw = audioBuf.getChannelData(0);
        const bars = 68;
        const step = Math.max(1, Math.floor(raw.length / bars));
        const peaks: number[] = [];
        for (let i = 0; i < bars; i++) {
          let sum = 0;
          for (let j = 0; j < step; j++) {
            const v = Math.abs(raw[i * step + j] || 0);
            if (v > sum) sum = v;
          }
          peaks.push(Math.max(0.1, Math.min(1, sum)));
        }
        await actx.close();
        if (alive) setter(peaks);
      } catch {
        if (alive) setter([]);
      }
    };
    void decodePeaks(activeProject.voiceoverDataUrl, setVoicePeaks);
    void decodePeaks(activeProject.musicDataUrl, setMusicPeaks);
    return () => {
      alive = false;
    };
  }, [activeProject.voiceoverDataUrl, activeProject.musicDataUrl]);

  const handleUploadPip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void (async () => {
      try {
        const { compressImageFile } = await import('../../lib/imageCompress');
        const compressed = await compressImageFile(file, 960, 0.82);
        commitChange({ ...activeProject, pipEnabled: true, pipUrl: compressed.dataUrl });
        onNotify(
          compressed.savedPercent > 5
            ? `تمت إضافة صورة داخل صورة (PiP) مع ضغط تلقائي ${compressed.savedPercent}%!`
            : 'تمت إضافة صورة داخل صورة (PiP) بنجاح!',
          'success'
        );
      } catch {
        onNotify('تعذر إضافة صورة PiP.', 'error');
      }
    })();
    e.target.value = '';
  };

  const saveCustomTemplate = () => {
    const name = newTplName.trim();
    if (!name) {
      onNotify('اكتب اسماً للقالب أولاً.', 'info');
      return;
    }
    const tpl = {
      id: `tpl-${Date.now()}`,
      name,
      preset: {
        aspectRatio: activeProject.aspectRatio,
        subtitleStyle: activeProject.subtitleStyle,
        promoBadge: activeProject.promoBadge,
        laserFrame: activeProject.laserFrame,
        showProgressBar: activeProject.showProgressBar,
        ctaFlashEnd: activeProject.ctaFlashEnd,
        filmGrain: activeProject.filmGrain,
        voiceVolume: activeProject.voiceVolume,
        musicVolume: activeProject.musicVolume,
        autoDucking: activeProject.autoDucking,
        voiceNoiseFilter: activeProject.voiceNoiseFilter,
        exportQuality: activeProject.exportQuality,
        fadeOutClips: activeProject.fadeOutClips,
        lowerThirdEnabled: activeProject.lowerThirdEnabled,
        logoCorner: activeProject.logoCorner,
        logoOpacity: activeProject.logoOpacity,
        logoScale: activeProject.logoScale,
        particlesMode: activeProject.particlesMode,
        autoCaptionsHormozi: activeProject.autoCaptionsHormozi,
        captionColor: activeProject.captionColor,
        tickerEnabled: activeProject.tickerEnabled,
        tickerPosition: activeProject.tickerPosition,
        tickerText: activeProject.tickerText,
        showBrandsStrip: activeProject.showBrandsStrip,
      },
    };
    const next = [tpl, ...customTemplates].slice(0, 12);
    setCustomTemplates(next);
    try {
      localStorage.setItem('jannah_editor_templates_v1', JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    setNewTplName('');
    onNotify(`تم حفظ قالب المونتاج «${name}» بنجاح!`, 'success');
  };

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      voiceAudioRef.current?.pause();
      musicAudioRef.current?.pause();
      return;
    }
    lastFrameRef.current = performance.now();
    if (voiceAudioRef.current && activeProject.voiceoverDataUrl) {
      voiceAudioRef.current.currentTime = Math.min(voiceAudioRef.current.duration || currentTime, currentTime);
      void voiceAudioRef.current.play().catch(() => undefined);
    }
    if (musicAudioRef.current && activeProject.musicDataUrl) {
      musicAudioRef.current.currentTime = currentTime % (musicAudioRef.current.duration || 1);
      void musicAudioRef.current.play().catch(() => undefined);
    }

    const tick = (now: number) => {
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalDuration, activeProject.voiceoverDataUrl, activeProject.musicDataUrl]);

  const updateSelected = (patch: Partial<TimelineClip>) => {
    if (!selectedClip) return;
    commitChange({
      ...activeProject,
      clips: clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)),
    });
  };

  const duplicateSelected = () => {
    if (!selectedClip) return;
    const idx = clips.findIndex((c) => c.id === selectedClip.id);
    const copy: TimelineClip = {
      ...selectedClip,
      id: `dup-${Date.now()}`,
      title: `${selectedClip.title} (نسخة)`,
    };
    const next = [...clips];
    next.splice(idx + 1, 0, copy);
    commitChange({ ...activeProject, clips: next });
    setSelectedClipId(copy.id);
    onNotify('تم نسخ المشهد.', 'success');
  };

  const splitSelected = () => {
    if (!selectedClip || selectedClip.durationSec < 1.6) {
      onNotify('المشهد قصير جداً للتقسيم (أقل من 1.6 ثانية).', 'info');
      return;
    }
    const idx = clips.findIndex((c) => c.id === selectedClip.id);
    const clipStart = clips.slice(0, idx).reduce((a, c) => a + c.durationSec / Math.max(0.5, c.speed), 0);
    const effDur = selectedClip.durationSec / Math.max(0.5, selectedClip.speed);
    const localOffset = currentTime - clipStart;
    const usePlayhead = localOffset >= 0.7 && effDur - localOffset >= 0.7;
    const firstDur = usePlayhead
      ? Number((localOffset * Math.max(0.5, selectedClip.speed)).toFixed(2))
      : Number((selectedClip.durationSec / 2).toFixed(2));
    const secondDur = Number(Math.max(0.5, selectedClip.durationSec - firstDur).toFixed(2));
    const first = { ...selectedClip, durationSec: firstDur };
    const second = { ...selectedClip, id: `split-${Date.now()}`, title: `${selectedClip.title} (2)`, durationSec: secondDur };
    const nextClips = [...clips];
    nextClips.splice(idx, 1, first, second);
    commitChange({ ...activeProject, clips: nextClips });
    setSelectedClipId(second.id);
    onNotify(usePlayhead ? 'تم تقسيم المشهد عند موضع المؤشر (Playhead)!' : 'تم تقسيم المشهد إلى جزأين.', 'success');
  };

  const moveClip = (dir: -1 | 1) => {
    if (!selectedClip) return;
    const idx = clips.findIndex((c) => c.id === selectedClip.id);
    const target = idx + dir;
    if (target < 0 || target >= clips.length) return;
    const next = [...clips];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    commitChange({ ...activeProject, clips: next });
  };

  const deleteClip = () => {
    if (!selectedClip || clips.length <= 1) {
      onNotify('لا يمكن حذف آخر مشهد في المشروع.', 'info');
      return;
    }
    const next = clips.filter((c) => c.id !== selectedClip.id);
    commitChange({ ...activeProject, clips: next });
    setSelectedClipId(next[0].id);
  };

  const beatSyncClips = () => {
    const beatSec = 60 / Math.max(60, Math.min(200, activeProject.bpm || 112));
    const barsSec = Number((beatSec * 8).toFixed(2));
    commitChange({
      ...activeProject,
      clips: clips.map((c) => ({ ...c, durationSec: barsSec })),
    });
    onNotify(`تمت مزامنة مدة كل مشهد مع الإيقاع (${activeProject.bpm} BPM → ${barsSec}ث).`, 'success');
  };

  const handleUploadMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = isVideo ? URL.createObjectURL(file) : '';

    const pushClip = (sourceUrl: string) => {
      const newClip: TimelineClip = {
        id: `up-${Date.now()}`,
        track: 'video',
        title: file.name.replace(/\.[^/.]+$/, '').slice(0, 26),
        startSec: totalDuration,
        durationSec: isVideo ? 6 : 4,
        speed: 1,
        sourceUrl,
        mediaType: isVideo ? 'video' : 'image',
        cameraMove: isVideo ? 'static' : 'zoom-in',
        transition: 'fade',
        opacity: 1,
        scaleStart: 1,
        scaleEnd: isVideo ? 1 : 1.1,
        brightness: 102,
        contrast: 106,
        saturation: 106,
        chromaKeyEnabled: false,
        chromaKeyColor: '#00ff00',
        chromaKeyTolerance: 35,
        lut: 'none',
        mask: 'none',
        textAnim: 'fade-up',
        subtitle: settings.companyNameAr,
        volume: 1,
      };
      commitChange({ ...activeProject, clips: [...clips, newClip] });
      setSelectedClipId(newClip.id);
      onNotify(isVideo ? 'تمت إضافة مقطع فيديو حقيقي للتايملاين!' : 'تمت إضافة الصورة للتايملاين!', 'success');
    };

    if (isVideo) {
      pushClip(url);
    } else {
      void (async () => {
        try {
          const { compressImageFile } = await import('../../lib/imageCompress');
          const compressed = await compressImageFile(file, 1440, 0.84);
          pushClip(compressed.dataUrl);
        } catch {
          const reader = new FileReader();
          reader.onload = () => pushClip(String(reader.result || ''));
          reader.readAsDataURL(file);
        }
      })();
    }
    e.target.value = '';
  };

  const handleUploadMusic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      commitChange({
        ...activeProject,
        musicDataUrl: String(reader.result || ''),
        musicTrackName: file.name,
      });
      onNotify(`تم إرفاق الموسيقى: ${file.name}`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const generateKeylessSceneImage = async () => {
    if (!aiImgPrompt.trim() || generatingAiImg) return;
    setGeneratingAiImg(true);
    try {
      const { w, h } = getCanvasSize(activeProject.aspectRatio);
      const res = await fetch('/api/ai/keyless-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiImgPrompt,
          width: Math.min(1024, Math.round(w * 0.75)),
          height: Math.min(1024, Math.round(h * 0.75)),
          model: aiImgModel,
        }),
      });
      const data = (await res.json()) as { imageDataUrl?: string; error?: string };
      if (!res.ok || !data.imageDataUrl) throw new Error(data.error || 'تعذر توليد الصورة.');
      const newClip: TimelineClip = {
        id: `ai-img-${Date.now()}`,
        track: 'video',
        title: `مشهد AI: ${aiImgPrompt.slice(0, 18)}`,
        startSec: totalDuration,
        durationSec: 4.5,
        speed: 1,
        sourceUrl: data.imageDataUrl,
        mediaType: 'image',
        cameraMove: 'zoom-in',
        transition: 'fade',
        opacity: 1,
        scaleStart: 1,
        scaleEnd: 1.12,
        brightness: 104,
        contrast: 108,
        saturation: 106,
        chromaKeyEnabled: false,
        chromaKeyColor: '#00ff00',
        chromaKeyTolerance: 35,
        lut: 'industrial-blue',
        mask: 'none',
        textAnim: 'fade-up',
        subtitle: settings.companyNameAr,
        volume: 1,
      };
      commitChange({ ...activeProject, clips: [...clips, newClip] });
      setSelectedClipId(newClip.id);
      setAiImgPrompt('');
      onNotify('تم توليد مشهد بالذكاء الاصطناعي (بدون مفتاح!) وإضافته للتايملاين.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'فشل التوليد المجاني.', 'error');
    } finally {
      setGeneratingAiImg(false);
    }
  };

  const exportVideoInternal = async (
    convertToMp4: boolean,
    overrideRatio?: StudioProject['aspectRatio']
  ) => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    const prevRatio = activeProject.aspectRatio;
    const targetRatio = overrideRatio || prevRatio;
    const { w, h } = getCanvasSize(targetRatio);
    canvas.width = w;
    canvas.height = h;
    const canvasStream = canvas.captureStream(activeProject.fps || 30);

    let audioCtx: AudioContext | null = null;
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (activeProject.voiceoverDataUrl || activeProject.musicDataUrl) {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        if (activeProject.voiceoverDataUrl) {
          const resp = await fetch(activeProject.voiceoverDataUrl);
          const buf = await audioCtx.decodeAudioData(await resp.arrayBuffer());
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          const g = audioCtx.createGain();
          g.gain.value = activeProject.voiceVolume;
          if (activeProject.voiceNoiseFilter) {
            const hp = audioCtx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 110;
            const lp = audioCtx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 7800;
            const presence = audioCtx.createBiquadFilter();
            presence.type = 'peaking';
            presence.frequency.value = 3000;
            presence.Q.value = 1.1;
            presence.gain.value = 3;
            src.connect(hp).connect(lp).connect(presence).connect(g).connect(dest);
          } else {
            src.connect(g).connect(dest);
          }
          src.start(0);
        }
        if (activeProject.musicDataUrl) {
          const resp = await fetch(activeProject.musicDataUrl);
          const buf = await audioCtx.decodeAudioData(await resp.arrayBuffer());
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          const g = audioCtx.createGain();
          const duckFactor = activeProject.autoDucking && activeProject.voiceoverDataUrl ? 0.32 : 1;
          const targetVol = Math.max(0.001, activeProject.musicVolume * duckFactor);
          const nowT = audioCtx.currentTime;
          g.gain.setValueAtTime(0.001, nowT);
          g.gain.linearRampToValueAtTime(targetVol, nowT + Math.min(0.6, totalDuration * 0.15));
          const fadeOutStart = nowT + Math.max(0.8, totalDuration - 1.1);
          g.gain.setValueAtTime(targetVol, fadeOutStart);
          g.gain.linearRampToValueAtTime(0.001, nowT + totalDuration);
          src.connect(g).connect(dest);
          src.start(0);
        }
        tracks.push(...dest.stream.getAudioTracks());
      } catch {
        // continue silently
      }
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';
    const bps =
      activeProject.exportQuality === 'ultra' ? 8_000_000 : activeProject.exportQuality === 'draft' ? 2_500_000 : 5_000_000;
    const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: bps });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    });

    recorder.start();
    const fps = 24;
    const step = 1 / fps;
    for (let t = 0; t <= totalDuration; t += step) {
      renderFrame(t);
      setCurrentTime(t);
      setExportProgress(Math.round((t / totalDuration) * 100));
      await new Promise((r) => setTimeout(r, 1000 / fps));
    }
    recorder.stop();
    const blob = await done;
    if (audioCtx) void audioCtx.close();

    const safeBase = `${activeProject.title.replace(/\s+/g, '_')}_${targetRatio.replace(':', 'x')}`;
    if (convertToMp4) {
      setMp4Converting(true);
      try {
        const b64 = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.onerror = () => reject(new Error('فشل قراءة الفيديو'));
          r.readAsDataURL(blob);
        });
        const resp = await fetch('/api/video/convert-mp4', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ webmBase64: b64, filename: safeBase }),
        });
        if (!resp.ok) {
          const err = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || 'تعذر التحويل إلى MP4.');
        }
        const mp4Blob = await resp.blob();
        const url = URL.createObjectURL(mp4Blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeBase}.mp4`;
        a.click();
        URL.revokeObjectURL(url);
        onNotify(`تم تصدير الفيديو الاحترافي HD MP4 (${targetRatio})!`, 'success');
        return;
      } catch (err) {
        onNotify(`${err instanceof Error ? err.message : 'تعذر التحويل'} — سيتم تنزيل نسخة WebM بدلاً منه.`, 'info');
      } finally {
        setMp4Converting(false);
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeBase}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`تم تصدير الفيديو (${targetRatio}) مع دمج الصوت!`, 'success');
  };

  const exportWebmWithMixedAudio = async (convertToMp4 = false) => {
    if (exporting) return;
    setExporting(true);
    setIsPlaying(false);
    setExportProgress(0);
    try {
      await exportVideoInternal(convertToMp4);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'فشل تصدير الفيديو.', 'error');
    } finally {
      setExporting(false);
      setExportProgress(0);
    }
  };

  const exportAllRatiosBatch = async () => {
    if (exporting || batchRatioExporting) return;
    setBatchRatioExporting(true);
    setExporting(true);
    setIsPlaying(false);
    const ratios: StudioProject['aspectRatio'][] = ['9:16', '1:1', '16:9'];
    try {
      for (const r of ratios) {
        onNotify(`جارٍ تصدير المقاس ${r}...`, 'info');
        await exportVideoInternal(Boolean(ffmpegAvailable), r);
      }
      onNotify('اكتمل التصدير الثلاثي (9:16 + 1:1 + 16:9) بنجاح!', 'success');
    } catch {
      onNotify('حدث خطأ أثناء التصدير المتعدد.', 'error');
    } finally {
      setBatchRatioExporting(false);
      setExporting(false);
      setExportProgress(0);
      renderFrame(currentTime);
    }
  };

  const appendBrandedOutro = () => {
    const { w, h } = getCanvasSize(activeProject.aspectRatio);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#040914');
    bg.addColorStop(0.5, '#091833');
    bg.addColorStop(1, '#04251e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle laser accent border
    const borderGrad = ctx.createLinearGradient(0, 0, w, h);
    borderGrad.addColorStop(0, '#00e5ff');
    borderGrad.addColorStop(0.5, '#2563eb');
    borderGrad.addColorStop(1, '#10f5a0');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = Math.max(8, Math.round(Math.min(w, h) * 0.012));
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    const base = Math.min(w, h);

    ctx.fillStyle = '#00e5ff';
    ctx.font = `700 ${Math.round(base * 0.036)}px Cairo, sans-serif`;
    ctx.fillText('وكيل معتمد · أصلية ١٠٠٪ مع ضمان الفحص والتشغيل', w / 2, h * 0.24);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(base * 0.075)}px Cairo, sans-serif`;
    ctx.fillText(settings.companyNameAr, w / 2, h * 0.36);

    ctx.fillStyle = '#10f5a0';
    ctx.font = `700 ${Math.round(base * 0.04)}px Cairo, sans-serif`;
    ctx.fillText('توصيل مجاني داخل بغداد · صيانة وورشة فحص', w / 2, h * 0.45);

    // Phone CTA pill
    const pillW = Math.min(w * 0.8, 520);
    const pillH = Math.round(base * 0.11);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect((w - pillW) / 2, h * 0.53, pillW, pillH, 24);
    ctx.fill();

    ctx.direction = 'ltr';
    ctx.fillStyle = '#041219';
    ctx.font = `800 ${Math.round(base * 0.056)}px "IBM Plex Mono", monospace`;
    ctx.fillText(settings.phone, w / 2, h * 0.53 + pillH * 0.65);

    ctx.direction = 'rtl';
    ctx.fillStyle = 'rgba(226,232,240,0.88)';
    ctx.font = `600 ${Math.round(base * 0.028)}px Cairo, sans-serif`;
    const branchesLine = (STUDIO_BRANCHES || []).map((b) => b.addressAr).slice(0, 2).join('  ·  ');
    ctx.fillText(branchesLine || 'بغداد: سيد سلطان علي · الكرغولية', w / 2, h * 0.74);

    ctx.fillStyle = 'rgba(148,197,255,0.75)';
    ctx.font = `600 ${Math.round(base * 0.024)}px Cairo, sans-serif`;
    ctx.fillText('مضخات تركية وإيرانية وأوروبية · منظومات الحريق · محركات كهربائية', w / 2, h * 0.81);

    const outroUrl = c.toDataURL('image/png');
    const outroClip: TimelineClip = {
      id: `outro-${Date.now()}`,
      track: 'video',
      title: 'خاتمة جنة الحارث الرسمية',
      startSec: totalDuration,
      durationSec: 3.5,
      speed: 1,
      sourceUrl: outroUrl,
      mediaType: 'image',
      cameraMove: 'zoom-in',
      transition: 'fade',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.04,
      brightness: 100,
      contrast: 104,
      saturation: 104,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'none',
      mask: 'none',
      textAnim: 'fade-up',
      subtitle: '',
      volume: 1,
    };
    commitChange({ ...activeProject, clips: [...clips, outroClip] });
    setSelectedClipId(outroClip.id);
    onNotify('تمت إضافة بطاقة الخاتمة الرسمية (Outro) بنهاية الفيديو!', 'success');
  };

  const exportPublishKit = () => {
    const safeName = activeProject.title.replace(/\s+/g, '_') || 'jannah_reel';
    // 1. Cover PNG
    const canvas = canvasRef.current;
    if (canvas) {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${safeName}_cover.png`;
      a.click();
    }
    // 2. SRT file
    exportSrt();
    // 3. Ready Iraqi social caption & hashtags .txt
    const keyText = clips
      .map((c) => (c.subtitle || c.narration || c.title).trim())
      .filter(Boolean)
      .slice(0, 4)
      .join(' — ');
    const captionPack = [
      `🔥 ${activeProject.title}`,
      '',
      keyText || 'مضخات ومنظومات حريق أصلية 100% مع فحص وضمان كامل.',
      '',
      `🚚 توصيل مجاني داخل بغداد`,
      `📞 للطلب والاستفسار واتساب: ${settings.phone}`,
      `📍 ${(STUDIO_BRANCHES || []).map((b) => b.addressAr).join(' | ')}`,
      '',
      '#جنة_الحارث #بغداد #مضخات #مضخات_مياه #منظومات_حريق #العراق #تجهيزات_صناعية #سيد_سلطان_علي #الكرغولية',
    ].join('\n');
    const blob = new Blob([captionPack], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const ta = document.createElement('a');
    ta.href = url;
    ta.download = `${safeName}_caption.txt`;
    ta.click();
    URL.revokeObjectURL(url);
    void navigator.clipboard.writeText(captionPack);
    onNotify('تم تجهيز حزمة النشر (غلاف PNG + ترجمة SRT + كابشن وهاشتاغات عراقية نُسخت للحافظة)!', 'success');
  };

  const IRAQI_VIDEO_HOOKS = [
    { label: 'ضعف المي بالسطح', text: 'إذا المي بالسطح ضعيف ويوجع راسك... هذا الحل النهائي من جنة الحارث!' },
    { label: 'مضخات غاطسة', text: 'غاطسة أصلية تتحمل الشغل الثقيل وما تحمى... مفحوصة ومضمونة ١٠٠٪!' },
    { label: 'منظومات حريق', text: 'سلامة مشروعك ما بيها مزاح! منظومات حريق معتمدة وتنفيذ هندسي كامل.' },
    { label: 'مضخات زفت ودهن', text: 'تحتاج مضخة زفت أو دهن للورش والمصانع؟ عدنا الأصلية جاهزة للتسليم الفوري!' },
    { label: 'توصيل مجاني بغداد', text: 'اطلبها هسه وتوصلك مجاناً لباب بيتك أو موقعك داخل بغداد!' },
  ];

  const appendVsComparisonClip = () => {
    const { w, h } = getCanvasSize(activeProject.aspectRatio);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#040914');
    bg.addColorStop(1, '#09152b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const base = Math.min(w, h);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00e5ff';
    ctx.font = `800 ${Math.round(base * 0.055)}px Cairo, sans-serif`;
    ctx.fillText('مقارنة سريعة — يا هو يناسبك أكثر؟', w / 2, h * 0.14);

    // Card A
    const pad = w * 0.06;
    const cardW = w - pad * 2;
    const cardH = h * 0.25;
    ctx.fillStyle = 'rgba(0, 114, 255, 0.22)';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(pad, h * 0.22, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(base * 0.052)}px Cairo, sans-serif`;
    ctx.fillText(vsNameA, w / 2, h * 0.31);
    ctx.fillStyle = '#bae6fd';
    ctx.font = `600 ${Math.round(base * 0.032)}px Cairo, sans-serif`;
    ctx.fillText(vsSpecA, w / 2, h * 0.39);

    // VS badge
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.515, Math.round(base * 0.055), 0, Math.PI * 2);
    ctx.fill();
    ctx.direction = 'ltr';
    ctx.fillStyle = '#09111f';
    ctx.font = `900 ${Math.round(base * 0.044)}px "IBM Plex Mono", monospace`;
    ctx.fillText('VS', w / 2, h * 0.515 + base * 0.016);

    // Card B
    ctx.direction = 'rtl';
    ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.strokeStyle = '#10f5a0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(pad, h * 0.56, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(base * 0.052)}px Cairo, sans-serif`;
    ctx.fillText(vsNameB, w / 2, h * 0.65);
    ctx.fillStyle = '#bbf7d0';
    ctx.font = `600 ${Math.round(base * 0.032)}px Cairo, sans-serif`;
    ctx.fillText(vsSpecB, w / 2, h * 0.73);

    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = `700 ${Math.round(base * 0.03)}px Cairo, sans-serif`;
    ctx.fillText(`${settings.companyNameAr} · ${settings.phone} · توصيل مجاني لبغداد`, w / 2, h * 0.91);

    const clip: TimelineClip = {
      id: `vs-${Date.now()}`,
      track: 'video',
      title: `VS: ${vsNameA} ضد ${vsNameB}`,
      startSec: totalDuration,
      durationSec: 4.5,
      speed: 1,
      sourceUrl: c.toDataURL('image/png'),
      mediaType: 'image',
      cameraMove: 'zoom-in',
      transition: 'slide-left',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.04,
      brightness: 100,
      contrast: 104,
      saturation: 106,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'none',
      mask: 'none',
      textAnim: 'pop',
      subtitle: `${vsNameA} لو ${vsNameB}؟ اكتب رأيك بالتعليقات!`,
      volume: 1,
    };
    commitChange({ ...activeProject, clips: [...clips, clip] });
    setSelectedClipId(clip.id);
    onNotify('تمت إضافة لقطة المقارنة (VS Reel) إلى التايملاين!', 'success');
  };

  const appendPromoOfferClip = () => {
    const { w, h } = getCanvasSize(activeProject.aspectRatio);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1a0612');
    bg.addColorStop(0.5, '#2d0c24');
    bg.addColorStop(1, '#08182e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const base = Math.min(w, h);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(8, Math.round(base * 0.012));
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    // Top urgent badge
    ctx.fillStyle = '#e11d48';
    const bw = Math.min(w * 0.78, 520);
    const bh = Math.round(base * 0.09);
    ctx.beginPath();
    ctx.roundRect((w - bw) / 2, h * 0.16, bw, bh, 999);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(base * 0.036)}px Cairo, sans-serif`;
    ctx.fillText(promoBadge, w / 2, h * 0.16 + bh * 0.65);

    ctx.fillStyle = '#fef08a';
    ctx.font = `800 ${Math.round(base * 0.068)}px Cairo, sans-serif`;
    ctx.fillText(promoTitle, w / 2, h * 0.36);

    // Old price struck through
    ctx.direction = 'ltr';
    ctx.fillStyle = 'rgba(226,232,240,0.6)';
    ctx.font = `700 ${Math.round(base * 0.062)}px "IBM Plex Mono", monospace`;
    ctx.fillText(promoOldPrice, w / 2, h * 0.49);
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2 - base * 0.12, h * 0.475);
    ctx.lineTo(w / 2 + base * 0.12, h * 0.475);
    ctx.stroke();

    // New glowing price
    ctx.fillStyle = '#10f5a0';
    ctx.font = `900 ${Math.round(base * 0.12)}px "IBM Plex Mono", monospace`;
    ctx.fillText(promoNewPrice, w / 2, h * 0.65);

    ctx.direction = 'rtl';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(base * 0.034)}px Cairo, sans-serif`;
    ctx.fillText(`اطلب الآن: ${settings.phone} — ${settings.companyNameAr}`, w / 2, h * 0.8);

    const clip: TimelineClip = {
      id: `promo-${Date.now()}`,
      track: 'video',
      title: `عرض: ${promoTitle}`,
      startSec: totalDuration,
      durationSec: 4,
      speed: 1,
      sourceUrl: c.toDataURL('image/png'),
      mediaType: 'image',
      cameraMove: 'zoom-in',
      transition: 'zoom-cross',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.06,
      brightness: 102,
      contrast: 106,
      saturation: 108,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'none',
      mask: 'none',
      textAnim: 'pop',
      subtitle: `${promoTitle} بسعر ${promoNewPrice} فقط!`,
      volume: 1,
    };
    commitChange({ ...activeProject, clips: [...clips, clip] });
    setSelectedClipId(clip.id);
    onNotify('تمت إضافة بطاقة العرض والخصم الفوري للتايملاين!', 'success');
  };

  const preExportIssues = useMemo(() => {
    const issues: string[] = [];
    if (!activeProject.voiceoverDataUrl && !activeProject.musicDataUrl) {
      issues.push('لا يوجد صوت (تعليق أو موسيقى) مرفق بالمشروع');
    }
    if (totalDuration > 60 && activeProject.aspectRatio === '9:16') {
      issues.push('مدة الريلز أطول من 60 ثانية');
    }
    if (!clips.some((c) => c.title.includes('خاتمة') || c.id.startsWith('outro-'))) {
      issues.push('لا توجد بطاقة خاتمة Outro برقم الهاتف');
    }
    if (clips.some((c) => !(c.subtitle || '').trim())) {
      issues.push('بعض المشاهد بدون ترجمة سفلية');
    }
    return issues;
  }, [activeProject.voiceoverDataUrl, activeProject.musicDataUrl, activeProject.aspectRatio, clips, totalDuration]);

  const autoFixPreExport = () => {
    let nextClips = clips.map((c) =>
      (c.subtitle || '').trim() ? c : { ...c, subtitle: c.title || `${settings.companyNameAr} — ${settings.phone}` }
    );
    const hasOutro = nextClips.some((c) => c.title.includes('خاتمة') || c.id.startsWith('outro-'));
    commitChange({
      ...activeProject,
      clips: nextClips,
      autoDucking: true,
      autoCaptionsHormozi: true,
    });
    if (!hasOutro) {
      // Queue outro addition cleanly right after state commit
      setTimeout(() => appendBrandedOutro(), 40);
    }
    onNotify('تم تطبيق الإصلاحات التلقائية (تفعيل Auto-Ducking + تعبئة الترجمات + إضافة الخاتمة)!', 'success');
  };

  const openAbThumbnails = () => {
    const srcCanvas = canvasRef.current;
    if (!srcCanvas) return;
    renderFrame(currentTime);
    const variants: { label: string; badge: string; color1: string; color2: string }[] = [
      { label: 'ليزر نيون (Reels)', badge: 'الأقوى في بغداد!', color1: '#00e5ff', color2: '#10f5a0' },
      { label: 'فخامة ذهبية (YouTube)', badge: 'وكالة أصلية 100%', color1: '#fbbf24', color2: '#f59e0b' },
      { label: 'عرض عاجل (TikTok)', badge: 'توصيل مجاني اليوم', color1: '#ff2e63', color2: '#fb923c' },
    ];
    const generated = variants.map((v) => {
      const c = document.createElement('canvas');
      c.width = 720;
      c.height = 405;
      const g = c.getContext('2d');
      if (g) {
        g.drawImage(srcCanvas, 0, 0, 720, 405);
        const bg = g.createLinearGradient(0, 180, 0, 405);
        bg.addColorStop(0, 'rgba(2,6,23,0)');
        bg.addColorStop(1, 'rgba(2,6,23,0.92)');
        g.fillStyle = bg;
        g.fillRect(0, 180, 720, 225);
        g.strokeStyle = v.color1;
        g.lineWidth = 8;
        g.strokeRect(4, 4, 712, 397);
        g.direction = 'rtl';
        g.textAlign = 'center';
        g.font = '900 42px Cairo, sans-serif';
        const tx = g.createLinearGradient(160, 0, 560, 0);
        tx.addColorStop(0, v.color1);
        tx.addColorStop(1, v.color2);
        g.fillStyle = tx;
        g.fillText(activeProject.hookFlashText || v.badge, 360, 326);
        g.font = '700 22px Cairo, sans-serif';
        g.fillStyle = '#FFFFFF';
        g.fillText(`${settings.companyNameAr} • ${settings.phone}`, 360, 370);
      }
      return { label: v.label, dataUrl: c.toDataURL('image/png') };
    });
    setThumbPreviews(generated);
    setThumbModalOpen(true);
  };

  const handleDropClip = (targetIdx: number) => {
    if (dragClipIdx === null || dragClipIdx === targetIdx) {
      setDragClipIdx(null);
      return;
    }
    const next = [...clips];
    const [moved] = next.splice(dragClipIdx, 1);
    next.splice(targetIdx, 0, moved);
    commitChange({ ...activeProject, clips: next });
    setDragClipIdx(null);
    onNotify('تم إعادة ترتيب المشهد بالسحب والإفلات!', 'success');
  };

  const copyFfmpegCmd = async () => {
    const safeName = activeProject.title.replace(/\s+/g, '_');
    const cmd = `ffmpeg -i "${safeName}.webm" -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k "${safeName}.mp4"`;
    await navigator.clipboard.writeText(cmd);
    onNotify('تم نسخ أمر FFmpeg لتحويل الفيديو إلى MP4 بجودة عالية.', 'success');
  };

  const exportSrt = () => {
    let cursor = 0;
    const lines = clips.map((c, idx) => {
      const eff = c.durationSec / Math.max(0.5, c.speed);
      const start = formatSrtTime(cursor);
      cursor += eff;
      const end = formatSrtTime(cursor);
      const caption = (c.narration || c.subtitle || c.title).trim();
      return `${idx + 1}\n${start} --> ${end}\n${caption}\n`;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.title.replace(/\s+/g, '_')}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('تم تصدير ملف الترجمة .SRT الجاهز لـ TikTok وYouTube!', 'success');
  };

  const applyCuesToTimeline = (cues: { text: string }[], sourceLabel: string) => {
    if (!cues.length || !clips.length) return;
    const nextClips = clips.map((c, idx) => ({
      ...c,
      subtitle: cues[idx % cues.length].text,
      textAnim: 'pop' as TimelineClip['textAnim'],
    }));
    commitChange({
      ...activeProject,
      clips: nextClips,
      autoCaptionsHormozi: true,
      subtitleStyle: 'reels-glow',
    });
    onNotify(`تم توزيع ${cues.length} شريحة ترجمة من ${sourceLabel} على المشاهد!`, 'success');
  };

  const handleTranscribeAudioData = async (audioDataUrl: string, mimeType: string) => {
    setTranscribing(true);
    try {
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: audioDataUrl, mimeType }),
      });
      const data = (await res.json()) as { text?: string; cues?: { text: string }[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تفريغ الصوت. تأكد من تفعيل GEMINI_API_KEY على الخادم.');
      }
      if (data.text) setAutoSubScript(data.text);
      if (Array.isArray(data.cues) && data.cues.length > 0) {
        applyCuesToTimeline(data.cues, 'التفريغ الصوتي');
      } else if (data.text) {
        const split = data.text
          .split(/[\n.!؟،]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((text) => ({ text }));
        applyCuesToTimeline(split, 'التفريغ الصوتي');
      } else {
        onNotify('تم فحص الصوت ولم يتم رصد كلام واضح.', 'info');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تفريغ الصوت.', 'error');
    } finally {
      setTranscribing(false);
    }
  };

  const handleIraqiTts = async () => {
    const clean = ttsText.trim();
    if (!clean) {
      onNotify('اكتب نص التعليق الصوتي العراقي أولاً أو اسحبه من المشاهد.', 'info');
      return;
    }
    setTtsLoading(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          voice: ttsVoice,
          dialect: 'iraqi',
          mood: ttsMood,
        }),
      });
      const data = (await res.json()) as { audioDataUrl?: string; error?: string };
      if (!res.ok || !data.audioDataUrl) {
        throw new Error(data.error || 'تعذر توليد الصوت العراقي. تأكد من إعداد GEMINI_API_KEY على الخادم.');
      }
      commitChange({
        ...activeProject,
        voiceoverDataUrl: data.audioDataUrl,
        autoDucking: true,
        voiceVolume: Math.max(0.85, activeProject.voiceVolume || 1),
      });
      onNotify('تم توليد التعليق الصوتي العراقي وإرفاقه بالتايملاين مع Auto-Ducking!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر توليد الصوت العراقي.', 'error');
    } finally {
      setTtsLoading(false);
    }
  };

  const handlePreviewSpeechLocal = () => {
    const clean = ttsText.trim() || clips.map((c) => c.narration || c.subtitle || c.title).join('. ');
    if (!clean || !('speechSynthesis' in window)) {
      onNotify('المعاينة الصوتية غير متاحة بهذا المتصفح أو لا يوجد نص.', 'info');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'ar-IQ';
    utter.rate = 0.98;
    const arVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().includes('ar-iq') || v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) utter.voice = arVoice;
    window.speechSynthesis.speak(utter);
    onNotify('تم تشغيل معاينة صوتية محلية سريعة.', 'info');
  };

  // Real Keyboard Shortcuts: Space (play/pause), Ctrl+Z (undo), Ctrl+Y (redo), S (split), Delete (delete)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        splitSelected();
      } else if (e.key === 'Delete') {
        deleteClip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const applyViralPreset = (
    preset: 'million-laser' | 'tiktok-shock' | 'luxury-gold' | 'industrial-doc' | 'corporate-launch' | 'flash-sale-reel'
  ) => {
    const map = {
      'million-laser': {
        label: 'مليونّي ليزري',
        aspectRatio: '9:16' as const,
        subtitleStyle: 'reels-glow' as SubtitleStyle,
        promoBadge: 'free-delivery' as PromoBadgeId,
        lut: 'industrial-blue' as LutPreset,
        mask: 'none' as MaskPreset,
        textAnim: 'pop' as TextAnimation,
        transition: 'zoom-cross' as TransitionPreset,
        hookFlashText: 'الأقوى في بغداد — وصلت!',
        tickerEnabled: true,
        tickerText: `توصيل مجاني داخل بغداد ★ أصلي 100% مع فحص ★ ${settings.companyNameAr} ★ ${settings.phone} ★`,
        tickerPosition: 'bottom' as const,
        showProgressBar: true,
        ctaFlashEnd: true,
        laserFrame: true,
        filmGrain: false,
        fadeOutClips: true,
        lowerThirdEnabled: false,
        bpm: 128,
      },
      'tiktok-shock': {
        label: 'تيك توك صاعق',
        aspectRatio: '9:16' as const,
        subtitleStyle: 'emerald-box' as SubtitleStyle,
        promoBadge: 'special-offer' as PromoBadgeId,
        lut: 'high-contrast' as LutPreset,
        mask: 'none' as MaskPreset,
        textAnim: 'typewriter' as TextAnimation,
        transition: 'wipe' as TransitionPreset,
        hookFlashText: 'لا تشتري مضخة قبل تشوف هذا!',
        tickerEnabled: true,
        tickerText: `عرض محدود ★ اتصل الآن ${settings.phone} ★ فحص وتشغيل مضمون قبل التسليم ★`,
        tickerPosition: 'top' as const,
        showProgressBar: true,
        ctaFlashEnd: true,
        laserFrame: true,
        filmGrain: true,
        fadeOutClips: false,
        lowerThirdEnabled: false,
        bpm: 138,
      },
      'luxury-gold': {
        label: 'فخامة ذهبية',
        aspectRatio: '16:9' as const,
        subtitleStyle: 'classic' as SubtitleStyle,
        promoBadge: 'original-100' as PromoBadgeId,
        lut: 'warm-gold' as LutPreset,
        mask: 'cinematic-bars' as MaskPreset,
        textAnim: 'fade-up' as TextAnimation,
        transition: 'fade' as TransitionPreset,
        hookFlashText: `${settings.companyNameAr}`,
        tickerEnabled: false,
        tickerText: '',
        tickerPosition: 'bottom' as const,
        showProgressBar: true,
        ctaFlashEnd: true,
        laserFrame: false,
        filmGrain: true,
        fadeOutClips: true,
        lowerThirdEnabled: true,
        bpm: 96,
      },
      'industrial-doc': {
        label: 'وثائقي صناعي',
        aspectRatio: '16:9' as const,
        subtitleStyle: 'classic' as SubtitleStyle,
        promoBadge: 'warranty' as PromoBadgeId,
        lut: 'cinematic-teal' as LutPreset,
        mask: 'vignette' as MaskPreset,
        textAnim: 'slide-in' as TextAnimation,
        transition: 'fade' as TransitionPreset,
        hookFlashText: 'جودة هندسية بمعايير عالمية',
        tickerEnabled: true,
        tickerText: `HLEM ★ TURKSAN POMPA ★ IRANIAN PUMP ★ GENERAL TECH ★ D&FU ALHARETH ★ ${settings.phone}`,
        tickerPosition: 'bottom' as const,
        showProgressBar: false,
        ctaFlashEnd: false,
        laserFrame: false,
        filmGrain: true,
        fadeOutClips: true,
        lowerThirdEnabled: true,
        bpm: 108,
      },
      'corporate-launch': {
        label: 'إطلاق رسمي',
        aspectRatio: '16:9' as const,
        subtitleStyle: 'classic' as SubtitleStyle,
        promoBadge: 'original-100' as PromoBadgeId,
        lut: 'industrial-blue' as LutPreset,
        mask: 'cinematic-bars' as MaskPreset,
        textAnim: 'slide-in' as TextAnimation,
        transition: 'zoom-blur' as TransitionPreset,
        hookFlashText: 'إصدار جديد من جنة الحارث',
        tickerEnabled: false,
        tickerText: '',
        tickerPosition: 'bottom' as const,
        showProgressBar: true,
        ctaFlashEnd: true,
        laserFrame: false,
        filmGrain: false,
        fadeOutClips: true,
        lowerThirdEnabled: true,
        bpm: 100,
      },
      'flash-sale-reel': {
        label: 'تخفيضات سريعة',
        aspectRatio: '9:16' as const,
        subtitleStyle: 'emerald-box' as SubtitleStyle,
        promoBadge: 'special-offer' as PromoBadgeId,
        lut: 'high-contrast' as LutPreset,
        mask: 'none' as MaskPreset,
        textAnim: 'pop' as TextAnimation,
        transition: 'flash-white' as TransitionPreset,
        hookFlashText: 'عرض لفترة محدودة!',
        tickerEnabled: true,
        tickerText: `خصم خاص لفترة محدودة ★ اطلب الآن ${settings.phone} ★ توصيل مجاني داخل بغداد ★`,
        tickerPosition: 'bottom' as const,
        showProgressBar: true,
        ctaFlashEnd: true,
        laserFrame: true,
        filmGrain: false,
        fadeOutClips: false,
        lowerThirdEnabled: false,
        bpm: 140,
      },
    }[preset];

    const updatedClips = clips.map((c, idx) => ({
      ...c,
      lut: map.lut,
      mask: map.mask,
      textAnim: map.textAnim,
      transition: map.transition,
      cameraMove: (idx % 2 === 0 ? 'zoom-in' : 'pan-left') as TimelineClip['cameraMove'],
    }));
    commitChange({
      ...activeProject,
      aspectRatio: map.aspectRatio,
      subtitleStyle: map.subtitleStyle,
      promoBadge: map.promoBadge,
      hookFlashText: map.hookFlashText,
      tickerEnabled: map.tickerEnabled,
      tickerText: map.tickerText,
      tickerPosition: map.tickerPosition,
      showProgressBar: map.showProgressBar,
      ctaFlashEnd: map.ctaFlashEnd,
      laserFrame: map.laserFrame,
      filmGrain: map.filmGrain,
      fadeOutClips: map.fadeOutClips,
      lowerThirdEnabled: map.lowerThirdEnabled,
      viralPresetId: preset,
      bpm: map.bpm,
      showLogo: true,
      showPhoneBar: true,
      showBranchesEndCard: true,
      clips: updatedClips,
    });
    onNotify(`تم تطبيق القالب السينمائي «${map.label}» بنقرة واحدة!`, 'success');
  };

  const toggleAdrDubbing = async () => {
    if (adrRecording) {
      if (adrRecorderRef.current && adrRecorderRef.current.state !== 'inactive') {
        adrRecorderRef.current.stop();
      }
      setAdrRecording(false);
      setIsPlaying(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      adrChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) adrChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(adrChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            commitChange({ ...activeProject, voiceoverDataUrl: reader.result });
            onNotify('تم تسجيل الدبلجة المباشرة ودمجها مع الفيديو!', 'success');
          }
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      adrRecorderRef.current = mr;
      setCurrentTime(0);
      setIsPlaying(true);
      mr.start();
      setAdrRecording(true);
      onNotify('تكلّم الآن أثناء عرض الفيديو! اضغط إيقاف عند الانتهاء.', 'info');
    } catch {
      onNotify('تعذر فتح الميكروفون للدبلجة المباشرة.', 'error');
    }
  };

  const handleStoryAutoAssemble = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 8);
    if (files.length === 0) return;
    const readDataUrl = (file: File) =>
      new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
        r.readAsDataURL(file);
      });
    const urls = (await Promise.all(files.map(readDataUrl))).filter(Boolean);
    const beatDur = Number((60 / Math.max(80, activeProject.bpm || 120) * 6).toFixed(1));
    const newClips: TimelineClip[] = urls.map((url, idx) => ({
      id: `story-${Date.now()}-${idx}`,
      track: 'video',
      title: `لقطة ستوري ${idx + 1}`,
      startSec: idx * beatDur,
      durationSec: Math.max(2.5, Math.min(4.5, beatDur)),
      speed: 1,
      sourceUrl: url,
      mediaType: 'image',
      cameraMove: idx % 3 === 0 ? 'zoom-in' : idx % 3 === 1 ? 'zoom-out' : 'pan-right',
      transition: idx % 2 === 0 ? 'zoom-cross' : 'wipe',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.14,
      brightness: 105,
      contrast: 108,
      saturation: 112,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'industrial-blue',
      mask: 'none',
      textAnim: 'pop',
      subtitle: idx === 0 ? settings.companyNameAr : idx === urls.length - 1 ? `توصيل مجاني داخل بغداد • ${settings.phone}` : 'أصلي 100% ومفحوص قبل التسليم',
      volume: 1,
    }));
    commitChange({
      ...activeProject,
      aspectRatio: '9:16',
      subtitleStyle: 'reels-glow',
      showProgressBar: true,
      laserFrame: true,
      ctaFlashEnd: true,
      tickerEnabled: true,
      clips: newClips,
    });
    setSelectedClipId(newClips[0]?.id || '');
    onNotify(`تم تجميع ستوري 9:16 من ${newClips.length} صور جاهز للتصدير!`, 'success');
    e.target.value = '';
  };

  return (
    <div className="space-y-4 animate-view">
      {activeProject.voiceoverDataUrl && <audio ref={voiceAudioRef} src={activeProject.voiceoverDataUrl} preload="auto" />}
      {activeProject.musicDataUrl && <audio ref={musicAudioRef} src={activeProject.musicDataUrl} loop preload="auto" />}

      {/* Viral Million-View 1-Click Preset Strip */}
      <div className="studio-panel laser-line flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-laser">
            <Zap className="h-4 w-4 text-cyan-400" />
            قوالب فيديوهات مليونية بضغطة:
          </span>
          {(
            [
              { id: 'million-laser', label: 'مليونّي ليزري' },
              { id: 'tiktok-shock', label: 'تيك توك صاعق' },
              { id: 'luxury-gold', label: 'فخامة ذهبية' },
              { id: 'industrial-doc', label: 'وثائقي صناعي' },
              { id: 'corporate-launch', label: 'إطلاق رسمي' },
              { id: 'flash-sale-reel', label: 'تخفيضات سريعة' },
            ] as const
          ).map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => applyViralPreset(pr.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                activeProject.viralPresetId === pr.id
                  ? 'btn-laser border-transparent'
                  : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-text)] hover:border-cyan-400/60'
              }`}
            >
              {pr.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={storyInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handleStoryAutoAssemble(e)} />
          <button
            type="button"
            onClick={() => storyInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-600 hover:text-white transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            صانع ستوري 9:16
          </button>
          <button
            type="button"
            onClick={() => void toggleAdrDubbing()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              adrRecording
                ? 'border-rose-500 bg-rose-600/25 text-rose-200 animate-pulse'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-600 hover:text-white'
            }`}
          >
            {adrRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {adrRecording ? 'إيقاف وحفظ الدبلجة' : 'دبلجة صوتية مباشرة'}
          </button>
          {ffmpegAvailable === true && (
            <span className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300">
              FFmpeg جاهز ✓
            </span>
          )}
        </div>
      </div>

      {/* Top Transport & Export Bar */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={undoStack.length === 0}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-text)] disabled:opacity-35 hover:border-blue-500/40"
            title="تراجع"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={redoStack.length === 0}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-text)] disabled:opacity-35 hover:border-blue-500/40"
            title="إعادة"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          {projects && projects.length > 0 && onSelectProject && (
            <div className="flex items-center gap-1.5">
              <select
                value={activeProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="max-w-[180px] rounded-lg border border-cyan-500/35 bg-[var(--studio-elevated)] px-2.5 py-2 text-xs font-bold text-[var(--studio-text)]"
                title="التنقل بين المشاريع المحفوظة"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              {onDuplicateProject && (
                <button
                  type="button"
                  onClick={() => onDuplicateProject(activeProject.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-2 text-xs font-bold text-cyan-500 hover:border-cyan-500/40 whitespace-nowrap"
                  title="تكرار المشروع الحالي"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  <span>نسخ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setArchiveOpen((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                  archiveOpen
                    ? 'border-[var(--laser-2)] bg-[var(--laser-1)] text-white'
                    : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-text)] hover:border-cyan-500/40'
                }`}
                title="عرض وبحث أرشيف مشاريع الفيديو"
              >
                <Film className="h-3.5 w-3.5" />
                <span>المشاريع ({projects.length})</span>
              </button>
              {onCreateNewProject && (
                <button
                  type="button"
                  onClick={onCreateNewProject}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-2 text-xs font-bold text-emerald-500 hover:border-emerald-500/40 whitespace-nowrap"
                  title="إنشاء مشروع فيديو جديد"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>مشروع</span>
                </button>
              )}
            </div>
          )}

          <select
            value={activeProject.aspectRatio}
            onChange={(e) => commitChange({ ...activeProject, aspectRatio: e.target.value as StudioProject['aspectRatio'] })}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-2 text-xs font-semibold text-[var(--studio-text)]"
          >
            <option value="16:9">16:9 عرضي (YouTube / بانر)</option>
            <option value="9:16">9:16 عمودي (Reels / TikTok)</option>
            <option value="4:5">4:5 منشور (IG / FB)</option>
            <option value="1:1">1:1 مربع</option>
          </select>

          <button
            type="button"
            onClick={() => {
              const introDur = 2.8;
              const intro: TimelineClip = {
                id: `clip-intro-${Date.now()}`,
                track: 'video',
                title: 'مقدمة جنة الحارث الرسمية',
                startSec: 0,
                durationSec: introDur,
                speed: 1,
                sourceUrl: STUDIO_ASSETS.banner,
                mediaType: 'image',
                cameraMove: 'zoom-in',
                subtitle: `${settings.companyNameAr} — وكالات عالمية أصلية`,
                transition: 'zoom-blur',
                opacity: 1,
                scaleStart: 1,
                scaleEnd: 1.08,
                brightness: 105,
                contrast: 108,
                saturation: 112,
                chromaKeyEnabled: false,
                chromaKeyColor: '#00ff00',
                chromaKeyTolerance: 35,
                lut: 'industrial-blue',
                mask: 'none',
                textAnim: 'pop',
                volume: 1,
              };
              const shifted = activeProject.clips.map((c) => ({ ...c, startSec: c.startSec + introDur }));
              commitChange({ ...activeProject, clips: [intro, ...shifted], logoIntroEnabled: true });
              setSelectedClipId(intro.id);
              setCurrentTime(0);
              onNotify('تمت إضافة مقدمة جنة الحارث الرسمية بداية الفيديو!', 'success');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/35 bg-blue-500/10 px-2.5 py-2 text-[11px] font-bold text-blue-500 dark:text-blue-300 hover:bg-blue-500/20 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>+ Intro</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextStart = activeProject.clips.reduce(
                (acc, c) => Math.max(acc, c.startSec + c.durationSec),
                0
              );
              const outro: TimelineClip = {
                id: `clip-outro-${Date.now()}`,
                track: 'video',
                title: 'خاتمة التواصل والفروع',
                startSec: nextStart,
                durationSec: 3.2,
                speed: 1,
                sourceUrl: STUDIO_ASSETS.banner,
                mediaType: 'image',
                cameraMove: 'static',
                subtitle: `اطلب الآن ${settings.phone} · توصيل مجاني داخل بغداد`,
                transition: 'fade',
                opacity: 1,
                scaleStart: 1,
                scaleEnd: 1.04,
                brightness: 100,
                contrast: 105,
                saturation: 108,
                chromaKeyEnabled: false,
                chromaKeyColor: '#00ff00',
                chromaKeyTolerance: 35,
                lut: 'emerald-brand',
                mask: 'none',
                textAnim: 'fade-up',
                volume: 1,
              };
              commitChange({ ...activeProject, clips: [...activeProject.clips, outro], showBranchesEndCard: true });
              setSelectedClipId(outro.id);
              onNotify('تمت إضافة خاتمة التواصل والفروع الثلاثة نهاية الفيديو!', 'success');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
          >
            <Film className="h-3.5 w-3.5" />
            <span>+ Outro</span>
          </button>

          <button
            type="button"
            onClick={() =>
              commitChange({ ...activeProject, autoCaptionsHormozi: !activeProject.autoCaptionsHormozi })
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-bold whitespace-nowrap transition ${
              activeProject.autoCaptionsHormozi
                ? 'border-amber-500 bg-amber-500/20 text-amber-500 dark:text-amber-300'
                : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-muted)]'
            }`}
            title="ترجمة متحركة كلمة-بكلمة مثل CapCut"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>ترجمة حية</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleUploadMedia}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-blue-500/50"
          >
            <Upload className="h-3.5 w-3.5 text-blue-400" />
            <span>رفع صورة / فيديو</span>
          </button>

          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={handleUploadMusic}
          />
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-emerald-500/50"
          >
            <Music className="h-3.5 w-3.5 text-emerald-400" />
            <span>{activeProject.musicTrackName ? 'تغيير الموسيقى' : 'إرفاق موسيقى'}</span>
          </button>

          <button
            type="button"
            onClick={beatSyncClips}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-emerald-500/50"
          >
            <Wand2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>مزامنة ({activeProject.bpm} BPM)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportSrt}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
            title="تحميل ملف الترجمة SRT لـ TikTok / YouTube / Reels"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>تصدير SRT</span>
          </button>
          <button
            type="button"
            onClick={() => void copyFfmpegCmd()}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-blue-500/40"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>أمر FFmpeg MP4</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSafeZones((s) => !s)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              showSafeZones
                ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-text)]'
            }`}
            title="إظهار مناطق الأمان للريلز وتيك توك"
          >
            <span>مناطق الأمان</span>
          </button>
          <button
            type="button"
            onClick={openAbThumbnails}
            className="flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-2 text-xs font-bold text-blue-300 hover:bg-blue-600 hover:text-white transition"
            title="مقارنة وتنزيل 3 أغلفة A/B للفيديو"
          >
            <span>أغلفة A/B</span>
          </button>
          <button
            type="button"
            onClick={appendBrandedOutro}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
            title="إضافة بطاقة خاتمة احترافية برقم الهاتف وفروع بغداد بنهاية الفيديو"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>خاتمة Outro</span>
          </button>
          <button
            type="button"
            onClick={exportPublishKit}
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-slate-950 transition"
            title="تنزيل غلاف PNG + ترجمة SRT + كابشن وهاشتاغات عراقية جاهزة للنشر"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>حزمة نشر</span>
          </button>
          <button
            type="button"
            onClick={() => void exportAllRatiosBatch()}
            disabled={exporting}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-600 hover:text-white transition disabled:opacity-45"
            title="تصدير تلقائي لـ 9:16 و 1:1 و 16:9 دفعة واحدة"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{batchRatioExporting ? `تصدير ×3 ${exportProgress}%` : 'تصدير ×3 مقاسات'}</span>
          </button>
          {ffmpegAvailable && (
            <button
              type="button"
              onClick={() => void exportWebmWithMixedAudio(true)}
              disabled={exporting}
              className="btn-laser flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs disabled:opacity-50"
            >
              {exporting || mp4Converting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{mp4Converting ? 'تحويل MP4...' : exporting ? `${exportProgress}%` : 'تصدير HD MP4 مباشر'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void exportWebmWithMixedAudio(false)}
            disabled={exporting}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-l from-blue-600 to-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-blue-900/30 hover:opacity-95 disabled:opacity-50"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{exporting ? `${exportProgress}%` : 'WebM + الصوت'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Video Projects Archive Drawer */}
      {archiveOpen && projects && projects.length > 0 && (
        <div className="studio-panel rounded-2xl p-4 space-y-3 animate-view">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-[var(--studio-text)]">أرشيف مشاريع الفيديو ({projects.length})</span>
            <input
              value={archiveQuery}
              onChange={(e) => setArchiveQuery(e.target.value)}
              placeholder="ابحث باسم المشروع..."
              className="w-56 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {projects
              .filter((p) => !archiveQuery.trim() || p.title.toLowerCase().includes(archiveQuery.toLowerCase()))
              .map((p) => {
                const pDur = p.clips.reduce((acc, c) => acc + c.durationSec / Math.max(0.5, c.speed), 0);
                const active = p.id === activeProject.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-2.5 space-y-2 text-[11px] transition ${
                      active
                        ? 'border-[var(--laser-2)] bg-[var(--studio-elevated)]'
                        : 'border-[var(--studio-border)] bg-[var(--studio-bg)]/60'
                    }`}
                  >
                    <div className="font-bold text-[var(--studio-text)] truncate" title={p.title}>{p.title}</div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--studio-muted)] font-mono-tech tabular-nums">
                      <span>{p.clips.length} مشهد · {formatTimecode(pDur)}</span>
                      <span>{p.aspectRatio}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onSelectProject && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(p.id);
                            setArchiveOpen(false);
                          }}
                          className="flex-1 rounded-lg bg-[var(--laser-1)] py-1 text-[10px] font-bold text-white hover:opacity-90"
                        >
                          {active ? 'مفتوح حالياً' : 'فتح'}
                        </button>
                      )}
                      {onDuplicateProject && (
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(p.id)}
                          className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2 py-1 text-[10px] font-bold text-cyan-500 hover:border-cyan-400"
                          title="نسخ المشروع"
                        >
                          نسخ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Live Canvas Monitor */}
        <div className="studio-panel flex flex-col justify-between gap-3 rounded-2xl p-4 lg:col-span-7">
          <div className="relative flex w-full items-center justify-center rounded-xl bg-[#03060C] p-3 border border-[var(--studio-border)]">
            <button
              type="button"
              onClick={() => setSplitPreview((s) => !s)}
              className={`absolute top-2.5 start-2.5 z-10 rounded-lg border px-2 py-1 text-[10px] font-bold backdrop-blur-md transition ${
                splitPreview
                  ? 'border-cyan-400 bg-cyan-500/30 text-white'
                  : 'border-white/20 bg-black/50 text-slate-200 hover:border-cyan-400'
              }`}
              title="مقارنة قبل / بعد الفلتر والألوان"
            >
              {splitPreview ? 'إيقاف قبل/بعد' : 'مقارنة قبل/بعد'}
            </button>
            <div className="relative inline-flex max-w-full overflow-hidden rounded-lg">
              <canvas
                ref={canvasRef}
                className="max-h-[420px] w-auto max-w-full rounded-lg shadow-2xl cursor-grab active:cursor-grabbing touch-none"
                title="اسحب فوق الشاشة لتغيير موضع الترجمة"
              onPointerDown={(e) => {
                dragSubRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  baseX: activeProject.subtitlePosX || 0,
                  baseY: activeProject.subtitlePosY || 0,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!dragSubRef.current.active) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const dx = ((e.clientX - dragSubRef.current.startX) / rect.width) * 100;
                const dy = ((e.clientY - dragSubRef.current.startY) / rect.height) * 100;
                const nextX = Math.max(-35, Math.min(35, Math.round(dragSubRef.current.baseX + dx)));
                const nextY = Math.max(-65, Math.min(10, Math.round(dragSubRef.current.baseY + dy)));
                if (nextX !== (activeProject.subtitlePosX || 0) || nextY !== (activeProject.subtitlePosY || 0)) {
                  onUpdateProject({ ...activeProject, subtitlePosX: nextX, subtitlePosY: nextY });
                }
              }}
              onPointerUp={() => {
                dragSubRef.current.active = false;
              }}
              onPointerCancel={() => {
                dragSubRef.current.active = false;
              }}
            />
              {splitPreview && selectedClip && selectedClip.mediaType !== 'video' && (
                <>
                  <img
                    src={selectedClip.sourceUrl}
                    alt="Original Before Filter"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  />
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-cyan-400 shadow-[0_0_12px_rgba(0,229,255,0.9)]"
                    style={{ left: `${splitPos}%` }}
                  />
                  <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-slate-200">
                    قبل (الأصل)
                  </span>
                  <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-cyan-600/85 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    بعد (الفلتر + النصوص)
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    aria-label="تحريك فاصل المقارنة قبل وبعد"
                    className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                  />
                </>
              )}
            </div>
            {showSafeZones && (
              <div className="pointer-events-none absolute inset-6 flex items-center justify-center">
                <div className="h-full w-full max-w-[82%] border-2 border-dashed border-amber-400/70 rounded-lg relative">
                  <span className="absolute top-1.5 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                    منطقة آمنة Reels / TikTok
                  </span>
                  <div className="absolute bottom-0 inset-x-0 h-[18%] border-t border-dashed border-rose-400/60 bg-rose-500/10" />
                  <div className="absolute inset-y-0 left-0 w-[14%] border-r border-dashed border-rose-400/60 bg-rose-500/10" />
                </div>
              </div>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-l from-blue-600 to-emerald-600 text-white shadow-md hover:opacity-90"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <span className="font-mono-tech text-xs font-semibold text-[var(--studio-text)]">
                {formatTimecode(currentTime)} <span className="text-[var(--studio-muted)]">/ {formatTimecode(totalDuration)}</span>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              className="h-1.5 flex-1 min-w-[160px] accent-blue-500"
            />
          </div>

          {/* Keyless AI Scene Generator Strip */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
            <input
              value={aiImgPrompt}
              onChange={(e) => setAiImgPrompt(e.target.value)}
              placeholder="وصف مشهد جديد بالذكاء الاصطناعي (بدون مفتاح API!)..."
              className="flex-1 min-w-[160px] bg-transparent text-xs text-[var(--studio-text)] placeholder:text-[var(--studio-muted)] focus:outline-none"
            />
            <select
              value={aiImgModel}
              onChange={(e) => setAiImgModel(e.target.value)}
              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] font-bold text-[var(--studio-text)]"
            >
              {POLLINATIONS_IMAGE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void generateKeylessSceneImage()}
              disabled={generatingAiImg || !aiImgPrompt.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-45"
            >
              {generatingAiImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
              <span>{generatingAiImg ? 'جارٍ التوليد...' : 'توليد مشهد مجاني'}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--studio-muted)] px-1">
            <span>اختصارات:</span>
            <span><kbd className="rounded border border-[var(--studio-border)] px-1 font-mono-tech">Space</kbd> تشغيل/إيقاف</span>
            <span><kbd className="rounded border border-[var(--studio-border)] px-1 font-mono-tech">S</kbd> تقسيم</span>
            <span><kbd className="rounded border border-[var(--studio-border)] px-1 font-mono-tech">Del</kbd> حذف</span>
            <span><kbd className="rounded border border-[var(--studio-border)] px-1 font-mono-tech">Ctrl+Z</kbd> تراجع</span>
          </div>
        </div>

        {/* Clean 4-Tab Effects & Brand Overlays Inspector */}
        <div className="studio-panel rounded-2xl overflow-hidden lg:col-span-5 flex flex-col max-h-[600px]">
          <div className="flex items-center justify-between border-b border-[var(--studio-border)] px-3.5 py-2.5">
            <h3 className="text-xs font-black text-[var(--studio-text)]">لوحة التحكم بالمشهد</h3>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => moveClip(-1)} className="rounded p-1.5 hover:bg-white/10" title="تقديم">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => moveClip(1)} className="rounded p-1.5 hover:bg-white/10" title="تأخير">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={duplicateSelected} className="rounded p-1.5 hover:bg-white/10" title="نسخ">
                <CopyPlus className="h-3.5 w-3.5 text-emerald-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!selectedClip) return;
                  commitChange({
                    ...activeProject,
                    clips: clips.map((c) => ({
                      ...c,
                      brightness: selectedClip.brightness,
                      contrast: selectedClip.contrast,
                      saturation: selectedClip.saturation,
                      lut: selectedClip.lut,
                      mask: selectedClip.mask,
                    })),
                  });
                  onNotify('تم تطبيق ألوان المشهد الحالي على جميع المشاهد.', 'success');
                }}
                className="rounded px-2 py-1 text-[10px] font-bold text-amber-400 border border-amber-500/30 hover:bg-amber-500/15 whitespace-nowrap"
                title="تطبيق التلوين والفلتر على كل المشاهد"
              >
                تعميم اللون
              </button>
              <button type="button" onClick={splitSelected} className="rounded p-1.5 hover:bg-white/10" title="تقسيم عند المؤشر (S)">
                <Scissors className="h-3.5 w-3.5 text-blue-400" />
              </button>
              <button type="button" onClick={deleteClip} className="rounded p-1.5 hover:bg-rose-500/20" title="حذف">
                <Trash2 className="h-3.5 w-3.5 text-rose-400" />
              </button>
            </div>
          </div>

          {/* Inspector 5-Tab Pro Bar */}
          <div className="grid grid-cols-5 border-b border-[var(--studio-border)] bg-[var(--studio-bg)]/50">
            {(
              [
                { id: 'scene', label: 'المشهد' },
                { id: 'color', label: 'الألوان' },
                { id: 'brand', label: 'الهوية' },
                { id: 'fx', label: 'مؤثرات AI' },
                { id: 'audio', label: 'الصوت' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id)}
                className={`px-1 py-2.5 text-[10.5px] font-bold border-b-2 transition whitespace-nowrap ${
                  inspectorTab === t.id
                    ? 'border-[var(--laser-2)] text-[var(--laser-1)] dark:text-[var(--laser-2)] bg-[var(--studio-elevated)]/70'
                    : 'border-transparent text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            {/* TAB 1: SCENE & MOTION */}
            {inspectorTab === 'scene' && selectedClip && (
              <>
                <input
                  value={selectedClip.title}
                  onChange={(e) => updateSelected({ title: e.target.value })}
                  placeholder="عنوان المشهد"
                  className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 font-semibold text-[var(--studio-text)]"
                />
                <input
                  value={selectedClip.subtitle || ''}
                  onChange={(e) => updateSelected({ subtitle: e.target.value })}
                  placeholder="النص المتحرك / الترجمة على الشاشة"
                  className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-[var(--studio-text)]"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span className="font-mono-tech">المدة ({selectedClip.durationSec}s)</span>
                    <input
                      type="range"
                      min={1.5}
                      max={15}
                      step={0.5}
                      value={selectedClip.durationSec}
                      onChange={(e) => updateSelected({ durationSec: Number(e.target.value) })}
                      className="w-full accent-blue-500"
                    />
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span className="font-mono-tech">السرعة ({selectedClip.speed}x)</span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.1}
                      value={selectedClip.speed}
                      onChange={(e) => updateSelected({ speed: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span className="font-mono-tech">Keyframe بداية ({selectedClip.scaleStart.toFixed(2)}x)</span>
                    <input
                      type="range"
                      min={0.8}
                      max={1.5}
                      step={0.02}
                      value={selectedClip.scaleStart}
                      onChange={(e) => updateSelected({ scaleStart: Number(e.target.value) })}
                      className="w-full accent-blue-500"
                    />
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span className="font-mono-tech">Keyframe نهاية ({selectedClip.scaleEnd.toFixed(2)}x)</span>
                    <input
                      type="range"
                      min={0.8}
                      max={1.5}
                      step={0.02}
                      value={selectedClip.scaleEnd}
                      onChange={(e) => updateSelected({ scaleEnd: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>الانتقال</span>
                    <select
                      value={selectedClip.transition}
                      onChange={(e) => updateSelected({ transition: e.target.value as TransitionPreset })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="none">بدون</option>
                      <option value="fade">Fade</option>
                      <option value="slide-left">Slide Left</option>
                      <option value="wipe">Wipe</option>
                      <option value="zoom-cross">Zoom Cross</option>
                      <option value="glitch-laser">Glitch ليزري</option>
                      <option value="whip-pan">Whip Pan سريع</option>
                      <option value="flash-white">Flash فلاش أبيض</option>
                      <option value="zoom-blur">Zoom Blur سينمائي</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>حركة النص</span>
                    <select
                      value={selectedClip.textAnim}
                      onChange={(e) => updateSelected({ textAnim: e.target.value as TextAnimation })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="fade-up">Fade Up</option>
                      <option value="typewriter">Typewriter</option>
                      <option value="pop">Pop</option>
                      <option value="slide-in">Slide In</option>
                      <option value="none">ثابت</option>
                    </select>
                  </label>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 px-3 py-2 text-[11px]">
                  <span className="font-semibold text-[var(--studio-text)]">تلاشي ناعم بنهاية كل مشهد (Fade-out)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(activeProject.fadeOutClips)}
                    onChange={(e) => commitChange({ ...activeProject, fadeOutClips: e.target.checked })}
                    className="accent-cyan-500 h-4 w-4"
                  />
                </label>

                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/50 p-3 space-y-2 text-[11px]">
                  <label className="flex items-center justify-between font-bold text-cyan-400">
                    <span>شريط Lower-Third احترافي (بث مباشر)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeProject.lowerThirdEnabled)}
                      onChange={(e) => commitChange({ ...activeProject, lowerThirdEnabled: e.target.checked })}
                      className="accent-cyan-400 h-4 w-4"
                    />
                  </label>
                  {activeProject.lowerThirdEnabled && (
                    <div className="space-y-2">
                      <input
                        value={activeProject.lowerThirdTitle || ''}
                        onChange={(e) => commitChange({ ...activeProject, lowerThirdTitle: e.target.value })}
                        placeholder="العنوان الرئيسي (افتراضياً: عنوان المشهد)"
                        className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                      />
                      <input
                        value={activeProject.lowerThirdSubtitle || ''}
                        onChange={(e) => commitChange({ ...activeProject, lowerThirdSubtitle: e.target.value })}
                        placeholder={`العنوان الفرعي (مثال: ${settings.companyNameAr} • ${settings.phone})`}
                        className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/50 p-3 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between font-bold text-[var(--studio-text)]">
                    <span>تحريك المشهد (Transform Keyframe)</span>
                    <button
                      type="button"
                      onClick={() => updateSelected({ posX: 0, posY: 0, rotation: 0, opacity: 1 })}
                      className="text-[10px] text-cyan-400 hover:underline"
                    >
                      إعادة ضبط
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-[var(--studio-muted)]">
                      <span className="font-mono-tech">إزاحة X ({selectedClip.posX || 0}%)</span>
                      <input type="range" min={-35} max={35} value={selectedClip.posX || 0} onChange={(e) => updateSelected({ posX: Number(e.target.value) })} className="w-full accent-blue-500" />
                    </label>
                    <label className="space-y-1 text-[var(--studio-muted)]">
                      <span className="font-mono-tech">إزاحة Y ({selectedClip.posY || 0}%)</span>
                      <input type="range" min={-35} max={35} value={selectedClip.posY || 0} onChange={(e) => updateSelected({ posY: Number(e.target.value) })} className="w-full accent-blue-500" />
                    </label>
                    <label className="space-y-1 text-[var(--studio-muted)]">
                      <span className="font-mono-tech">دوران ({selectedClip.rotation || 0}°)</span>
                      <input type="range" min={-180} max={180} value={selectedClip.rotation || 0} onChange={(e) => updateSelected({ rotation: Number(e.target.value) })} className="w-full accent-cyan-500" />
                    </label>
                    <label className="space-y-1 text-[var(--studio-muted)]">
                      <span className="font-mono-tech">شفافية ({Math.round(selectedClip.opacity * 100)}%)</span>
                      <input type="range" min={0.1} max={1} step={0.05} value={selectedClip.opacity} onChange={(e) => updateSelected({ opacity: Number(e.target.value) })} className="w-full accent-emerald-500" />
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: COLOR, LUT, MASK & CHROMA */}
            {inspectorTab === 'color' && selectedClip && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>LUT الألوان</span>
                    <select
                      value={selectedClip.lut}
                      onChange={(e) => updateSelected({ lut: e.target.value as LutPreset })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="none">طبيعي</option>
                      <option value="industrial-blue">Industrial Blue</option>
                      <option value="cinematic-teal">Cinematic Teal</option>
                      <option value="emerald-brand">Emerald Brand</option>
                      <option value="warm-gold">Warm Gold</option>
                      <option value="high-contrast">High Contrast</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>القناع (Mask)</span>
                    <select
                      value={selectedClip.mask}
                      onChange={(e) => updateSelected({ mask: e.target.value as MaskPreset })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="none">بدون</option>
                      <option value="cinematic-bars">Cinematic Bars</option>
                      <option value="vignette">Vignette</option>
                      <option value="rounded">Rounded</option>
                      <option value="circle">Circle</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/50 p-3 text-[11px]">
                  <label className="flex items-center gap-2.5 text-[var(--studio-muted)]">
                    <span className="w-16">سطوع</span>
                    <input type="range" min={50} max={150} value={selectedClip.brightness} onChange={(e) => updateSelected({ brightness: Number(e.target.value) })} className="flex-1 accent-blue-500" />
                    <span className="w-10 text-left font-mono-tech">{selectedClip.brightness}%</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-[var(--studio-muted)]">
                    <span className="w-16">تباين</span>
                    <input type="range" min={50} max={160} value={selectedClip.contrast} onChange={(e) => updateSelected({ contrast: Number(e.target.value) })} className="flex-1 accent-blue-500" />
                    <span className="w-10 text-left font-mono-tech">{selectedClip.contrast}%</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-[var(--studio-muted)]">
                    <span className="w-16">تشبع</span>
                    <input type="range" min={0} max={200} value={selectedClip.saturation} onChange={(e) => updateSelected({ saturation: Number(e.target.value) })} className="flex-1 accent-blue-500" />
                    <span className="w-10 text-left font-mono-tech">{selectedClip.saturation}%</span>
                  </label>
                </div>

                {/* Custom Savable Cinematic LUT Presets */}
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 space-y-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">قوالب الألوان السينمائية (LUT) المخصصة</span>
                    <button
                      type="button"
                      onClick={() => {
                        commitChange({
                          ...activeProject,
                          clips: activeProject.clips.map((c) => ({
                            ...c,
                            lut: selectedClip.lut,
                            brightness: selectedClip.brightness,
                            contrast: selectedClip.contrast,
                            saturation: selectedClip.saturation,
                          })),
                        });
                        onNotify('تم تطبيق ألوان المشهد الحالي على كل مشاهد المشروع!', 'success');
                      }}
                      className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-600 hover:text-white"
                    >
                      تطبيق على الكل
                    </button>
                  </div>
                  {onSaveCustomLut && (
                    <div className="flex gap-1.5">
                      <input
                        value={newLutName}
                        onChange={(e) => setNewLutName(e.target.value)}
                        placeholder="اسم القالب (مثال: مضخات ليلية)"
                        className="flex-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const name = newLutName.trim();
                          if (!name) {
                            onNotify('اكتب اسماً للقالب اللوني أولاً.', 'error');
                            return;
                          }
                          onSaveCustomLut({
                            id: `lut-${Date.now()}`,
                            name,
                            lut: selectedClip.lut,
                            brightness: selectedClip.brightness,
                            contrast: selectedClip.contrast,
                            saturation: selectedClip.saturation,
                            createdAt: new Date().toISOString(),
                          });
                          setNewLutName('');
                          onNotify(`تم حفظ قالب الألوان «${name}».`, 'success');
                        }}
                        className="shrink-0 rounded-lg bg-cyan-600 px-3 py-1.5 font-bold text-white hover:bg-cyan-500"
                      >
                        حفظ
                      </button>
                    </div>
                  )}
                  {customLuts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customLuts.map((preset) => (
                        <div
                          key={preset.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              updateSelected({
                                lut: preset.lut,
                                brightness: preset.brightness,
                                contrast: preset.contrast,
                                saturation: preset.saturation,
                              });
                              onNotify(`تم تطبيق «${preset.name}».`, 'info');
                            }}
                            className="font-bold text-[var(--studio-text)] hover:text-cyan-300"
                          >
                            {preset.name}
                          </button>
                          {onDeleteCustomLut && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomLut(preset.id)}
                              className="text-rose-400 hover:text-rose-300"
                              title="حذف القالب"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-3 space-y-2">
                  <label className="flex items-center justify-between text-[var(--studio-text)]">
                    <span className="font-semibold">Chroma Key (إزالة الكرومة)</span>
                    <input type="checkbox" checked={selectedClip.chromaKeyEnabled} onChange={(e) => updateSelected({ chromaKeyEnabled: e.target.checked })} className="accent-emerald-500 h-4 w-4" />
                  </label>
                  {selectedClip.chromaKeyEnabled && (
                    <div className="flex items-center gap-2">
                      <input type="color" value={selectedClip.chromaKeyColor} onChange={(e) => updateSelected({ chromaKeyColor: e.target.value })} className="h-7 w-10 rounded border-0 bg-transparent" />
                      <input type="range" min={5} max={95} value={selectedClip.chromaKeyTolerance} onChange={(e) => updateSelected({ chromaKeyTolerance: Number(e.target.value) })} className="flex-1 accent-emerald-500" />
                      <span className="font-mono-tech text-[11px]">{selectedClip.chromaKeyTolerance}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2">
                    <input type="checkbox" checked={Boolean(activeProject.filmGrain)} onChange={(e) => commitChange({ ...activeProject, filmGrain: e.target.checked })} className="accent-amber-400" />
                    <span>تحبيب سينمائي</span>
                  </label>
                  <label className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2">
                    <input type="checkbox" checked={Boolean(activeProject.beforeAfterMode)} onChange={(e) => commitChange({ ...activeProject, beforeAfterMode: e.target.checked })} className="accent-amber-500" />
                    <span>قالب قبل / بعد</span>
                  </label>
                </div>
                {activeProject.beforeAfterMode && (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <input
                      value={activeProject.beforeLabel || ''}
                      onChange={(e) => commitChange({ ...activeProject, beforeLabel: e.target.value })}
                      placeholder="قبل الفحص"
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    />
                    <input
                      value={activeProject.afterLabel || ''}
                      onChange={(e) => commitChange({ ...activeProject, afterLabel: e.target.value })}
                      placeholder="بعد التشغيل"
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={Boolean(activeProject.impactShake)}
                      onChange={(e) => commitChange({ ...activeProject, impactShake: e.target.checked })}
                      className="accent-cyan-400"
                    />
                    <span>اهتزاز نبضة (Beat Shake)</span>
                  </label>
                  <label className="flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={Boolean(activeProject.countdownEnabled)}
                      onChange={(e) => commitChange({ ...activeProject, countdownEnabled: e.target.checked })}
                      className="accent-rose-500"
                    />
                    <span>عداد عرض تنازلي</span>
                  </label>
                </div>
                {activeProject.countdownEnabled && (
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <input
                      value={activeProject.countdownText || ''}
                      onChange={(e) => commitChange({ ...activeProject, countdownText: e.target.value })}
                      placeholder="ينتهي العرض خلال"
                      className="col-span-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    />
                    <input
                      type="number"
                      min={3}
                      max={120}
                      value={activeProject.countdownSeconds ?? 10}
                      onChange={(e) => commitChange({ ...activeProject, countdownSeconds: Number(e.target.value) || 10 })}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 font-mono-tech text-[var(--studio-text)]"
                      title="مدة العداد بالثواني"
                    />
                  </div>
                )}

                <label className="block space-y-1 text-[11px] text-[var(--studio-muted)]">
                  <span>جسيمات سينمائية</span>
                  <select
                    value={activeProject.particlesMode || 'none'}
                    onChange={(e) => commitChange({ ...activeProject, particlesMode: e.target.value as StudioProject['particlesMode'] })}
                    className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                  >
                    <option value="none">بدون</option>
                    <option value="sparks">شرارات صناعية</option>
                    <option value="bokeh">إضاءة Bokeh ناعمة</option>
                    <option value="laser-rain">مطر ليزري</option>
                  </select>
                </label>
              </>
            )}

            {/* TAB 3: BRAND, CAPTIONS & VIRAL FX */}
            {inspectorTab === 'brand' && (
              <>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>نمط الترجمة</span>
                    <select
                      value={activeProject.subtitleStyle || 'classic'}
                      onChange={(e) => commitChange({ ...activeProject, subtitleStyle: e.target.value as SubtitleStyle })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="classic">كلاسيك داكن</option>
                      <option value="reels-glow">Reels متوهج</option>
                      <option value="emerald-box">شريط زمردي</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[var(--studio-muted)]">
                    <span>شارة العرض</span>
                    <select
                      value={activeProject.promoBadge || 'none'}
                      onChange={(e) => commitChange({ ...activeProject, promoBadge: e.target.value as PromoBadgeId })}
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 text-[var(--studio-text)]"
                    >
                      {PROMO_BADGES.map((b) => (
                        <option key={b.id} value={b.id}>{b.labelAr}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-bold text-[var(--studio-muted)]">شعار الوكالة المعروض:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {OFFICIAL_BRAND_LOGOS.map((lg) => {
                      const active = (activeProject.brandLogoUrl || settings.logoUrl) === lg.url;
                      return (
                        <button
                          key={lg.id}
                          type="button"
                          onClick={() => commitChange({ ...activeProject, showLogo: true, brandLogoUrl: lg.url })}
                          className={`flex h-9 items-center rounded-lg border bg-white px-2 transition ${
                            active ? 'border-emerald-500 ring-2 ring-emerald-400/50' : 'border-slate-300 opacity-80 hover:opacity-100'
                          }`}
                          title={lg.name}
                        >
                          <img src={lg.url} alt={lg.name} className="h-6 max-w-[54px] object-contain" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={activeProject.showLogo} onChange={(e) => commitChange({ ...activeProject, showLogo: e.target.checked })} className="accent-blue-500" />
                    <span>إظهار الشعار</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={activeProject.showPhoneBar} onChange={(e) => commitChange({ ...activeProject, showPhoneBar: e.target.checked })} className="accent-blue-500" />
                    <span>شريط الهاتف</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={Boolean(activeProject.showBrandsStrip)} onChange={(e) => commitChange({ ...activeProject, showBrandsStrip: e.target.checked })} className="accent-emerald-500" />
                    <span>شريط الوكالات</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={Boolean(activeProject.logoIntroEnabled)} onChange={(e) => commitChange({ ...activeProject, logoIntroEnabled: e.target.checked })} className="accent-cyan-400" />
                    <span>إنترو ليزر</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={Boolean(activeProject.laserFrame)} onChange={(e) => commitChange({ ...activeProject, laserFrame: e.target.checked })} className="accent-cyan-400" />
                    <span>إطار ليزر</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={Boolean(activeProject.showProgressBar)} onChange={(e) => commitChange({ ...activeProject, showProgressBar: e.target.checked })} className="accent-cyan-400" />
                    <span>شريط تقدم</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={Boolean(activeProject.ctaFlashEnd)} onChange={(e) => commitChange({ ...activeProject, ctaFlashEnd: e.target.checked })} className="accent-emerald-400" />
                    <span>نبض زر واتساب</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5">
                    <input type="checkbox" checked={activeProject.showBranchesEndCard} onChange={(e) => commitChange({ ...activeProject, showBranchesEndCard: e.target.checked })} className="accent-emerald-500" />
                    <span>بطاقة الفروع</span>
                  </label>
                </div>

                <div className="space-y-2 rounded-xl border border-cyan-500/25 bg-cyan-950/10 p-3 text-[11px]">
                  <input
                    value={activeProject.hookFlashText || ''}
                    onChange={(e) => commitChange({ ...activeProject, hookFlashText: e.target.value })}
                    placeholder="عنوان خطّاف بأول ثانيتين (مثال: الأقوى في بغداد!)"
                    className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={Boolean(activeProject.autoCaptionsHormozi)} onChange={(e) => commitChange({ ...activeProject, autoCaptionsHormozi: e.target.checked })} className="accent-yellow-400" />
                      <span>كابشن كلمة بكلمة</span>
                    </label>
                    <input type="color" value={activeProject.captionColor || '#facc15'} onChange={(e) => commitChange({ ...activeProject, captionColor: e.target.value })} className="h-6 w-8 rounded border-0 bg-transparent" />
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-2">
                    <div className="flex items-center justify-between text-[10px] text-[var(--studio-muted)]">
                      <span>حجم وموضع الترجمة (اسحب النص أو حرّك)</span>
                      <button
                        type="button"
                        onClick={() => commitChange({ ...activeProject, subtitlePosX: 0, subtitlePosY: 0, subtitleScale: 1 })}
                        className="text-cyan-400 hover:underline"
                      >
                        توسيط
                      </button>
                    </div>
                    <label className="flex items-center gap-2 text-[10px]">
                      <span className="w-10">الحجم</span>
                      <input type="range" min={0.7} max={1.6} step={0.05} value={activeProject.subtitleScale || 1} onChange={(e) => commitChange({ ...activeProject, subtitleScale: Number(e.target.value) })} className="flex-1 accent-cyan-400" />
                      <span className="w-9 font-mono-tech text-end">{Math.round((activeProject.subtitleScale || 1) * 100)}%</span>
                    </label>
                    <label className="flex items-center gap-2 text-[10px]">
                      <span className="w-10">أفقي</span>
                      <input type="range" min={-35} max={35} step={1} value={activeProject.subtitlePosX || 0} onChange={(e) => commitChange({ ...activeProject, subtitlePosX: Number(e.target.value) })} className="flex-1 accent-blue-400" />
                      <span className="w-9 font-mono-tech text-end">{activeProject.subtitlePosX || 0}%</span>
                    </label>
                    <label className="flex items-center gap-2 text-[10px]">
                      <span className="w-10">عمودي</span>
                      <input type="range" min={-65} max={10} step={1} value={activeProject.subtitlePosY || 0} onChange={(e) => commitChange({ ...activeProject, subtitlePosY: Number(e.target.value) })} className="flex-1 accent-emerald-400" />
                      <span className="w-9 font-mono-tech text-end">{activeProject.subtitlePosY || 0}%</span>
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={Boolean(activeProject.tickerEnabled)} onChange={(e) => commitChange({ ...activeProject, tickerEnabled: e.target.checked })} className="accent-emerald-400" />
                      <span>شريط عروض متحرك</span>
                    </label>
                    <select
                      value={activeProject.tickerPosition || 'bottom'}
                      onChange={(e) => commitChange({ ...activeProject, tickerPosition: e.target.value as 'top' | 'bottom' })}
                      className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-0.5 text-[10px]"
                    >
                      <option value="bottom">أسفل</option>
                      <option value="top">أعلى</option>
                    </select>
                  </div>
                  {activeProject.tickerEnabled && (
                    <input
                      value={activeProject.tickerText || ''}
                      onChange={(e) => commitChange({ ...activeProject, tickerText: e.target.value })}
                      placeholder="نص الشريط المتحرك..."
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[var(--studio-text)]"
                    />
                  )}
                </div>

                {/* Watermark Placement + Picture-in-Picture (PiP) */}
                <div className="space-y-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/50 p-3 text-[11px]">
                  <div className="font-bold text-[var(--studio-text)]">إعدادات الشعار المائي + صورة داخل صورة (PiP)</div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={activeProject.logoCorner || 'top-right'}
                      onChange={(e) => commitChange({ ...activeProject, logoCorner: e.target.value as StudioProject['logoCorner'] })}
                      className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1 text-[10px]"
                    >
                      <option value="top-right">أعلى يمين</option>
                      <option value="top-left">أعلى يسار</option>
                      <option value="bottom-right">أسفل يمين</option>
                      <option value="bottom-left">أسفل يسار</option>
                    </select>
                    <label className="space-y-0.5 text-[10px] text-[var(--studio-muted)]">
                      <span>شفافية {Math.round((activeProject.logoOpacity ?? 1) * 100)}%</span>
                      <input type="range" min={0.2} max={1} step={0.05} value={activeProject.logoOpacity ?? 1} onChange={(e) => commitChange({ ...activeProject, logoOpacity: Number(e.target.value) })} className="w-full accent-blue-500" />
                    </label>
                    <label className="space-y-0.5 text-[10px] text-[var(--studio-muted)]">
                      <span>حجم {Math.round((activeProject.logoScale ?? 1) * 100)}%</span>
                      <input type="range" min={0.5} max={1.5} step={0.05} value={activeProject.logoScale ?? 1} onChange={(e) => commitChange({ ...activeProject, logoScale: Number(e.target.value) })} className="w-full accent-cyan-500" />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--studio-border)]">
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={Boolean(activeProject.pipEnabled)} onChange={(e) => commitChange({ ...activeProject, pipEnabled: e.target.checked })} className="accent-cyan-400" />
                      <span>تفعيل صورة داخل صورة (PiP)</span>
                    </label>
                    <input ref={pipInputRef} type="file" accept="image/*" className="hidden" onChange={handleUploadPip} />
                    <button
                      type="button"
                      onClick={() => pipInputRef.current?.click()}
                      className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold text-cyan-400"
                    >
                      رفع صورة PiP
                    </button>
                  </div>
                  {activeProject.pipEnabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={activeProject.pipCorner || 'bottom-left'}
                        onChange={(e) => commitChange({ ...activeProject, pipCorner: e.target.value as StudioProject['pipCorner'] })}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1 text-[10px]"
                      >
                        <option value="bottom-left">أسفل يسار</option>
                        <option value="bottom-right">أسفل يمين</option>
                        <option value="top-left">أعلى يسار</option>
                        <option value="top-right">أعلى يمين</option>
                      </select>
                      <label className="space-y-0.5 text-[10px] text-[var(--studio-muted)]">
                        <span>حجم PiP {Math.round((activeProject.pipScale ?? 0.24) * 100)}%</span>
                        <input type="range" min={0.14} max={0.42} step={0.02} value={activeProject.pipScale ?? 0.24} onChange={(e) => commitChange({ ...activeProject, pipScale: Number(e.target.value) })} className="w-full accent-cyan-400" />
                      </label>
                    </div>
                  )}
                </div>

                {/* Custom Saved Editor Templates */}
                <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-950/10 p-3 text-[11px]">
                  <div className="font-bold text-emerald-400">قوالب المونتاج الخاصة بيك ({customTemplates.length})</div>
                  <div className="flex gap-1.5">
                    <input
                      value={newTplName}
                      onChange={(e) => setNewTplName(e.target.value)}
                      placeholder="اسم القالب (مثال: ريلز حريق رسمي)"
                      className="flex-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-[var(--studio-text)]"
                    />
                    <button
                      type="button"
                      onClick={saveCustomTemplate}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-500 whitespace-nowrap"
                    >
                      حفظ قالب
                    </button>
                  </div>
                  {customTemplates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customTemplates.map((t) => (
                        <div key={t.id} className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1">
                          <button
                            type="button"
                            onClick={() => {
                              commitChange({ ...activeProject, ...t.preset });
                              onNotify(`تم تطبيق القالب «${t.name}»!`, 'success');
                            }}
                            className="font-semibold text-[var(--studio-text)] hover:text-cyan-400"
                          >
                            {t.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = customTemplates.filter((x) => x.id !== t.id);
                              setCustomTemplates(next);
                              localStorage.setItem('jannah_editor_templates_v1', JSON.stringify(next));
                            }}
                            className="text-rose-400 hover:text-rose-300"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 4: PRO FX, AUTO-SUBTITLES & MOTION PACKS */}
            {inspectorTab === 'fx' && (
              <div className="space-y-3">
                {/* 1-Click Cinematic Motion Packs */}
                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[var(--studio-text)]">حزم الإخراج السينمائي بضغطة وحدة</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const updated = clips.map((c, i) => ({
                          ...c,
                          cameraMove: (i % 2 === 0 ? 'zoom-in' : 'pan-right') as TimelineClip['cameraMove'],
                          transition: (i % 2 === 0 ? 'whip-pan' : 'zoom-cross') as TimelineClip['transition'],
                          lut: 'high-contrast' as TimelineClip['lut'],
                          textAnim: 'pop' as TimelineClip['textAnim'],
                        }));
                        commitChange({
                          ...activeProject,
                          clips: updated,
                          subtitleStyle: 'reels-glow',
                          autoCaptionsHormozi: true,
                          impactShake: true,
                          particlesMode: 'sparks',
                          showProgressBar: true,
                          ctaFlashEnd: true,
                          laserFrame: true,
                        });
                        onNotify('تم تطبيق حزمة «ريلز فيروسي سريع» على كل المشاهد!', 'success');
                      }}
                      className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2 text-start hover:bg-cyan-500/20 transition"
                    >
                      <div className="font-bold text-[11px] text-cyan-600 dark:text-cyan-300">ريلز فيروسي سريع</div>
                      <div className="text-[9.5px] text-[var(--studio-muted)]">نبض + شرار + سابتايتل</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = clips.map((c) => ({
                          ...c,
                          cameraMove: 'zoom-in' as TimelineClip['cameraMove'],
                          transition: 'fade' as TimelineClip['transition'],
                          lut: 'industrial-blue' as TimelineClip['lut'],
                          mask: 'cinematic-bars' as TimelineClip['mask'],
                          textAnim: 'fade-up' as TimelineClip['textAnim'],
                        }));
                        commitChange({
                          ...activeProject,
                          clips: updated,
                          subtitleStyle: 'classic',
                          impactShake: false,
                          particlesMode: 'none',
                          lowerThirdEnabled: true,
                          filmGrain: true,
                          laserFrame: false,
                        });
                        onNotify('تم تطبيق حزمة «وثائقي هندسي فاخر» على كل المشاهد!', 'success');
                      }}
                      className="rounded-lg border border-blue-500/40 bg-blue-500/10 p-2 text-start hover:bg-blue-500/20 transition"
                    >
                      <div className="font-bold text-[11px] text-blue-600 dark:text-blue-300">وثائقي هندسي فاخر</div>
                      <div className="text-[9.5px] text-[var(--studio-muted)]">أشرطة سينما + أزرق صناعي</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = clips.map((c) => ({
                          ...c,
                          cameraMove: 'zoom-out' as TimelineClip['cameraMove'],
                          transition: 'flash-white' as TimelineClip['transition'],
                          lut: 'emerald-brand' as TimelineClip['lut'],
                          textAnim: 'slide-in' as TimelineClip['textAnim'],
                        }));
                        commitChange({
                          ...activeProject,
                          clips: updated,
                          subtitleStyle: 'emerald-box',
                          promoBadge: 'free-delivery',
                          showLogo: true,
                          showPhoneBar: true,
                          showBranchesEndCard: true,
                          logoIntroEnabled: true,
                          showProgressBar: true,
                        });
                        onNotify('تم تطبيق حزمة «عرض بيعي مباشر — جنة الحارث»!', 'success');
                      }}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2 text-start hover:bg-emerald-500/20 transition"
                    >
                      <div className="font-bold text-[11px] text-emerald-600 dark:text-emerald-300">عرض بيعي مباشر</div>
                      <div className="text-[9.5px] text-[var(--studio-muted)]">هوية جنة الحارث كاملة</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = clips.map((c) => ({
                          ...c,
                          cameraMove: 'static' as TimelineClip['cameraMove'],
                          transition: 'none' as TimelineClip['transition'],
                          lut: 'none' as TimelineClip['lut'],
                          mask: 'none' as TimelineClip['mask'],
                          brightness: 100,
                          contrast: 100,
                          saturation: 100,
                        }));
                        commitChange({
                          ...activeProject,
                          clips: updated,
                          impactShake: false,
                          particlesMode: 'none',
                          filmGrain: false,
                          laserFrame: false,
                          ctaFlashEnd: false,
                        });
                        onNotify('تم تصفية المؤثرات وإرجاع الفيديو للوضع الطبيعي.', 'info');
                      }}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] p-2 text-start hover:border-rose-400 transition"
                    >
                      <div className="font-bold text-[11px] text-[var(--studio-text)]">تصفية للطبيعي</div>
                      <div className="text-[9.5px] text-[var(--studio-muted)]">إلغاء الفلاتر والاهتزاز</div>
                    </button>
                  </div>
                </div>

                {/* Auto-Subtitles Iraqi Cue Splitter */}
                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--studio-text)]">تقطيع الترجمة التلقائي (Reels Captions)</span>
                    <button
                      type="button"
                      onClick={() => {
                        const merged = clips.map((c) => c.narration || c.subtitle || '').filter(Boolean).join(' ');
                        if (merged) {
                          setAutoSubScript(merged);
                          onNotify('تم سحب نصوص المشاهد الحالية تلقائياً.', 'info');
                        } else {
                          onNotify('لا توجد نصوص داخل المشاهد حالياً — الصق سكربت يدوياً.', 'info');
                        }
                      }}
                      className="text-[10px] font-bold text-[var(--laser-1)] dark:text-[var(--laser-2)] hover:underline"
                    >
                      اسحب من المشاهد
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={autoSubScript}
                    onChange={(e) => setAutoSubScript(e.target.value)}
                    placeholder="الصق السكربت العراقي هنا... وسيوزعها الاستوديو تلقائياً كجمل قصيرة حماسية على المشاهد!"
                    className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2 text-[11px] text-[var(--studio-text)]"
                  />
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--studio-muted)]">
                      <span>كلمات/شريحة:</span>
                      <select
                        value={autoSubWords}
                        onChange={(e) => setAutoSubWords(Number(e.target.value))}
                        className="rounded border border-[var(--studio-border)] bg-[var(--studio-bg)] px-1.5 py-1 text-[var(--studio-text)] font-mono-tech"
                      >
                        {[3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={autoSubLoading || !autoSubScript.trim()}
                      onClick={async () => {
                        setAutoSubLoading(true);
                        try {
                          const res = await fetch('/api/ai/auto-subtitles', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              script: autoSubScript,
                              totalDurationSec: totalDuration || 16,
                              wordsPerCue: autoSubWords,
                            }),
                          });
                          const data = (await res.json()) as { cues?: { text: string; durationSec: number }[]; error?: string };
                          if (!res.ok || !Array.isArray(data.cues) || data.cues.length === 0) {
                            throw new Error(data.error || 'تعذر تقطيع الترجمة.');
                          }
                          const cues = data.cues;
                          const nextClips = clips.map((c, idx) => ({
                            ...c,
                            subtitle: cues[idx % cues.length].text,
                            textAnim: 'pop' as TimelineClip['textAnim'],
                          }));
                          commitChange({
                            ...activeProject,
                            clips: nextClips,
                            autoCaptionsHormozi: true,
                            subtitleStyle: 'reels-glow',
                          });
                          onNotify(`تم توزيع ${cues.length} شريحة ترجمة حماسية على المشاهد!`, 'success');
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'تعذر التوزيع.', 'error');
                        } finally {
                          setAutoSubLoading(false);
                        }
                      }}
                      className="ms-auto inline-flex items-center gap-1 rounded-lg bg-[var(--laser-1)] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                    >
                      {autoSubLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      <span>توزيع تلقائي</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--studio-border)]/70">
                    <input
                      ref={transcribeInputRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            void handleTranscribeAudioData(reader.result, file.type || 'audio/wav');
                          }
                        };
                        reader.readAsDataURL(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={transcribing}
                      onClick={() => transcribeInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[10.5px] font-bold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                    >
                      {transcribing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mic className="h-3 w-3" />}
                      <span>رفع صوت ← ترجمة</span>
                    </button>
                    {activeProject.voiceoverDataUrl && (
                      <button
                        type="button"
                        disabled={transcribing}
                        onClick={() => {
                          if (!activeProject.voiceoverDataUrl) return;
                          const mime = activeProject.voiceoverDataUrl.match(/^data:([^;]+);/)?.[1] || 'audio/wav';
                          void handleTranscribeAudioData(activeProject.voiceoverDataUrl, mime);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>تفريغ صوت المشروع</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={exportSrt}
                      className="ms-auto inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-[10.5px] font-bold text-[var(--studio-text)] hover:border-amber-500/50"
                    >
                      <FileText className="h-3 w-3 text-amber-400" />
                      <span>تصدير .SRT</span>
                    </button>
                  </div>
                </div>

                {/* Quick Aspect Ratio + Instant Snapshot */}
                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-3 space-y-2.5">
                  <div className="text-[11px] font-bold text-[var(--studio-text)]">المقاس السريع ولقطة الغلاف</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['9:16', '16:9', '1:1', '4:5'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => {
                          commitChange({ ...activeProject, aspectRatio: ratio });
                          onNotify(`تم تحويل أبعاد المشروع إلى ${ratio}.`, 'info');
                        }}
                        className={`rounded-lg py-1.5 text-[11px] font-mono-tech font-bold border transition ${
                          activeProject.aspectRatio === ratio
                            ? 'border-[var(--laser-2)] bg-[var(--laser-1)] text-white'
                            : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const canvas = canvasRef.current;
                      if (!canvas) return;
                      const url = canvas.toDataURL('image/png');
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `jannah-frame-${Date.now()}.png`;
                      a.click();
                      onNotify('تم حفظ صورة الغلاف PNG من اللحظة الحالية!', 'success');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>تنزيل لقطة الغلاف الحالية (PNG)</span>
                  </button>
                </div>

                {/* VS Reel Comparison Generator */}
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 space-y-2 text-[10.5px]">
                  <div className="font-bold text-cyan-600 dark:text-cyan-300">مقارنة مضختين داخل الفيديو (VS Reel)</div>
                  {productLibrary.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const p = productLibrary.find((x) => x.id === e.target.value);
                          if (!p) return;
                          setVsNameA(p.nameAr.slice(0, 26));
                          setVsSpecA((p.specs || p.brand).slice(0, 38));
                        }}
                        className="rounded-lg border border-cyan-500/30 bg-[var(--studio-bg)] px-1.5 py-1 text-[10px] text-[var(--studio-text)]"
                      >
                        <option value="">اسحب منتج 1...</option>
                        {productLibrary.map((p) => (
                          <option key={p.id} value={p.id}>{p.nameAr}</option>
                        ))}
                      </select>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const p = productLibrary.find((x) => x.id === e.target.value);
                          if (!p) return;
                          setVsNameB(p.nameAr.slice(0, 26));
                          setVsSpecB((p.specs || p.brand).slice(0, 38));
                        }}
                        className="rounded-lg border border-emerald-500/30 bg-[var(--studio-bg)] px-1.5 py-1 text-[10px] text-[var(--studio-text)]"
                      >
                        <option value="">اسحب منتج 2...</option>
                        {productLibrary.map((p) => (
                          <option key={p.id} value={p.id}>{p.nameAr}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <input value={vsNameA} onChange={(e) => setVsNameA(e.target.value)} placeholder="المنتج الأول" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                    <input value={vsNameB} onChange={(e) => setVsNameB(e.target.value)} placeholder="المنتج الثاني" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                    <input value={vsSpecA} onChange={(e) => setVsSpecA(e.target.value)} placeholder="مواصفات الأول" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                    <input value={vsSpecB} onChange={(e) => setVsSpecB(e.target.value)} placeholder="مواصفات الثاني" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                  </div>
                  <button
                    type="button"
                    onClick={appendVsComparisonClip}
                    className="w-full rounded-lg bg-cyan-600 py-1.5 text-[11px] font-bold text-white hover:bg-cyan-500"
                  >
                    إضافة لقطة المقارنة للتايملاين
                  </button>
                </div>

                {/* Instant Promo / Discount Offer Card */}
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-2 text-[10.5px]">
                  <div className="font-bold text-rose-500 dark:text-rose-300">صانع بطاقة العرض والخصم الفوري</div>
                  {productLibrary.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const p = productLibrary.find((x) => x.id === e.target.value);
                        if (!p) return;
                        setPromoTitle(`عرض ${p.nameAr.slice(0, 24)}`);
                        setPromoBadge(`${p.brand} · توصيل مجاني لبغداد`);
                      }}
                      className="w-full rounded-lg border border-rose-500/30 bg-[var(--studio-bg)] px-2 py-1 text-[10px] text-[var(--studio-text)]"
                    >
                      <option value="">اسحب منتج من المكتبة تلقائياً...</option>
                      {productLibrary.map((p) => (
                        <option key={p.id} value={p.id}>{p.nameAr} ({p.brand})</option>
                      ))}
                    </select>
                  )}
                  <input value={promoTitle} onChange={(e) => setPromoTitle(e.target.value)} placeholder="عنوان العرض" className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input value={promoOldPrice} onChange={(e) => setPromoOldPrice(e.target.value)} placeholder="السعر قبل" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 font-mono-tech text-[var(--studio-text)]" />
                    <input value={promoNewPrice} onChange={(e) => setPromoNewPrice(e.target.value)} placeholder="السعر بعد" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 font-mono-tech text-[var(--studio-text)]" />
                  </div>
                  <input value={promoBadge} onChange={(e) => setPromoBadge(e.target.value)} placeholder="شريط التنبيه" className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[var(--studio-text)]" />
                  <button
                    type="button"
                    onClick={appendPromoOfferClip}
                    className="w-full rounded-lg bg-rose-600 py-1.5 text-[11px] font-bold text-white hover:bg-rose-500"
                  >
                    إضافة بطاقة العرض للتايملاين
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: AUDIO & EXPORT */}
            {inspectorTab === 'audio' && (
              <div className="space-y-3">
                {/* Direct Iraqi Baghdadi Voiceover Studio */}
                <div className="space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-600 dark:text-cyan-300">
                      <Mic className="h-3.5 w-3.5" />
                      <span>معلق صوتي عراقي (بغدادي مباشر)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const merged = clips
                          .map((c) => (c.narration || c.subtitle || '').trim())
                          .filter(Boolean)
                          .join(' — ');
                        if (merged) {
                          setTtsText(merged);
                          onNotify('تم سحب نص المشاهد للمعلق العراقي.', 'info');
                        } else {
                          onNotify('اكتب النص العراقي مباشرة أو أضف ترجمات للمشاهد.', 'info');
                        }
                      }}
                      className="text-[10px] font-bold text-[var(--laser-1)] dark:text-[var(--laser-2)] hover:underline"
                    >
                      اسحب من المشاهد
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="مثال: هلا بالغالين! مضخات جنة الحارث الأصلية متوفرة عدنا مع توصيل مجاني داخل بغداد..."
                    className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2 text-[11px] text-[var(--studio-text)]"
                  />
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <select
                      value={ttsVoice}
                      onChange={(e) => setTtsVoice(e.target.value as typeof ttsVoice)}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="Charon">صوت رجالي رصين (Charon)</option>
                      <option value="Fenrir">صوت إعلاني حماسي (Fenrir)</option>
                      <option value="Puck">صوت شبابي حيوي (Puck)</option>
                      <option value="Kore">صوت نسائي دافئ (Kore)</option>
                      <option value="Zephyr">صوت هادئ أنيق (Zephyr)</option>
                    </select>
                    <select
                      value={ttsMood}
                      onChange={(e) => setTtsMood(e.target.value as typeof ttsMood)}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1.5 text-[var(--studio-text)]"
                    >
                      <option value="commercial">إعلاني بيعي</option>
                      <option value="friendly">بغدادي ودّي</option>
                      <option value="luxury">سينمائي فخم</option>
                      <option value="documentary">وثائقي واضح</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={ttsLoading || !ttsText.trim()}
                      onClick={() => void handleIraqiTts()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      {ttsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className="h-3.5 w-3.5" />}
                      <span>توليد وإرفاق الصوت</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePreviewSpeechLocal}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2 text-[10.5px] font-bold text-[var(--studio-text)] hover:border-cyan-400"
                      title="معاينة سريعة بصوت المتصفح المحلي"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                      <span>معاينة</span>
                    </button>
                  </div>
                  <div className="space-y-1 pt-1.5 border-t border-cyan-500/20">
                    <div className="text-[10px] font-bold text-[var(--studio-muted)]">هوكات عراقية جاهزة (انقر للإدراج الفوري):</div>
                    <div className="flex flex-wrap gap-1">
                      {IRAQI_VIDEO_HOOKS.map((hk) => (
                        <button
                          key={hk.label}
                          type="button"
                          onClick={() => {
                            setTtsText(hk.text);
                            if (selectedClip) {
                              commitChange({
                                ...activeProject,
                                clips: clips.map((c) =>
                                  c.id === selectedClip.id ? { ...c, subtitle: hk.text, narration: hk.text } : c
                                ),
                              });
                            }
                            onNotify(`تم إدراج هوك «${hk.label}» بالصوت والمشهد!`, 'success');
                          }}
                          className="rounded-full border border-cyan-500/35 bg-[var(--studio-bg)] px-2 py-0.5 text-[9.5px] font-semibold text-cyan-700 dark:text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/15"
                        >
                          {hk.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/60 p-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--studio-text)]">
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>مكساج الصوت الاحترافي (Fade-in/out تلقائي)</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--studio-muted)]">
                    <span className="w-16">التعليق</span>
                    <input type="range" min={0} max={1} step={0.05} value={activeProject.voiceVolume} onChange={(e) => commitChange({ ...activeProject, voiceVolume: Number(e.target.value) })} className="flex-1 accent-emerald-500" />
                    <span className="w-9 text-left font-mono-tech tabular-nums">{Math.round(activeProject.voiceVolume * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--studio-muted)]">
                    <span className="w-16">الموسيقى</span>
                    <input type="range" min={0} max={1} step={0.05} value={activeProject.musicVolume} onChange={(e) => commitChange({ ...activeProject, musicVolume: Number(e.target.value) })} className="flex-1 accent-blue-500" />
                    <span className="w-9 text-left font-mono-tech tabular-nums">{Math.round(activeProject.musicVolume * 100)}%</span>
                  </div>
                  <label className="flex items-center justify-between pt-1 text-[11px]">
                    <span>Auto-Ducking (خفض الموسيقى أثناء الكلام)</span>
                    <input type="checkbox" checked={Boolean(activeProject.autoDucking)} onChange={(e) => commitChange({ ...activeProject, autoDucking: e.target.checked })} className="accent-emerald-400 h-4 w-4" />
                  </label>
                  <label className="flex items-center justify-between pt-1 text-[11px]">
                    <span>عزل ضوضاء الورشة (Highpass/Lowpass + وضوح صوت)</span>
                    <input type="checkbox" checked={Boolean(activeProject.voiceNoiseFilter)} onChange={(e) => commitChange({ ...activeProject, voiceNoiseFilter: e.target.checked })} className="accent-cyan-400 h-4 w-4" />
                  </label>
                  <button
                    type="button"
                    disabled={cuttingSilence || !activeProject.voiceoverDataUrl}
                    onClick={async () => {
                      if (!activeProject.voiceoverDataUrl) {
                        onNotify('ارفق تعليقاً صوتياً أولاً لتقطيع الصمت.', 'info');
                        return;
                      }
                      setCuttingSilence(true);
                      try {
                        const res = await autoCutSilenceWav(activeProject.voiceoverDataUrl, -34, 0.42);
                        const saved = Math.max(0, res.originalSec - res.trimmedSec);
                        if (res.cutsCount === 0 || saved < 0.25) {
                          onNotify('الصوت مشدود ونظيف — لا توجد فراغات صمت طويلة للحذف.', 'info');
                        } else {
                          commitChange({ ...activeProject, voiceoverDataUrl: res.wavDataUrl });
                          onNotify(
                            `تم تقطيع الصمت تلقائياً (${res.cutsCount} موضع · اختصرنا ${saved.toFixed(1)} ثانية)!`,
                            'success'
                          );
                        }
                      } catch {
                        onNotify('تعذر تحليل ملف الصوت لتقطيع الصمت.', 'error');
                      } finally {
                        setCuttingSilence(false);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-45"
                  >
                    {cuttingSilence ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Scissors className="h-3.5 w-3.5" />}
                    <span>تقطيع الصمت تلقائياً (Auto-Cut Silence)</span>
                  </button>
                </div>

                {/* Built-in Royalty-Free Music & SFX Library */}
                <div className="space-y-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-[11px]">
                  <div className="flex items-center gap-2 font-bold text-emerald-300">
                    <Music className="h-3.5 w-3.5" />
                    <span>مكتبة موسيقى بدون حقوق + مؤثرات صوتية مدمجة</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {ROYALTY_FREE_MUSIC_PRESETS.map((track: MusicPresetMeta) => {
                      const active = activeProject.musicTrackName === track.label;
                      const busy = generatingMusicId === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          disabled={generatingMusicId !== null}
                          onClick={async () => {
                            setGeneratingMusicId(track.id);
                            try {
                              const wav = await generateRoyaltyFreeTrackWav(track.id, Math.max(16, Math.min(45, Math.ceil(totalDuration + 2))));
                              commitChange({
                                ...activeProject,
                                musicDataUrl: wav,
                                musicTrackName: track.label,
                                bpm: track.bpm,
                                autoDucking: true,
                              });
                              onNotify(`تم إرفاق «${track.label}» وتفعيل الخفض التلقائي وقت الكلام!`, 'success');
                            } catch {
                              onNotify('تعذر توليد المسار الصوتي.', 'error');
                            } finally {
                              setGeneratingMusicId(null);
                            }
                          }}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-start transition disabled:opacity-50 ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                              : 'border-[var(--studio-border)] bg-[var(--studio-bg)]/80 text-[var(--studio-text)] hover:border-emerald-500/50'
                          }`}
                        >
                          <span className="font-bold truncate">{track.label}</span>
                          <span className="shrink-0 text-[10px] text-[var(--studio-muted)] font-mono-tech">
                            {busy ? '...' : `${track.bpm} BPM`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-1 space-y-1">
                    <div className="text-[10px] text-[var(--studio-muted)]">تجربة مؤثرات انتقالية (SFX):</div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'whoosh', label: 'Whoosh' },
                          { id: 'pop', label: 'Pop' },
                          { id: 'laser', label: 'Laser' },
                          { id: 'bass-drop', label: 'Drop' },
                        ] as { id: StudioSfxId; label: string }[]
                      ).map((sfx) => (
                        <button
                          key={sfx.id}
                          type="button"
                          onClick={() => playStudioSfx(sfx.id)}
                          className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] py-1 text-[10px] font-bold text-[var(--studio-text)] hover:border-cyan-400 hover:text-cyan-300"
                        >
                          {sfx.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="block space-y-1 text-[11px] text-[var(--studio-muted)]">
                  <span>جودة ومعدل البت للتصدير</span>
                  <select
                    value={activeProject.exportQuality || 'hd'}
                    onChange={(e) => commitChange({ ...activeProject, exportQuality: e.target.value as StudioProject['exportQuality'] })}
                    className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2 text-[var(--studio-text)]"
                  >
                    <option value="draft">سريع لأجهزة 8GB RAM (2.5 Mbps)</option>
                    <option value="hd">HD قياسي متوازن (5 Mbps)</option>
                    <option value="ultra">Ultra سينمائي عالي الدقة (8 Mbps)</option>
                  </select>
                </label>

                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-3 space-y-1.5 text-[11px]">
                  <div className="font-bold text-[var(--studio-text)]">ملخص المشروع</div>
                  <div className="flex justify-between text-[var(--studio-muted)]">
                    <span>عدد المشاهد:</span>
                    <span className="font-mono-tech">{clips.length}</span>
                  </div>
                  <div className="flex justify-between text-[var(--studio-muted)]">
                    <span>المدة الإجمالية:</span>
                    <span className="font-mono-tech">{formatTimecode(totalDuration)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--studio-muted)]">
                    <span>المقاس:</span>
                    <span className="font-mono-tech">{activeProject.aspectRatio}</span>
                  </div>
                  <div className="flex justify-between text-[var(--studio-muted)]">
                    <span>حالة FFmpeg MP4:</span>
                    <span className={ffmpegAvailable ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                      {ffmpegAvailable ? 'جاهز للتحويل المباشر' : 'يعمل بوضع WebM / أمر FFmpeg'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--studio-border)]/70">
                    <button
                      type="button"
                      disabled={exporting || mp4Converting}
                      onClick={() => void exportVideoInternal(Boolean(ffmpegAvailable))}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-2 text-[10.5px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {exporting || mp4Converting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                      <span>{ffmpegAvailable ? 'تصدير MP4' : 'تصدير WebM'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportSrt}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-2 text-[10.5px] font-bold text-[var(--studio-text)] hover:border-amber-400"
                    >
                      <FileText className="h-3 w-3 text-amber-400" />
                      <span>تصدير .SRT</span>
                    </button>
                  </div>
                </div>

                {/* Smart Pre-Export QC Audit */}
                <div className={`rounded-xl border p-3 space-y-2 text-[10.5px] ${
                  preExportIssues.length === 0
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-amber-500/35 bg-amber-500/10'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold ${preExportIssues.length === 0 ? 'text-emerald-500' : 'text-amber-500 dark:text-amber-300'}`}>
                      {preExportIssues.length === 0 ? 'الفحص الذكي: الفيديو جاهز ١٠٠٪ للتصدير!' : `تنبيهات قبل التصدير (${preExportIssues.length})`}
                    </span>
                    {preExportIssues.length > 0 && (
                      <button
                        type="button"
                        onClick={autoFixPreExport}
                        className="rounded-md bg-amber-500 px-2 py-0.5 text-[9.5px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        أصلحها تلقائياً
                      </button>
                    )}
                  </div>
                  {preExportIssues.length > 0 && (
                    <ul className="space-y-1 text-[var(--studio-text)]/90 list-disc ps-4">
                      {preExportIssues.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Brand Media Shelf */}
      <div className="studio-panel rounded-2xl p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-[var(--studio-text)]">قوالب مشاهد جنة الحارث الجاهزة (انقر لإضافة مشهد فوري)</span>
          <span className="font-mono-tech text-[10px] text-emerald-400">Official Brand Pack</span>
        </div>
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {BRAND_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                const clip: TimelineClip = {
                  id: `tpl-${Date.now()}`,
                  track: 'video',
                  title: tpl.label,
                  startSec: totalDuration,
                  durationSec: 4,
                  speed: 1,
                  sourceUrl: tpl.url,
                  mediaType: 'image',
                  cameraMove: 'zoom-in',
                  transition: 'fade',
                  opacity: 1,
                  scaleStart: 1,
                  scaleEnd: 1.08,
                  brightness: 103,
                  contrast: 106,
                  saturation: 106,
                  chromaKeyEnabled: false,
                  chromaKeyColor: '#00ff00',
                  chromaKeyTolerance: 35,
                  lut: 'none',
                  mask: 'none',
                  textAnim: 'fade-up',
                  subtitle: tpl.subtitle,
                  volume: 1,
                };
                commitChange({ ...activeProject, clips: [...clips, clip] });
                setSelectedClipId(clip.id);
                onNotify(`تمت إضافة "${tpl.label}" للتايملاين.`, 'success');
              }}
              className="group flex shrink-0 items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-1.5 pr-2.5 transition hover:border-blue-500/60"
            >
              <img src={tpl.url} alt={tpl.label} className="h-9 w-12 rounded-lg object-cover bg-white" />
              <span className="text-[11px] font-semibold text-[var(--studio-text)] whitespace-nowrap">{tpl.label}</span>
              <Plus className="h-3.5 w-3.5 text-blue-400" />
            </button>
          ))}
        </div>
      </div>

      {/* Multi-Track Timeline */}
      <div className="studio-panel timeline-grid space-y-2.5 rounded-2xl p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--studio-text)]">التايملاين متعدد المسارات (Multi-Track Timeline)</span>
          <div className="flex items-center gap-3 text-[11px] text-[var(--studio-muted)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={activeProject.snapEnabled ?? true}
                onChange={(e) => commitChange({ ...activeProject, snapEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>التصاق مغناطيسي (Snap)</span>
            </label>
            <div className="flex items-center gap-2">
              <span>تكبير</span>
              <input type="range" min={1} max={2.5} step={0.1} value={timelineZoom} onChange={(e) => setTimelineZoom(Number(e.target.value))} className="w-24 accent-blue-500" />
            </div>
          </div>
        </div>

        <div className="relative space-y-2" style={{ minWidth: `${Math.round(680 * timelineZoom)}px` }}>
          {/* Full-Height Playhead Line spanning all tracks */}
          <div
            style={{ right: `calc(88px + (100% - 88px) * ${Math.max(0, Math.min(1, currentTime / Math.max(0.1, totalDuration)))})` }}
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-cyan-400/90 shadow-[0_0_8px_#22d3ee]"
          />
          {/* Interactive Click-to-Scrub Time Ruler */}
          <div className="flex items-center gap-2">
            <div className="w-20 shrink-0 text-center font-mono-tech text-[10px] font-bold text-cyan-400">
              {formatTimecode(currentTime)}
            </div>
            <div
              role="slider"
              aria-label="مسطرة التوقيت"
              aria-valuemin={0}
              aria-valuemax={totalDuration}
              aria-valuenow={Number(currentTime.toFixed(1))}
              tabIndex={0}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (rect.right - e.clientX) / Math.max(1, rect.width)));
                setCurrentTime(ratio * totalDuration);
              }}
              className="relative flex-1 h-7 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)]/90 cursor-ew-resize overflow-hidden select-none"
            >
              {Array.from({ length: Math.min(12, Math.max(4, Math.ceil(totalDuration / 2))) + 1 }).map((_, idx, arr) => {
                const pct = (idx / (arr.length - 1)) * 100;
                const secVal = (idx / (arr.length - 1)) * totalDuration;
                return (
                  <div
                    key={idx}
                    style={{ right: `${pct}%` }}
                    className="absolute top-0 bottom-0 flex flex-col items-center justify-between py-0.5 pointer-events-none"
                  >
                    <span className="h-1.5 w-px bg-[var(--studio-muted)]/60" />
                    <span className="font-mono-tech text-[9px] text-[var(--studio-muted)] -translate-x-1/2">
                      {secVal.toFixed(0)}s
                    </span>
                  </div>
                );
              })}
              <div
                style={{ right: `${Math.max(0, Math.min(100, (currentTime / Math.max(0.1, totalDuration)) * 100))}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none"
              />
            </div>
          </div>

          {/* Video Track */}
          <div className="flex items-center gap-2">
            <div className="w-20 shrink-0 rounded-lg bg-blue-600/20 border border-blue-500/30 px-2 py-2.5 text-center text-[11px] font-bold text-blue-400">
              Video 1
            </div>
            <div className="flex flex-1 gap-1.5">
              {clips.map((c, cIdx) => {
                const effDur = c.durationSec / Math.max(0.5, c.speed);
                const pct = (effDur / totalDuration) * 100;
                const isSel = c.id === selectedClip?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    draggable
                    onDragStart={() => setDragClipIdx(cIdx)}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={() => handleDropClip(cIdx)}
                    onClick={() => {
                      setSelectedClipId(c.id);
                      const startAt = clips
                        .slice(0, cIdx)
                        .reduce((a, item) => a + item.durationSec / Math.max(0.5, item.speed), 0);
                      setCurrentTime(startAt);
                    }}
                    title="اسحب لإعادة ترتيب المشهد"
                    style={{ width: `${Math.max(11, pct)}%` }}
                    className={`relative flex h-14 cursor-grab active:cursor-grabbing items-center gap-2 overflow-hidden rounded-xl border px-2 text-right transition ${
                      isSel
                        ? 'border-blue-400 bg-blue-600/30 ring-1 ring-blue-400/60'
                        : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] hover:border-blue-500/45'
                    } ${dragClipIdx === cIdx ? 'opacity-50 scale-95' : ''}`}
                  >
                    {c.mediaType === 'video' ? (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-950 text-blue-300">
                        <Film className="h-5 w-5" />
                      </div>
                    ) : (
                      <img src={c.sourceUrl} alt={c.title} className="h-10 w-10 shrink-0 rounded-lg object-cover bg-white" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-white">{c.title}</div>
                      <div className="font-mono-tech text-[10px] text-blue-300">
                        {effDur.toFixed(1)}s · {c.speed}x {c.mediaType === 'video' ? '· MP4' : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overlay Track */}
          <div className="flex items-center gap-2">
            <div className="w-20 shrink-0 rounded-lg bg-amber-600/15 border border-amber-500/30 px-2 py-1.5 text-center text-[11px] font-bold text-amber-400">
              Text FX
            </div>
            <div className="flex flex-1 gap-1.5">
              {clips.map((c) => (
                <div
                  key={`ov-${c.id}`}
                  style={{ width: `${Math.max(11, (c.durationSec / Math.max(0.5, c.speed) / totalDuration) * 100)}%` }}
                  className="truncate rounded-lg border border-amber-500/25 bg-amber-950/30 px-2 py-1.5 text-[10px] text-amber-200"
                >
                  {c.subtitle || '—'}
                </div>
              ))}
            </div>
          </div>

          {/* Voiceover Track with Real Audio Waveform */}
          <div className="flex items-center gap-2">
            <div className="w-20 shrink-0 rounded-lg bg-emerald-600/15 border border-emerald-500/30 px-2 py-1.5 text-center text-[11px] font-bold text-emerald-400">
              Voice
            </div>
            <div className="relative flex-1 h-10 overflow-hidden rounded-lg border border-emerald-500/25 bg-emerald-950/30 px-2 flex items-center">
              {voicePeaks.length > 0 ? (
                <div className="flex h-7 w-full items-center justify-between gap-0.5 opacity-80">
                  {voicePeaks.map((pk, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${Math.max(14, Math.round(pk * 100))}%` }}
                      className="flex-1 rounded-full bg-emerald-400/80"
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-emerald-300/80">
                  {activeProject.voiceoverDataUrl
                    ? `تعليق صوتي WAV مرفق — مستوى ${Math.round(activeProject.voiceVolume * 100)}%`
                    : 'لا يوجد تعليق صوتي — أضفه من مختبر الصوت العراقي'}
                </span>
              )}
            </div>
          </div>

          {/* Music Track with Real Audio Waveform */}
          <div className="flex items-center gap-2">
            <div className="w-20 shrink-0 rounded-lg bg-indigo-600/15 border border-indigo-500/30 px-2 py-1.5 text-center text-[11px] font-bold text-indigo-300">
              Music
            </div>
            <div className="relative flex-1 h-10 overflow-hidden rounded-lg border border-indigo-500/25 bg-indigo-950/30 px-2 flex items-center">
              {musicPeaks.length > 0 ? (
                <div className="flex h-7 w-full items-center justify-between gap-0.5 opacity-80">
                  {musicPeaks.map((pk, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${Math.max(14, Math.round(pk * 100))}%` }}
                      className="flex-1 rounded-full bg-indigo-400/80"
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-indigo-200/80">
                  {activeProject.musicTrackName
                    ? `${activeProject.musicTrackName} — مستوى ${Math.round(activeProject.musicVolume * 100)}%`
                    : 'يمكنك إرفاق موسيقى خلفية MP3/WAV من الشريط العلوي ليتم دمجها في التصدير'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* A/B Thumbnail Studio Modal */}
      {thumbModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setThumbModalOpen(false)}
        >
          <div
            className="studio-panel laser-line w-full max-w-4xl rounded-2xl p-5 space-y-4 animate-view"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
              <h3 className="text-sm font-black text-laser">استوديو مقارنة الأغلفة (A/B Thumbnail Studio)</h3>
              <button
                type="button"
                onClick={() => setThumbModalOpen(false)}
                className="rounded-lg border border-[var(--studio-border)] px-3 py-1 text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {thumbPreviews.map((tp) => (
                <div key={tp.label} className="space-y-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-2.5">
                  <img src={tp.dataUrl} alt={tp.label} className="w-full rounded-lg border border-white/10" />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{tp.label}</span>
                    <a
                      href={tp.dataUrl}
                      download={`${activeProject.title.replace(/\s+/g, '_')}_${tp.label}.png`}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                    >
                      تنزيل PNG
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
