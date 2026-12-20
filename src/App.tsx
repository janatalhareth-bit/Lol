import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Box,
  CalendarDays,
  Camera,
  Clapperboard,
  CloudSun,
  Compass,
  Cpu,
  Factory,
  FileCheck2,
  Film,
  Flame,
  FolderArchive,
  HelpCircle,
  Image as ImageIcon,
  ImageDown,
  Keyboard,
  Layers,
  Maximize2,
  Menu,
  MessageCircle,
  Mic,
  Minimize2,
  MonitorPlay,
  Moon,
  PackagePlus,
  Palette,
  Plug,
  QrCode,
  Radar,
  Scale,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Stamp,
  Star,
  StickyNote,
  Store,
  Sun,
  Swords,
  Users,
  Wand2,
  Waves,
  Workflow,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CloudSyncButton } from './components/CloudSyncButton';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { VoiceCommandButton } from './components/VoiceCommandButton';
import { MasterCommandView } from './components/views/MasterCommandView';
import { StudioAnalyticsView } from './components/views/StudioAnalyticsView';

const OperationsHubView = lazy(() =>
  import('./components/views/OperationsHubView').then((m) => ({ default: m.OperationsHubView }))
);
const SupplyHubView = lazy(() =>
  import('./components/views/SupplyHubView').then((m) => ({ default: m.SupplyHubView }))
);
const CreativeSuiteProView = lazy(() =>
  import('./components/views/CreativeSuiteProView').then((m) => ({ default: m.CreativeSuiteProView }))
);

const AdLabView = lazy(() => import('./components/views/AdLabView').then((m) => ({ default: m.AdLabView })));
const AiAssistantsView = lazy(() =>
  import('./components/views/AiAssistantsView').then((m) => ({ default: m.AiAssistantsView }))
);
const ArenaView = lazy(() => import('./components/views/ArenaView').then((m) => ({ default: m.ArenaView })));
const AutoMontageView = lazy(() =>
  import('./components/views/AutoMontageView').then((m) => ({ default: m.AutoMontageView }))
);
const BatchWatermarkView = lazy(() =>
  import('./components/views/BatchWatermarkView').then((m) => ({ default: m.BatchWatermarkView }))
);
const CarouselCollageView = lazy(() =>
  import('./components/views/CarouselCollageView').then((m) => ({ default: m.CarouselCollageView }))
);
const CatalogPdfView = lazy(() =>
  import('./components/views/CatalogPdfView').then((m) => ({ default: m.CatalogPdfView }))
);
const CinematicDirectorView = lazy(() =>
  import('./components/views/CinematicDirectorView').then((m) => ({ default: m.CinematicDirectorView }))
);
const ComparisonStudioView = lazy(() =>
  import('./components/views/ComparisonStudioView').then((m) => ({ default: m.ComparisonStudioView }))
);
const ContentFactoryView = lazy(() =>
  import('./components/views/ContentFactoryView').then((m) => ({ default: m.ContentFactoryView }))
);
const CustomersDeliveryView = lazy(() =>
  import('./components/views/CustomersDeliveryView').then((m) => ({ default: m.CustomersDeliveryView }))
);
const DailyAutopilotView = lazy(() =>
  import('./components/views/DailyAutopilotView').then((m) => ({ default: m.DailyAutopilotView }))
);
const FastTemplatesView = lazy(() =>
  import('./components/views/FastTemplatesView').then((m) => ({ default: m.FastTemplatesView }))
);
const HollywoodEditorView = lazy(() =>
  import('./components/views/HollywoodEditorView').then((m) => ({ default: m.HollywoodEditorView }))
);
const HooksStudioView = lazy(() =>
  import('./components/views/HooksStudioView').then((m) => ({ default: m.HooksStudioView }))
);
const ImageStudioUltraView = lazy(() =>
  import('./components/views/ImageStudioUltraView').then((m) => ({ default: m.ImageStudioUltraView }))
);
const MediaAudioProView = lazy(() =>
  import('./components/views/MediaAudioProView').then((m) => ({ default: m.MediaAudioProView }))
);
const MediaToolsView = lazy(() =>
  import('./components/views/MediaToolsView').then((m) => ({ default: m.MediaToolsView }))
);
const MonthlyPlanView = lazy(() =>
  import('./components/views/MonthlyPlanView').then((m) => ({ default: m.MonthlyPlanView }))
);
const MultiArenaView = lazy(() =>
  import('./components/views/MultiArenaView').then((m) => ({ default: m.MultiArenaView }))
);
const NotesHubView = lazy(() => import('./components/views/NotesHubView').then((m) => ({ default: m.NotesHubView })));
const OneClickProductionView = lazy(() =>
  import('./components/views/OneClickProductionView').then((m) => ({ default: m.OneClickProductionView }))
);
const PluginCenterView = lazy(() =>
  import('./components/views/PluginCenterView').then((m) => ({ default: m.PluginCenterView }))
);
const PresentationModeView = lazy(() =>
  import('./components/views/PresentationModeView').then((m) => ({ default: m.PresentationModeView }))
);
const PrintKitView = lazy(() => import('./components/views/PrintKitView').then((m) => ({ default: m.PrintKitView })));
const ProductLibraryView = lazy(() =>
  import('./components/views/ProductLibraryView').then((m) => ({ default: m.ProductLibraryView }))
);
const ProductVisualizerView = lazy(() =>
  import('./components/views/ProductVisualizerView').then((m) => ({ default: m.ProductVisualizerView }))
);
const PumpSelectorView = lazy(() =>
  import('./components/views/PumpSelectorView').then((m) => ({ default: m.PumpSelectorView }))
);
const QualityControlView = lazy(() =>
  import('./components/views/QualityControlView').then((m) => ({ default: m.QualityControlView }))
);
const QuotationProMaxView = lazy(() =>
  import('./components/views/QuotationProMaxView').then((m) => ({ default: m.QuotationProMaxView }))
);
const SalesReplyView = lazy(() =>
  import('./components/views/SalesReplyView').then((m) => ({ default: m.SalesReplyView }))
);
const SocialAutopilotView = lazy(() =>
  import('./components/views/SocialAutopilotView').then((m) => ({ default: m.SocialAutopilotView }))
);
const SocialDesignerView = lazy(() =>
  import('./components/views/SocialDesignerView').then((m) => ({ default: m.SocialDesignerView }))
);
const StudioGuideView = lazy(() =>
  import('./components/views/StudioGuideView').then((m) => ({ default: m.StudioGuideView }))
);
const StudioSettingsView = lazy(() =>
  import('./components/views/StudioSettingsView').then((m) => ({ default: m.StudioSettingsView }))
);
const TrashAndVaultView = lazy(() =>
  import('./components/views/TrashAndVaultView').then((m) => ({ default: m.TrashAndVaultView }))
);
const ViralRadarView = lazy(() =>
  import('./components/views/ViralRadarView').then((m) => ({ default: m.ViralRadarView }))
);
const VoiceSoundLabView = lazy(() =>
  import('./components/views/VoiceSoundLabView').then((m) => ({ default: m.VoiceSoundLabView }))
);
const WarrantyCertView = lazy(() =>
  import('./components/views/WarrantyCertView').then((m) => ({ default: m.WarrantyCertView }))
);
const WorkflowsView = lazy(() =>
  import('./components/views/WorkflowsView').then((m) => ({ default: m.WorkflowsView }))
);
import { createInitialStudioDatabase, DEVELOPER_CREDIT, STUDIO_ASSETS } from './data/studioDefaults';
import { exportStudioBackup, loadStudioDb, saveStudioDb } from './lib/studioDb';
import type {
  ActivityLogItem,
  CustomerRecord,
  ProductMediaItem,
  QuotationProDoc,
  SocialScheduledPost,
  StudioDatabase,
  StudioNote,
  StudioProject,
  StudioSection,
  TimelineClip,
  TrashItem,
} from './types/studio';

type WorkspaceTabId = 'hub' | 'video' | 'design' | 'sales' | 'system';

interface NavGroup {
  id: WorkspaceTabId;
  shortLabel: string;
  label: string;
  icon: typeof Sparkles;
  items: { id: StudioSection; label: string; icon: typeof Sparkles }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'hub',
    shortLabel: 'القيادة',
    label: 'القيادة والذكاء',
    icon: Sparkles,
    items: [
      { id: 'command', label: 'غرفة القيادة الذكية', icon: Sparkles },
      { id: 'dashboard', label: 'لوحة الإحصائيات', icon: BarChart3 },
      { id: 'daily-autopilot', label: 'مهمة اليوم والتلقائي', icon: CloudSun },
      { id: 'assistants', label: 'المساعدون الأذكياء (×8)', icon: Bot },
      { id: 'arena', label: 'حلبة مقارنة النماذج (×3)', icon: Swords },
      { id: 'multi-arena', label: 'مصفوفة 5 محركات مجانية', icon: Cpu },
      { id: 'notes', label: 'ملاحظات ومهام الاستوديو', icon: StickyNote },
    ],
  },
  {
    id: 'video',
    shortLabel: 'الفيديو',
    label: 'الفيديو والمونتاج والصوت',
    icon: Film,
    items: [
      { id: 'editor', label: 'محرر هوليوود', icon: Film },
      { id: 'one-click', label: 'إنتاج حملة بضغطة', icon: Wand2 },
      { id: 'director', label: 'المخرج السينمائي', icon: Clapperboard },
      { id: 'montage', label: 'المونتاج التلقائي', icon: Sparkles },
      { id: 'fast-templates', label: 'قوالب الفيديو (×8)', icon: Zap },
      { id: 'hooks', label: 'خطّافات الريلز العراقية', icon: Flame },
      { id: 'video-radar', label: 'رادار الفيديو والهوكات', icon: Radar },
      { id: 'voice-lab', label: 'مختبر الصوت العراقي', icon: Mic },
      { id: 'audio-pro', label: 'المايك والمؤثرات WAV', icon: Waves },
    ],
  },
  {
    id: 'design',
    shortLabel: 'التصميم',
    label: 'التصميم والمحتوى',
    icon: Palette,
    items: [
      { id: 'social-designer', label: 'مصمم البوست والغلاف', icon: Palette },
      { id: 'creative-suite', label: 'الأغلفة والصور وOCR والتفاوض', icon: Camera },
      { id: 'carousel', label: 'كاروسيل وكولاج + QR', icon: Layers },
      { id: 'image-studio', label: 'استوديو الصور ULTRA', icon: ImageIcon },
      { id: 'ad-lab', label: 'مختبر الإعلانات (×9)', icon: Clapperboard },
      { id: 'visualizer', label: 'مصور المنتجات 360°', icon: Box },
      { id: 'comparison', label: 'مقارنة المنتجين (VS)', icon: Scale },
      { id: 'watermark', label: 'ختم العلامة المائية', icon: Stamp },
      { id: 'media-tools', label: 'ضغط وتحويل الصور', icon: ImageDown },
      { id: 'content-factory', label: 'مصنع المحتوى (×5)', icon: Factory },
      { id: 'monthly-plan', label: 'خطة المحتوى (30 يوم)', icon: CalendarDays },
      { id: 'presentation', label: 'عرض المحل السينمائي', icon: MonitorPlay },
    ],
  },
  {
    id: 'sales',
    shortLabel: 'المبيعات',
    label: 'المبيعات وعروض الأسعار',
    icon: FileCheck2,
    items: [
      { id: 'quotations', label: 'عروض الأسعار Pro', icon: FileCheck2 },
      { id: 'operations', label: 'التوصيل والورشة والباقات', icon: Wrench },
      { id: 'supply', label: 'الموردين والباركود والاستيراد', icon: ShoppingCart },
      { id: 'customers', label: 'دفتر الزبائن والتسليم', icon: Users },
      { id: 'product-library', label: 'مكتبة المنتجات (AI)', icon: PackagePlus },
      { id: 'pump-selector', label: 'مساعد اختيار المضخة', icon: Compass },
      { id: 'warranty', label: 'شهادة الفحص والضمان', icon: Award },
      { id: 'catalog', label: 'كتالوج الشركة (PDF)', icon: BookOpen },
      { id: 'print-kit', label: 'مطبوعات وQR الفروع', icon: QrCode },
      { id: 'sales-replies', label: 'ردود المبيعات العراقية', icon: MessageCircle },
      { id: 'social', label: 'النشر والتقويم (+TG)', icon: Share2 },
    ],
  },
  {
    id: 'system',
    shortLabel: 'النظام',
    label: 'المزودات والتنزيل والنظام',
    icon: Plug,
    items: [
      { id: 'plugins', label: 'المزودات والإضافات', icon: Plug },
      { id: 'qc', label: 'الفحص العام الشامل', icon: ShieldCheck },
      { id: 'workflows', label: 'أتمتة سير العمل', icon: Workflow },
      { id: 'vault', label: 'التنزيل ZIP والمحذوفات', icon: FolderArchive },
      { id: 'guide', label: 'دليل التشغيل والتنزيل', icon: HelpCircle },
      { id: 'settings', label: 'الإعدادات والمطور', icon: Settings },
    ],
  },
];

const KIOSK_ALLOWED = new Set<StudioSection>([
  'quotations',
  'customers',
  'pump-selector',
  'sales-replies',
  'catalog',
  'print-kit',
  'warranty',
  'product-library',
]);

function findGroupForSection(sec: StudioSection): WorkspaceTabId {
  return NAV_GROUPS.find((g) => g.items.some((i) => i.id === sec))?.id || 'hub';
}

const PALETTE_OPTIONS: { id: NonNullable<StudioDatabase['settings']['accentPalette']>; label: string; color: string }[] = [
  { id: 'laser-cyan', label: 'ليزر سماوي', color: '#0072ff' },
  { id: 'emerald-gold', label: 'زمردي ذهبي', color: '#059669' },
  { id: 'crimson-fire', label: 'لهب قرمزي', color: '#e11d48' },
  { id: 'violet-ultra', label: 'ألترا بنفسجي', color: '#7c3aed' },
];

export default function App() {
  const [db, setDb] = useState<StudioDatabase>(() => createInitialStudioDatabase());
  const [hydrated, setHydrated] = useState(false);
  const [section, setSection] = useState<StudioSection>('command');
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('hub');
  const [pendingPayload, setPendingPayload] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [kioskMode, setKioskMode] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (!isEditable && e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    void loadStudioDb().then((loaded) => {
      setDb(loaded);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      void saveStudioDb(db);
    }, 400);
    return () => window.clearTimeout(t);
  }, [db, hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.classList.toggle('eco-mode', Boolean(db.settings.ecoMode));
    root.dataset.palette = db.settings.accentPalette || 'laser-cyan';
    root.dir = db.settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = db.settings.language;
  }, [db.settings.theme, db.settings.language, db.settings.accentPalette, db.settings.ecoMode]);

  const activeProject = db.projects.find((p) => p.id === db.activeProjectId) || db.projects[0];

  const [pinnedIds, setPinnedIds] = useState<StudioSection[]>(() => {
    try {
      const raw = localStorage.getItem('jannah_pinned_tabs_v1');
      const parsed = raw ? (JSON.parse(raw) as StudioSection[]) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 6);
    } catch {
      // ignore storage errors
    }
    return ['editor', 'director', 'quotations', 'voice-lab', 'plugins'];
  });

  const togglePinSection = (id: StudioSection) => {
    setPinnedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev.slice(-5), id];
      try {
        localStorage.setItem('jannah_pinned_tabs_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const logActivity = useCallback((action: string, targetSection: StudioSection) => {
    const entry: ActivityLogItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      action,
      section: targetSection,
      timestamp: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      activityLog: [entry, ...(prev.activityLog || [])].slice(0, 30),
    }));
  }, []);

  const handleNavigate = (next: StudioSection, payload?: string) => {
    setSection(next);
    setActiveTab(findGroupForSection(next));
    if (payload) setPendingPayload(payload);
    setMobileMenuOpen(false);
    const label = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === next)?.label || next;
    if (next !== section) {
      logActivity(`انتقال إلى: ${label}`, next);
    }
  };

  const handleUpdateProject = (updated: StudioProject) => {
    setDb((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const handleSaveNewProject = (project: StudioProject) => {
    setDb((prev) => ({
      ...prev,
      activeProjectId: project.id,
      projects: [project, ...prev.projects.filter((p) => p.id !== project.id)].slice(0, 15),
    }));
    logActivity(`حفظ مشروع فيديو جديد: ${project.title}`, 'editor');
  };

  const handleProductToEditor = (product: ProductMediaItem) => {
    const startSec = activeProject.clips.reduce((acc, c) => acc + c.durationSec / Math.max(0.5, c.speed), 0);
    const clip: TimelineClip = {
      id: `prod-clip-${Date.now()}`,
      track: 'video',
      title: product.nameAr,
      startSec,
      durationSec: 4.5,
      speed: 1,
      sourceUrl: product.imageUrl,
      mediaType: 'image',
      cameraMove: 'zoom-in',
      prompt: product.englishVideoPrompt,
      narration: product.suggestedAdHook,
      subtitle: product.suggestedSubtitle || product.nameAr,
      transition: 'fade',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.1,
      brightness: 103,
      contrast: 106,
      saturation: 106,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'industrial-blue',
      mask: 'none',
      textAnim: 'fade-up',
      volume: 1,
    };
    handleUpdateProject({
      ...activeProject,
      brandLogoUrl: product.brandLogoUrl || activeProject.brandLogoUrl,
      clips: [...activeProject.clips, clip],
      updatedAt: new Date().toISOString(),
    });
    notify(`تم إرسال "${product.nameAr}" إلى محرر هوليوود!`, 'success');
    setSection('editor');
  };

  const handleProductToQuotation = (product: ProductMediaItem) => {
    const today = new Date().toISOString().slice(0, 10);
    const exp = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const newDoc: QuotationProDoc = {
      id: `doc-${Date.now()}`,
      docType: 'quotation',
      status: 'draft',
      quoteNumber: `JH-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
      issueDate: today,
      expiryDate: exp,
      customerName: 'السيد العميل المحترم',
      customerCompany: '',
      customerPhone: db.settings.phone,
      customerAddress: 'بغداد، العراق',
      paymentMethod: 'نقداً عند التسليم',
      currency: 'USD',
      exchangeRate: db.settings.exchangeRate,
      template: 'corporate-blue',
      items: [
        {
          id: `qi-${Date.now()}`,
          nameAr: product.nameAr,
          nameEn: product.nameEn,
          brand: product.brand,
          specs: product.specs || 'أصلي مع ضمان الفحص والتشغيل',
          unit: 'قطعة',
          imageUrl: product.imageUrl,
          quantity: 1,
          unitPriceUsd: 0,
        },
      ],
      discountUsd: 0,
      transportUsd: 0,
      taxPercent: 0,
      termsAr: 'التوصيل مجاني داخل بغداد. الفحص والتشغيل مضمونان في ورشة شركة جنة الحارث.',
      termsEn: 'Free delivery inside Baghdad. Testing guaranteed at Jannah Al-Harith workshop.',
      signatoryName: 'إدارة المبيعات الفنية — شركة جنة الحارث',
      showStamp: true,
      showQr: true,
      showBannerHeader: true,
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, quotations: [newDoc, ...prev.quotations].slice(0, 60) }));
    notify(`تم إنشاء عرض سعر يحتوي "${product.nameAr}"!`, 'success');
    setSection('quotations');
  };

  const handleProductToAd = (product: ProductMediaItem) => {
    const prompt = `إعلان سينمائي احترافي باللهجة العراقية للمنتج: ${product.nameAr} (${product.brand}). ${product.specs}. جملة مقترحة: ${product.suggestedAdHook}`;
    handleNavigate('one-click', prompt);
  };

  const handleSendImageToEditor = (dataUrl: string, title: string, subtitle?: string) => {
    const startSec = activeProject.clips.reduce((acc, c) => acc + c.durationSec / Math.max(0.5, c.speed), 0);
    const clip: TimelineClip = {
      id: `slide-clip-${Date.now()}`,
      track: 'video',
      title,
      startSec,
      durationSec: 4.5,
      speed: 1,
      sourceUrl: dataUrl,
      mediaType: 'image',
      cameraMove: 'zoom-in',
      subtitle: subtitle || title,
      transition: 'fade',
      opacity: 1,
      scaleStart: 1,
      scaleEnd: 1.06,
      brightness: 100,
      contrast: 102,
      saturation: 100,
      chromaKeyEnabled: false,
      chromaKeyColor: '#00ff00',
      chromaKeyTolerance: 35,
      lut: 'none',
      mask: 'none',
      textAnim: 'none',
      volume: 1,
    };
    handleUpdateProject({
      ...activeProject,
      clips: [...activeProject.clips, clip],
      updatedAt: new Date().toISOString(),
    });
    notify(`تم إرسال "${title}" كشريحة إلى محرر هوليوود!`, 'success');
    setSection('editor');
  };

  const handleAddCustomer = (c: CustomerRecord) => {
    setDb((prev) => ({ ...prev, customers: [c, ...prev.customers] }));
  };

  const handleDeleteCustomer = (id: string) => {
    setDb((prev) => {
      const target = prev.customers.find((c) => c.id === id);
      if (!target) return prev;
      const trashEntry: TrashItem = {
        id: `trash-cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'customer' as const,
        label: target.name,
        deletedAt: new Date().toISOString(),
        payload: target,
      };
      return {
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
        trash: [trashEntry, ...prev.trash].slice(0, 100),
      };
    });
    notify('تم نقل الزبون إلى سلة المحذوفات (يمكن استرجاعه).', 'info');
  };

  const handleCreateQuoteForCustomer = (c: CustomerRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    const exp = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const newDoc: QuotationProDoc = {
      id: `doc-${Date.now()}`,
      docType: 'quotation',
      status: 'draft',
      quoteNumber: `JH-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
      issueDate: today,
      expiryDate: exp,
      customerName: c.name,
      customerCompany: c.company || '',
      customerPhone: c.phone,
      customerAddress: c.address,
      paymentMethod: 'نقداً عند التسليم',
      currency: 'USD',
      exchangeRate: db.settings.exchangeRate,
      template: 'corporate-blue',
      items: [
        {
          id: `qi-${Date.now()}`,
          nameAr: db.productLibrary[0]?.nameAr || 'مضخة صناعية أصلية',
          nameEn: db.productLibrary[0]?.nameEn || 'Industrial Pump',
          brand: db.productLibrary[0]?.brand || '',
          specs: db.productLibrary[0]?.specs || 'أصلي مع ضمان الفحص والتشغيل',
          unit: 'قطعة',
          imageUrl: db.productLibrary[0]?.imageUrl,
          quantity: 1,
          unitPriceUsd: 0,
        },
      ],
      discountUsd: 0,
      transportUsd: 0,
      taxPercent: 0,
      termsAr: 'التوصيل مجاني داخل بغداد. الفحص والتشغيل مضمونان في ورشة شركة جنة الحارث.',
      termsEn: 'Free delivery inside Baghdad. Testing guaranteed at Jannah Al-Harith workshop.',
      signatoryName: 'إدارة المبيعات الفنية — شركة جنة الحارث',
      showStamp: true,
      showQr: true,
      showBannerHeader: true,
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, quotations: [newDoc, ...prev.quotations].slice(0, 60) }));
    notify(`تم إنشاء عرض سعر باسم «${c.name}»!`, 'success');
    setSection('quotations');
  };

  const handleRestoreTrash = (item: TrashItem) => {
    setDb((prev) => {
      const nextTrash = prev.trash.filter((t) => t.id !== item.id);
      if (item.kind === 'note') {
        return { ...prev, trash: nextTrash, notes: [item.payload as StudioNote, ...prev.notes] };
      }
      if (item.kind === 'product') {
        return { ...prev, trash: nextTrash, productLibrary: [item.payload as ProductMediaItem, ...prev.productLibrary] };
      }
      if (item.kind === 'quotation') {
        return { ...prev, trash: nextTrash, quotations: [item.payload as QuotationProDoc, ...prev.quotations] };
      }
      if (item.kind === 'project') {
        return { ...prev, trash: nextTrash, projects: [item.payload as StudioProject, ...prev.projects] };
      }
      if (item.kind === 'customer') {
        return { ...prev, trash: nextTrash, customers: [item.payload as CustomerRecord, ...prev.customers] };
      }
      return { ...prev, trash: nextTrash };
    });
    notify(`تم استرجاع «${item.label}» بنجاح!`, 'success');
    logActivity(`استرجاع من السلة: ${item.label}`, 'vault');
  };

  const handleToggleFavorite = (id: StudioSection) => {
    setDb((prev) => {
      const favs = prev.settings.favoriteSections ?? ['one-click', 'editor', 'quotations', 'social', 'qc', 'vault'];
      const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id].slice(-8);
      return { ...prev, settings: { ...prev.settings, favoriteSections: next } };
    });
  };

  const handleAddSocialPost = (post: SocialScheduledPost) => {
    setDb((prev) => ({ ...prev, socialPosts: [post, ...prev.socialPosts] }));
  };

  const currentNavItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === section);
  const favSections = db.settings.favoriteSections ?? ['editor', 'quotations', 'one-click', 'plugins', 'vault'];
  const visibleNavGroups = kioskMode
    ? NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => KIOSK_ALLOWED.has(i.id)) })).filter((g) => g.items.length > 0)
    : NAV_GROUPS;
  const activeGroup =
    visibleNavGroups.find((g) => g.id === activeTab) ||
    visibleNavGroups.find((g) => g.items.some((i) => i.id === section)) ||
    visibleNavGroups[0];

  return (
    <div className="min-h-screen bg-[var(--studio-bg)] text-[var(--studio-text)] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Broadcast Studio Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 start-0 z-50 flex w-64 shrink-0 flex-col border-e border-[var(--studio-border)] bg-[var(--studio-surface)] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen ${
          zenMode ? 'lg:hidden' : 'lg:translate-x-0'
        } ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Identity */}
        <div className="border-b border-[var(--studio-border)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0 rounded-xl bg-white p-1 border border-blue-500/40 shadow-md">
                <img
                  src={STUDIO_ASSETS.logoOfficial}
                  alt="شعار جنة الحارث"
                  className="h-9 w-9 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-black tracking-tight text-[var(--studio-text)]">
                  JANNAH STUDIO
                </div>
                <div className="truncate font-mono-tech text-[10px] font-bold tracking-wider text-laser">
                  ULTRA EDITION
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-[var(--studio-muted)] lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Compact 5-Tab Switcher inside Sidebar */}
        <div className="border-b border-[var(--studio-border)] px-3 py-2.5">
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--studio-bg)]/70 p-1 border border-[var(--studio-border)]">
            {visibleNavGroups.map((g) => {
              const GIcon = g.icon;
              const isCurrent = activeGroup?.id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(g.id);
                    if (!g.items.some((it) => it.id === section) && g.items[0]) {
                      handleNavigate(g.items[0].id);
                    }
                  }}
                  title={g.label}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9.5px] font-bold transition ${
                    isCurrent
                      ? 'bg-[var(--laser-1)] text-white shadow-sm'
                      : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-elevated)]'
                  }`}
                >
                  <GIcon className="h-3.5 w-3.5" />
                  <span className="truncate">{g.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Tab Sub-Navigation (Clean, focused, zero scroll wall) */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          <div className="px-2.5 pb-1.5 text-[11px] font-bold text-[var(--studio-muted)]">
            {activeGroup?.label}
          </div>
          {activeGroup?.items.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const isFav = favSections.includes(item.id);
            return (
              <div key={item.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 pe-8 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--studio-elevated)] text-[var(--studio-text)] font-bold border border-[var(--studio-border-strong)]'
                      : 'text-[var(--studio-text)]/80 hover:bg-[var(--studio-elevated)]/70 border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--laser-1)] dark:text-[var(--laser-2)]' : 'text-[var(--studio-muted)]'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(item.id)}
                  title={isFav ? 'إزالة من المفضلة' : 'تثبيت في المفضلة'}
                  className={`absolute end-2 rounded p-1 transition ${
                    isFav ? 'text-amber-500 opacity-100' : 'text-[var(--studio-muted)] opacity-0 group-hover:opacity-70'
                  }`}
                >
                  <Star className={`h-3 w-3 ${isFav ? 'fill-amber-500' : ''}`} />
                </button>
              </div>
            );
          })}

          {!kioskMode && favSections.length > 0 && (
            <div className="pt-4 mt-4 border-t border-[var(--studio-border)] space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-bold text-[var(--studio-muted)]">
                اختصاراتك المثبتة
              </div>
              {favSections.map((fid) => {
                const item = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === fid);
                if (!item) return null;
                const Icon = item.icon;
                const active = section === fid;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => handleNavigate(fid)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-[11.5px] font-medium transition ${
                      active
                        ? 'text-[var(--laser-1)] dark:text-[var(--laser-2)] bg-[var(--studio-elevated)] font-semibold'
                        : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-elevated)]/50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        {/* Bottom Identity + Developer Credit */}
        <div className="border-t border-[var(--studio-border)] bg-[var(--studio-bg)]/50 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[var(--studio-text)]">{db.settings.companyNameAr}</span>
            <span className="font-mono-tech text-emerald-400">{db.settings.phone}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--studio-border)] pt-2 font-mono-tech text-[10px]" dir="ltr">
            <span className="text-[var(--studio-muted)]">DEV</span>
            <span className="font-bold text-blue-400">
              {DEVELOPER_CREDIT.name} <span className="text-emerald-400">{DEVELOPER_CREDIT.handle}</span>
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar — Clean 3-Zone Executive Contract */}
        <header className="no-print studio-glass sticky top-0 z-30 border-b border-[var(--studio-border)] px-4 py-2.5 lg:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-text)] lg:hidden"
                aria-label="فتح القائمة"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 min-w-0 text-sm whitespace-nowrap">
                <span className="hidden sm:inline text-[var(--studio-muted)] font-medium">{activeGroup?.shortLabel}</span>
                <span className="hidden sm:inline text-[var(--studio-muted)]/60">/</span>
                <h1 className="truncate font-bold text-[var(--studio-text)]">
                  {currentNavItem?.label || 'غرفة القيادة الذكية'}
                </h1>
              </div>
            </div>

            {/* 5 Primary Domain Tabs (Desktop) */}
            <nav className="hidden items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-1 xl:flex">
              {visibleNavGroups.map((g) => {
                const active = activeGroup?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(g.id);
                      if (!g.items.some((it) => it.id === section) && g.items[0]) {
                        handleNavigate(g.items[0].id);
                      }
                    }}
                    className={`studio-tab rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--laser-1)] text-white shadow-sm'
                        : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-elevated)]'
                    }`}
                  >
                    {g.shortLabel}
                  </button>
                );
              })}
            </nav>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--studio-muted)] hover:text-[var(--studio-text)] whitespace-nowrap"
                title="البحث السريع (Ctrl+K)"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden md:inline font-mono-tech text-[10px]">Ctrl+K</span>
              </button>

              <div
                className="hidden sm:flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2 py-1.5"
                title="تبديل ألوان النظام"
              >
                {PALETTE_OPTIONS.map((p) => {
                  const selected = (db.settings.accentPalette || 'laser-cyan') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setDb((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, accentPalette: p.id },
                        }))
                      }
                      title={p.label}
                      aria-label={p.label}
                      className={`h-3.5 w-3.5 rounded-full transition ${
                        selected ? 'ring-2 ring-offset-1 ring-slate-400 dark:ring-white/80 scale-110' : 'opacity-55 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: p.color }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setDb((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, theme: prev.settings.theme === 'dark' ? 'light' : 'dark' },
                  }))
                }
                className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-text)] hover:border-[var(--laser-2)] transition"
                title="تبديل الوضع الليلي / النهاري"
                aria-label="تبديل المظهر"
              >
                {db.settings.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
              </button>

              <button
                type="button"
                onClick={() => setZenMode((z) => !z)}
                className="hidden lg:inline-flex rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                title={zenMode ? 'إظهار القائمة الجانبية' : 'وضع التركيز الكامل'}
              >
                {zenMode ? <Minimize2 className="h-4 w-4 text-[var(--laser-2)]" /> : <Maximize2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !kioskMode;
                  setKioskMode(next);
                  if (next && !KIOSK_ALLOWED.has(section)) handleNavigate('quotations');
                  notify(next ? 'تم تفعيل وضع الموظف السريع (مبيعات وعروض فقط).' : 'تم العودة إلى وضع الاستوديو الكامل.', 'info');
                }}
                className={`rounded-lg border p-2 transition ${
                  kioskMode
                    ? 'border-amber-500 bg-amber-500/20 text-amber-500'
                    : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                }`}
                title="وضع الموظف السريع (Kiosk)"
              >
                <Store className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="hidden md:inline-flex items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] p-2 text-[var(--studio-muted)] hover:text-[var(--studio-text)] transition"
                title="اختصارات لوحة المفاتيح (?)"
              >
                <Keyboard className="h-4 w-4" />
              </button>

              <VoiceCommandButton onNavigate={handleNavigate} onNotify={notify} />

              <CloudSyncButton db={db} onUpdateDb={setDb} onNotify={notify} />

              <PWAInstallButton lang={db.settings.language} />
            </div>
          </div>

          {/* Contextual Sub-Tab Strip for Active Workspace */}
          {activeGroup && (
            <div className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
              {activeGroup.items.map((it) => {
                const active = section === it.id;
                const isPinned = pinnedIds.includes(it.id);
                return (
                  <div key={it.id} className="group relative flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleNavigate(it.id)}
                      className={`studio-tab rounded-lg ps-2.5 pe-6 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                        active
                          ? 'studio-tab-active bg-[var(--studio-elevated)] text-[var(--laser-1)] dark:text-[var(--laser-2)] border border-[var(--studio-border-strong)]'
                          : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] border border-transparent'
                      }`}
                    >
                      {it.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinSection(it.id);
                      }}
                      title={isPinned ? 'إزالة من المفضلة' : 'تثبيت بالمفضلة السريعة'}
                      className={`absolute end-1 top-1/2 -translate-y-1/2 p-0.5 rounded transition ${
                        isPinned
                          ? 'text-amber-400 opacity-100'
                          : 'text-[var(--studio-muted)] opacity-0 group-hover:opacity-80 hover:text-amber-400'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${isPinned ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                );
              })}

              <div className="ms-auto hidden md:flex items-center gap-2 shrink-0 ps-2">
                {db.projects.length > 0 && (
                  <select
                    value={db.activeProjectId}
                    onChange={(e) => setDb((prev) => ({ ...prev, activeProjectId: e.target.value }))}
                    className="max-w-[180px] truncate rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2 py-1 text-[11px] font-medium text-[var(--studio-text)]"
                    title="تبديل المشروع النشط"
                  >
                    {db.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => handleNavigate('vault')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition whitespace-nowrap"
                >
                  <FolderArchive className="h-3 w-3" />
                  <span>تنزيل ZIP</span>
                </button>
              </div>
            </div>
          )}

          {/* Pinned Favorites Quick-Access Strip */}
          {pinnedIds.length > 0 && (
            <div className="studio-pin-bar mt-1.5 flex items-center gap-1.5 overflow-x-auto pt-1.5 pb-0.5 text-[10.5px]">
              <span className="inline-flex items-center gap-1 text-amber-400 font-bold shrink-0 pe-1">
                <Star className="h-3 w-3 fill-amber-400" />
                <span className="hidden sm:inline">المفضلة:</span>
              </span>
              {pinnedIds.map((pid) => {
                const meta = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === pid);
                if (!meta) return null;
                const Icon = meta.icon;
                const active = section === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => handleNavigate(pid)}
                    className={`studio-press inline-flex items-center gap-1 shrink-0 rounded-full border px-2.5 py-0.5 font-semibold transition whitespace-nowrap ${
                      active
                        ? 'border-[var(--laser-2)] bg-[var(--laser-1)] text-white shadow-sm'
                        : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text)] hover:border-[var(--laser-2)]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-6 space-y-4">
          {/* Dismissible First-Run Quick Tour Card */}
          {hydrated && !db.settings.tourDismissed && (
            <div className="no-print studio-panel laser-line rounded-2xl p-4 space-y-3 animate-view">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black text-laser flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[var(--laser-2)]" />
                    جولة سريعة في استوديو جنة الحارث — ULTRA
                  </h2>
                  <p className="mt-1 text-xs text-[var(--studio-muted)]">
                    كل أدوات الإنتاج الفيروسي والمبيعات والأتمتة جاهزة بين يديك — ابدأ من أي زر أدناه أو بدّل ألوان الليزر من الشريط العلوي.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDb((prev) => ({ ...prev, settings: { ...prev.settings, tourDismissed: true } }))
                  }
                  className="shrink-0 rounded-lg border border-[var(--studio-border)] px-2.5 py-1 text-[11px] font-bold text-[var(--studio-muted)] hover:text-[var(--studio-text)] transition"
                >
                  فهمت، إخفاء
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('one-click')}
                  className="btn-laser rounded-xl px-3 py-2 text-xs text-center flex items-center justify-center gap-1.5"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  حملة بضغطة
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('editor')}
                  className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-bold hover:border-[var(--laser-2)] transition flex items-center justify-center gap-1.5"
                >
                  <Film className="h-3.5 w-3.5 text-[var(--laser-2)]" />
                  المحرر الفيروسي
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('quotations')}
                  className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-bold hover:border-[var(--laser-3)] transition flex items-center justify-center gap-1.5"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-[var(--laser-3)]" />
                  عرض سعر Pro
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('director')}
                  className="studio-press rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-bold hover:border-[var(--laser-2)] flex items-center justify-center gap-1.5"
                >
                  <Clapperboard className="h-3.5 w-3.5 text-amber-400" />
                  المخرج السينمائي
                </button>
              </div>
            </div>
          )}

          {/* Gentle 7-day backup reminder */}
          {hydrated &&
            db.quotations.length + db.notes.length > 0 &&
            (!db.settings.lastBackupAt || Date.now() - Date.parse(db.settings.lastBackupAt) > 7 * 86400000) && (
              <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
                <span>تذكير لطيف: احفظ نسخة احتياطية JSON لتأمين منتجاتك وملاحظاتك وعروض الأسعار على جهازك.</span>
                <button
                  type="button"
                  onClick={() => {
                    exportStudioBackup(db);
                    setDb((p) => ({ ...p, settings: { ...p.settings, lastBackupAt: new Date().toISOString() } }));
                    notify('تم تنزيل النسخة الاحتياطية JSON!', 'success');
                  }}
                  className="rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-400"
                >
                  حفظ نسخة الآن
                </button>
              </div>
            )}

          <div key={section} className="animate-view space-y-4">
          <ErrorBoundary resetKey={section} onReset={() => setSection('command')}>
          <Suspense
            fallback={
              <div className="studio-panel rounded-2xl p-10 text-center space-y-2">
                <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[var(--laser-2)] border-t-transparent" />
                <div className="text-xs font-bold text-[var(--studio-muted)]">جارٍ تحميل القسم بسرعة...</div>
              </div>
            }
          >

          {section === 'dashboard' && (
            <StudioAnalyticsView db={db} onUpdateDb={setDb} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'daily-autopilot' && (
            <DailyAutopilotView
              db={db}
              onAddSocialPost={handleAddSocialPost}
              onClearActivity={() => {
                setDb((prev) => ({ ...prev, activityLog: [] }));
                notify('تم مسح سجل النشاط.', 'info');
              }}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'video-radar' && (
            <ViralRadarView
              db={db}
              activeProject={activeProject}
              onUpdateProject={handleUpdateProject}
              onAddNote={(note) => setDb((prev) => ({ ...prev, notes: [note, ...prev.notes] }))}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'multi-arena' && (
            <MultiArenaView
              activeProject={activeProject}
              onUpdateProject={handleUpdateProject}
              onAddNote={(note) => setDb((prev) => ({ ...prev, notes: [note, ...prev.notes] }))}
              onNotify={notify}
            />
          )}
          {section === 'assistants' && (
            <AiAssistantsView db={db} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'notes' && (
            <NotesHubView db={db} onUpdateDb={setDb} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'pump-selector' && (
            <PumpSelectorView
              db={db}
              onSendToEditor={handleProductToEditor}
              onSendToQuotation={handleProductToQuotation}
              onNotify={notify}
            />
          )}
          {section === 'hooks' && (
            <HooksStudioView db={db} onUpdateDb={setDb} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'watermark' && (
            <BatchWatermarkView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'warranty' && (
            <WarrantyCertView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'operations' && (
            <OperationsHubView db={db} onUpdateDb={setDb} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'supply' && (
            <SupplyHubView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'creative-suite' && (
            <CreativeSuiteProView db={db} onUpdateDb={setDb} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {section === 'print-kit' && (
            <PrintKitView db={db} onNotify={notify} />
          )}
          {section === 'guide' && (
            <StudioGuideView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'command' && (
            <MasterCommandView
              db={db}
              activeProject={activeProject}
              onUpdateDb={setDb}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'product-library' && (
            <ProductLibraryView
              db={db}
              onUpdateDb={setDb}
              onSendToEditor={handleProductToEditor}
              onSendToQuotation={handleProductToQuotation}
              onProduceAd={handleProductToAd}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'presentation' && <PresentationModeView db={db} />}
          {section === 'one-click' && (
            <OneClickProductionView
              db={db}
              initialPrompt={pendingPayload}
              onSaveProject={handleSaveNewProject}
              onUpdateDb={setDb}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'director' && (
            <CinematicDirectorView
              activeProject={activeProject}
              initialPrompt={pendingPayload}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'editor' && (
            <HollywoodEditorView
              activeProject={activeProject}
              settings={db.settings}
              projects={db.projects}
              productLibrary={db.productLibrary || []}
              onSelectProject={(projectId) => {
                setDb((prev) => ({ ...prev, activeProjectId: projectId }));
                notify('تم التبديل إلى المشروع المحدد.', 'info');
              }}
              onDuplicateProject={(projectId) => {
                const src = db.projects.find((p) => p.id === projectId);
                if (!src) return;
                const clone: StudioProject = {
                  ...src,
                  id: `proj-${Date.now()}`,
                  title: `${src.title} (نسخة)`,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                };
                handleSaveNewProject(clone);
                notify(`تم نسخ المشروع «${src.title}» بنجاح!`, 'success');
              }}
              onCreateNewProject={() => {
                const clone: StudioProject = {
                  ...activeProject,
                  id: `proj-${Date.now()}`,
                  title: `مشروع فيديو ${db.projects.length + 1}`,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                };
                handleSaveNewProject(clone);
                notify('تم إنشاء مشروع فيديو جديد وحفظه ضمن مشاريعك!', 'success');
              }}
              onUpdateProject={handleUpdateProject}
              customLuts={db.customLuts || []}
              onSaveCustomLut={(preset) => {
                setDb((prev) => ({
                  ...prev,
                  customLuts: [preset, ...(prev.customLuts || [])].slice(0, 30),
                }));
              }}
              onDeleteCustomLut={(id) => {
                setDb((prev) => ({
                  ...prev,
                  customLuts: (prev.customLuts || []).filter((l) => l.id !== id),
                }));
              }}
              onNotify={notify}
            />
          )}
          {section === 'montage' && (
            <AutoMontageView
              activeProject={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'ad-lab' && (
            <AdLabView
              activeProject={activeProject}
              onSaveProject={handleSaveNewProject}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'visualizer' && (
            <ProductVisualizerView settings={db.settings} onNotify={notify} />
          )}
          {section === 'voice-lab' && (
            <VoiceSoundLabView
              activeProject={activeProject}
              onUpdateProject={handleUpdateProject}
              onNotify={notify}
            />
          )}
          {section === 'image-studio' && (
            <ImageStudioUltraView settings={db.settings} onNotify={notify} />
          )}
          {section === 'content-factory' && (
            <ContentFactoryView
              db={db}
              initialPrompt={pendingPayload}
              onUpdateDb={setDb}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'social' && (
            <SocialAutopilotView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'quotations' && (
            <QuotationProMaxView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'fast-templates' && (
            <FastTemplatesView
              db={db}
              onSaveProject={handleSaveNewProject}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'social-designer' && (
            <SocialDesignerView
              db={db}
              onUpdateDb={setDb}
              onSendImageToEditor={handleSendImageToEditor}
              onNotify={notify}
            />
          )}
          {section === 'comparison' && (
            <ComparisonStudioView
              db={db}
              onSendImageToEditor={handleSendImageToEditor}
              onNotify={notify}
            />
          )}
          {section === 'media-tools' && (
            <MediaToolsView onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'sales-replies' && (
            <SalesReplyView db={db} onNotify={notify} />
          )}
          {section === 'catalog' && (
            <CatalogPdfView db={db} onNotify={notify} />
          )}
          {section === 'qc' && (
            <QualityControlView
              activeProject={activeProject}
              settings={db.settings}
              db={db}
              onUpdateProject={handleUpdateProject}
              onNotify={notify}
            />
          )}
          {section === 'workflows' && (
            <WorkflowsView
              db={db}
              onUpdateDb={setDb}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {section === 'arena' && (
            <ArenaView
              db={db}
              onAddNote={(note) => setDb((prev) => ({ ...prev, notes: [note, ...prev.notes] }))}
              onNavigate={handleNavigate}
              onNotify={(msg) => notify(msg, 'info')}
            />
          )}
          {section === 'carousel' && (
            <CarouselCollageView db={db} onNotify={(msg) => notify(msg, 'success')} />
          )}
          {section === 'monthly-plan' && (
            <MonthlyPlanView
              db={db}
              onAddSocialPost={handleAddSocialPost}
              onNotify={(msg) => notify(msg, 'success')}
            />
          )}
          {section === 'customers' && (
            <CustomersDeliveryView
              db={db}
              onAddCustomer={handleAddCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onCreateQuoteForCustomer={handleCreateQuoteForCustomer}
              onNotify={(msg) => notify(msg, 'success')}
            />
          )}
          {section === 'audio-pro' && (
            <MediaAudioProView
              db={db}
              activeProject={activeProject}
              onUpdateProject={(patch) => handleUpdateProject({ ...activeProject, ...patch, updatedAt: new Date().toISOString() })}
              onNotify={(msg) => notify(msg, 'success')}
            />
          )}
          {section === 'vault' && (
            <TrashAndVaultView
              db={db}
              onRestoreTrash={handleRestoreTrash}
              onPurgeTrash={(id) => setDb((prev) => ({ ...prev, trash: prev.trash.filter((t) => t.id !== id) }))}
              onClearTrash={() => {
                setDb((prev) => ({ ...prev, trash: [] }));
                notify('تم تفريغ سلة المحذوفات نهائياً.', 'info');
              }}
              onReplaceDb={(next) => setDb(next)}
              onUpdateSettings={(patch) =>
                setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
              }
              onNotify={(msg) => notify(msg, 'info')}
            />
          )}
          {section === 'plugins' && (
            <PluginCenterView db={db} onUpdateDb={setDb} onNotify={notify} />
          )}
          {section === 'settings' && (
            <StudioSettingsView
              db={db}
              onUpdateDb={setDb}
              onReplaceDb={(next) => setDb(next)}
              onNotify={notify}
            />
          )}
          </Suspense>
          </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav className="lg:hidden no-print fixed bottom-0 inset-x-0 z-30 studio-glass border-t flex items-center justify-around px-1 py-1.5">
        {(
          [
            { id: 'command', label: 'القيادة', icon: Sparkles },
            { id: 'editor', label: 'المحرر', icon: Film },
            { id: 'director', label: 'المخرج', icon: Clapperboard },
            { id: 'quotations', label: 'الفواتير', icon: FileCheck2 },
            { id: 'plugins', label: 'المزودات', icon: Plug },
          ] as { id: StudioSection; label: string; icon: typeof Sparkles }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-bold transition ${
                active ? 'text-[var(--laser-2)] nav-laser-active border' : 'text-[var(--studio-muted)] border border-transparent'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Keyboard Shortcuts Help Modal */}
      {shortcutsOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="studio-panel laser-line w-full max-w-md rounded-2xl p-5 space-y-4 animate-view"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--studio-border)] pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-5 w-5 text-[var(--laser-2)]" />
                <h3 className="text-sm font-black">اختصارات لوحة المفاتيح السريعة</h3>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded-lg p-1 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { key: 'Ctrl + K', desc: 'فتح لوحة البحث والتنقل السريع بين كل الأقسام' },
                { key: '?', desc: 'إظهار أو إخفاء نافذة الاختصارات هذه' },
                { key: 'Space', desc: 'تشغيل أو إيقاف المعاينة في محرر هوليوود' },
                { key: 'S', desc: 'تقسيم المقطع عند المؤشر الزمني في المحرر' },
                { key: 'Delete', desc: 'حذف المقطع المحدد من التايم لاين' },
                { key: 'Ctrl + Z / Y', desc: 'تراجع / إعادة الخطوات في محرر الفيديو' },
                { key: 'Esc', desc: 'إغلاق النوافذ المنبثقة السريعة' },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/50 px-3 py-2"
                >
                  <span className="text-[var(--studio-muted)]">{row.desc}</span>
                  <kbd
                    dir="ltr"
                    className="shrink-0 rounded-md border border-[var(--studio-border-strong)] bg-[var(--studio-elevated)] px-2 py-0.5 font-mono-tech text-[11px] font-bold text-[var(--laser-2)]"
                  >
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
            <div className="text-center font-mono-tech text-[10px] text-[var(--studio-muted)]" dir="ltr">
              {DEVELOPER_CREDIT.name} {DEVELOPER_CREDIT.handle}
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, group: g.label })))}
        db={db}
        onNavigate={handleNavigate}
      />
      <OfflineIndicator lang={db.settings.language} />
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}
