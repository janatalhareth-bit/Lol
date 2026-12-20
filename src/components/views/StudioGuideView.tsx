import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Film,
  FolderArchive,
  HardDrive,
  HelpCircle,
  ImageOff,
  Laptop,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react';
import { DEVELOPER_CREDIT, STUDIO_ASSETS, STUDIO_UPGRADES_LOG } from '../../data/studioDefaults';
import { decryptBackupFile, exportEncryptedBackup } from '../../lib/cryptoBackup';
import { exportStudioBackup } from '../../lib/studioDb';
import { downloadWindowsBatLauncher } from './StudioAnalyticsView';
import type { StudioDatabase } from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb: (updater: (prev: StudioDatabase) => StudioDatabase) => void;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

type GuideTab = 'download' | 'ai' | 'video' | 'diagnostics' | 'changelog';

interface HealthCheckItem {
  id: string;
  label: string;
  kind: 'cloud' | 'local' | 'keyless' | 'system';
  status: 'ok' | 'unconfigured' | 'offline';
  latencyMs?: number;
  detail: string;
}

const FOLDER_STRUCTURE: { path: string; role: string }[] = [
  { path: 'src/', role: 'كود الواجهة والتبويبات وجميع أدوات الاستوديو (React + TypeScript + Tailwind)' },
  { path: 'public/', role: 'الأيقونات والشعارات الرسمية لـ 6 وكالات وأصول PWA' },
  { path: 'windows/', role: 'ملفات تشغيل Windows المباشرة (.bat) وبناء نسخة EXE وتحويل MP4' },
  { path: 'electron/', role: 'إعدادات Electron لتحويل الاستوديو إلى تطبيق سطح مكتب مستقل' },
  { path: 'server.ts', role: 'خادم Express للذكاء الاصطناعي المحلي والسحابي وتليجرام وتنزيل ZIP وتحويل MP4' },
  { path: '.env.example', role: 'قالب مفاتيح البيئة (تُضاف في .env على جهازك فقط — لا تُشارك)' },
];

const LOCAL_COMMANDS: { label: string; cmd: string; desc: string }[] = [
  { label: 'Ollama (تشغيل موديل خفيف لـ 8GB RAM)', cmd: 'ollama run qwen2.5:3b', desc: 'الأسرع والأخف للغة العربية على أجهزة 8GB RAM.' },
  { label: 'Ollama (موديل عربي أقوى)', cmd: 'ollama run qwen2.5:7b', desc: 'ممتاز للأجهزة بذاكرة 16GB RAM فأكثر.' },
  { label: 'تثبيت FFmpeg على Windows', cmd: 'winget install Gyan.FFmpeg', desc: 'لتفعيل التصدير المباشر بصيغة HD MP4 داخل الاستوديو.' },
  { label: 'تشغيل المشروع محلياً', cmd: 'npm install && npm run dev', desc: 'يشغّل الواجهة والخادم على http://localhost:3000.' },
  { label: 'بناء نسخة الإنتاج', cmd: 'npm run build', desc: 'يجهّز الملفات النهائية داخل مجلد dist/.' },
];

export function StudioGuideView({ db, onUpdateDb, onNotify }: Props) {
  const [tab, setTab] = useState<GuideTab>('download');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [diagLoading, setDiagLoading] = useState(false);
  const [healthItems, setHealthItems] = useState<HealthCheckItem[] | null>(null);
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);
  const [brokenImages, setBrokenImages] = useState<string[] | null>(null);
  const [storageKb, setStorageKb] = useState<number | null>(null);
  const [backupPassword, setBackupPassword] = useState('');
  const [cryptoBusy, setCryptoBusy] = useState(false);

  const handleEncryptedExport = async () => {
    setCryptoBusy(true);
    try {
      await exportEncryptedBackup(db, backupPassword.trim());
      onUpdateDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, lastBackupAt: new Date().toISOString() },
      }));
      onNotify('تم تصدير النسخة المشفّرة AES-256 بصيغة (.jhb) بنجاح!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تشفير النسخة الاحتياطية.', 'error');
    } finally {
      setCryptoBusy(false);
    }
  };

  const handleEncryptedRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCryptoBusy(true);
    try {
      const incoming = await decryptBackupFile(file, backupPassword.trim());
      const mergeById = <T extends { id: string }>(baseList: T[], addList?: T[]) => {
        if (!Array.isArray(addList)) return baseList;
        const seen = new Set(baseList.map((i) => i.id));
        return [...addList.filter((i) => i && typeof i.id === 'string' && !seen.has(i.id)), ...baseList];
      };
      onUpdateDb((prev) => ({
        ...prev,
        productLibrary: mergeById(prev.productLibrary, incoming.productLibrary),
        notes: mergeById(prev.notes, incoming.notes),
        quotations: mergeById(prev.quotations, incoming.quotations),
        customers: mergeById(prev.customers, incoming.customers),
        socialPosts: mergeById(prev.socialPosts, incoming.socialPosts),
        projects: mergeById(prev.projects, incoming.projects),
        warranties: mergeById(prev.warranties ?? [], incoming.warranties),
        customLuts: mergeById(prev.customLuts ?? [], incoming.customLuts),
        deliveries: mergeById(prev.deliveries ?? [], incoming.deliveries),
        workshopTickets: mergeById(prev.workshopTickets ?? [], incoming.workshopTickets),
        bundles: mergeById(prev.bundles ?? [], incoming.bundles),
        suppliers: mergeById(prev.suppliers ?? [], incoming.suppliers),
        purchaseOrders: mergeById(prev.purchaseOrders ?? [], incoming.purchaseOrders),
      }));
      onNotify('تم فك تشفير النسخة (.jhb) ودمج بياناتك بنجاح!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر فك تشفير الملف.', 'error');
    } finally {
      setCryptoBusy(false);
    }
  };
  const [backupPassword, setBackupPassword] = useState('');
  const [cryptoBusy, setCryptoBusy] = useState(false);

  const handleEncryptedExport = async () => {
    setCryptoBusy(true);
    try {
      await exportEncryptedBackup(db, backupPassword.trim());
      onUpdateDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, lastBackupAt: new Date().toISOString() },
      }));
      onNotify('تم تصدير النسخة المشفّرة AES-256 بصيغة (.jhb) بنجاح!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تشفير النسخة الاحتياطية.', 'error');
    } finally {
      setCryptoBusy(false);
    }
  };

  const handleEncryptedRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCryptoBusy(true);
    try {
      const incoming = await decryptBackupFile(file, backupPassword.trim());
      const mergeById = <T extends { id: string }>(baseList: T[], addList?: T[]) => {
        if (!Array.isArray(addList)) return baseList;
        const seen = new Set(baseList.map((i) => i.id));
        return [...addList.filter((i) => i && typeof i.id === 'string' && !seen.has(i.id)), ...baseList];
      };
      onUpdateDb((prev) => ({
        ...prev,
        productLibrary: mergeById(prev.productLibrary, incoming.productLibrary),
        notes: mergeById(prev.notes, incoming.notes),
        quotations: mergeById(prev.quotations, incoming.quotations),
        customers: mergeById(prev.customers, incoming.customers),
        socialPosts: mergeById(prev.socialPosts, incoming.socialPosts),
        projects: mergeById(prev.projects, incoming.projects),
        warranties: mergeById(prev.warranties ?? [], incoming.warranties),
        customLuts: mergeById(prev.customLuts ?? [], incoming.customLuts),
        deliveries: mergeById(prev.deliveries ?? [], incoming.deliveries),
        workshopTickets: mergeById(prev.workshopTickets ?? [], incoming.workshopTickets),
        bundles: mergeById(prev.bundles ?? [], incoming.bundles),
        suppliers: mergeById(prev.suppliers ?? [], incoming.suppliers),
        purchaseOrders: mergeById(prev.purchaseOrders ?? [], incoming.purchaseOrders),
      }));
      onNotify('تم فك تشفير النسخة (.jhb) ودمج بياناتك بنجاح!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر فك تشفير الملف.', 'error');
    } finally {
      setCryptoBusy(false);
    }
  };

  const runFullDiagnostics = async () => {
    setDiagLoading(true);
    try {
      // 1. Estimate serialized studio DB size + localStorage usage
      const dbBytes = new Blob([JSON.stringify(db)]).size;
      let lsBytes = 0;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) lsBytes += (localStorage.getItem(k) || '').length * 2;
        }
      } catch {
        // ignore storage access issues
      }
      setStorageKb(Math.round((dbBytes + lsBytes) / 1024));

      // 2. Real parallel server probes (AI Auto-Fallback router + FFmpeg)
      const [aiRes, ffRes] = await Promise.all([
        fetch('/api/ai/health-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
          .then((r) => r.json() as Promise<{ results?: HealthCheckItem[] }>)
          .catch(() => ({ results: [] })),
        fetch('/api/video/ffmpeg-status')
          .then((r) => r.json() as Promise<{ available?: boolean }>)
          .catch(() => ({ available: false })),
      ]);
      setHealthItems(Array.isArray(aiRes.results) ? aiRes.results : []);
      setFfmpegAvailable(Boolean(ffRes.available));

      // 3. Real Image load probe on product library
      const products = (db.productLibrary || []).slice(0, 24);
      const bad: string[] = [];
      await Promise.all(
        products.map(
          (prod) =>
            new Promise<void>((resolve) => {
              if (!prod.imageUrl) {
                bad.push(`${prod.nameAr} (بدون صورة)`);
                resolve();
                return;
              }
              const img = new Image();
              const timer = setTimeout(() => {
                bad.push(`${prod.nameAr} (انتهت المهلة)`);
                resolve();
              }, 3500);
              img.onload = () => {
                clearTimeout(timer);
                resolve();
              };
              img.onerror = () => {
                clearTimeout(timer);
                bad.push(prod.nameAr);
                resolve();
              };
              img.src = prod.imageUrl;
            })
        )
      );
      setBrokenImages(bad);
      onNotify('اكتمل الفحص الشامل للاستوديو بنجاح.', 'success');
    } catch {
      onNotify('تعذر إكمال بعض فحوصات الخادم.', 'error');
    } finally {
      setDiagLoading(false);
    }
  };

  const handleBackup = () => {
    exportStudioBackup(db);
    onUpdateDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: new Date().toISOString() },
    }));
    onNotify('تم تنزيل نسخة احتياطية كاملة لبيانات الاستوديو JSON.', 'success');
  };

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const res = await fetch('/api/project/download-zip');
      if (!res.ok) throw new Error('تعذر إنشاء ملف ZIP من الخادم.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jannah-ai-creative-studio-ultra.zip';
      a.click();
      URL.revokeObjectURL(url);
      onNotify('بدأ تنزيل ملف المشروع الكامل (ZIP)!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تنزيل المشروع.', 'error');
    } finally {
      setDownloadingZip(false);
    }
  };

  const copyCmd = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      onNotify('تم نسخ الأمر بنجاح.', 'success');
    } catch {
      onNotify('تعذر النسخ التلقائي.', 'error');
    }
  };

  const filteredLog = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return STUDIO_UPGRADES_LOG;
    return STUDIO_UPGRADES_LOG.filter((item) => item.toLowerCase().includes(q));
  }, [logSearch]);

  const tabs: { id: GuideTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'download', label: 'تنزيل المشروع ZIP', icon: FolderArchive },
    { id: 'ai', label: 'الذكاء المحلي والمجاني', icon: Cpu },
    { id: 'video', label: 'الفيديو وتحويل MP4', icon: Film },
    { id: 'diagnostics', label: 'فحص النظام والسجل', icon: ShieldCheck },
    { id: 'changelog', label: `سجل التطويرات (${STUDIO_UPGRADES_LOG.length})`, icon: Sparkles },
  ];

  return (
    <div className="space-y-5 animate-view">
      {/* Header Hero */}
      <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="rounded-xl bg-white p-2 shadow-sm shrink-0 border border-slate-200/70">
            <img src={STUDIO_ASSETS.logoOfficial} alt="JHC" className="h-11 w-11 object-contain" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-black text-[var(--studio-text)] flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-emerald-500 shrink-0" />
              دليل التنزيل والتشغيل الكامل
            </h2>
            <p className="text-xs text-[var(--studio-muted)] mt-0.5">
              شرح خطوة بخطوة لتنزيل المشروع كاملاً، تشغيل الذكاء المحلي بدون إنترنت، وتحويل الفيديوهات إلى HD MP4 · {DEVELOPER_CREDIT.name} {DEVELOPER_CREDIT.handle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={downloadingZip}
            className="btn-laser inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-50"
          >
            {downloadingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{downloadingZip ? 'جارٍ التجهيز...' : 'تنزيل المشروع ZIP'}</span>
          </button>
          <button
            type="button"
            onClick={handleBackup}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--studio-text)] hover:border-emerald-500/40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" /> نسخة JSON
          </button>
        </div>
      </div>

      {/* Clean Tab Bar */}
      <div className="studio-panel rounded-2xl p-1.5 flex flex-wrap gap-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition whitespace-nowrap ${
                active
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-elevated)]/60'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DOWNLOAD & WINDOWS SETUP */}
      {tab === 'download' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="studio-panel rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-blue-500">
                <FolderArchive className="h-4 w-4" /> الخطوة 1: تنزيل الملف الكامل
              </div>
              <p className="text-xs leading-relaxed text-[var(--studio-muted)]">
                اضغط زر <strong>تنزيل المشروع ZIP</strong> بالأعلى لتحميل جميع المجلدات والملفات الأساسية بدون الملفات المؤقتة أو الأسرار.
              </p>
              <button
                type="button"
                onClick={() => void handleDownloadZip()}
                disabled={downloadingZip}
                className="w-full rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {downloadingZip ? 'جارٍ ضغط الملفات...' : 'تحميل ZIP الآن'}
              </button>
            </div>

            <div className="studio-panel rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-500">
                <Laptop className="h-4 w-4" /> الخطوة 2: التشغيل على Windows
              </div>
              <p className="text-xs leading-relaxed text-[var(--studio-muted)]">
                فك الضغط عن الملف، ثم نزّل وشغّل <strong>START_JANNAH_STUDIO.bat</strong> أو افتح المجلد في الطرفية وشغّل <code className="font-mono-tech">npm install</code> ثم <code className="font-mono-tech">npm run dev</code>.
              </p>
              <button
                type="button"
                onClick={() => downloadWindowsBatLauncher(onNotify)}
                className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/20"
              >
                تنزيل START_JANNAH_STUDIO.bat
              </button>
            </div>

            <div className="studio-panel rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-cyan-500">
                <Terminal className="h-4 w-4" /> الخطوة 3: تحويل إلى EXE
              </div>
              <p className="text-xs leading-relaxed text-[var(--studio-muted)]">
                لإنشاء ملف تثبيت مستقل <code className="font-mono-tech">.exe</code> لنظام Windows 10/11، شغّل <code className="font-mono-tech">windows/BUILD_WINDOWS_EXE.bat</code> بعد بناء المشروع <code className="font-mono-tech">npm run build</code>.
              </p>
              <p className="text-[11px] text-[var(--studio-muted)]">
                أو اضغط زر <strong>تثبيت التطبيق (PWA)</strong> من الشريط العلوي لتثبيته فوراً بدون أي إعداد إضافي.
              </p>
            </div>
          </div>

          {/* Encrypted AES-256 Backup Card */}
          <div className="studio-panel rounded-2xl p-5 space-y-3 border border-emerald-500/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="flex items-center gap-2 text-sm font-black text-emerald-500">
                  <Lock className="h-4 w-4" />
                  النسخة الاحتياطية المشفّرة بكلمة سر (AES-GCM 256-bit)
                </h3>
                <p className="text-xs text-[var(--studio-muted)]">
                  احمِ بيانات المبيعات والموردين والزبائن داخل ملف <code className="font-mono-tech">.jhb</code> مشفّر بالكامل داخل متصفحك — لا يخرج شيء للخادم.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="password"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder="كلمة مرور التشفير (4 أحرف فأكثر)..."
                className="flex-1 min-w-[210px] rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                disabled={cryptoBusy}
                onClick={() => void handleEncryptedExport()}
                className="btn-laser inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-50"
              >
                {cryptoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
                تصدير مشفّر (.jhb)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/20 whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                <span>فك تشفير واستعادة (.jhb)</span>
                <input
                  type="file"
                  accept=".jhb,application/json"
                  onChange={(e) => void handleEncryptedRestore(e)}
                  disabled={cryptoBusy}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Step-by-Step Windows Terminal Commands */}
          <div className="studio-panel rounded-2xl p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-black text-[var(--studio-text)]">
              <Terminal className="h-4 w-4 text-cyan-500" />
              أوامر التشغيل السريع على Windows (PowerShell / CMD)
            </h3>
            <div className="grid gap-2 md:grid-cols-2">
              {[
                { label: '1) تثبيت الحزم', cmd: 'npm install' },
                { label: '2) إنشاء ملف الإعدادات', cmd: 'copy .env.example .env' },
                { label: '3) تشغيل الاستوديو على المنفذ 3000', cmd: 'npm run dev' },
                { label: '4) بناء نسخة الإنتاج', cmd: 'npm run build' },
                { label: '5) تثبيت FFmpeg لتصدير MP4', cmd: 'winget install Gyan.FFmpeg' },
                { label: '6) تشغيل ملف EXE تلقائياً', cmd: 'windows\\BUILD_WINDOWS_EXE.bat' },
              ].map((step) => (
                <div
                  key={step.cmd}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--studio-text)]">{step.label}</div>
                    <code dir="ltr" className="font-mono-tech text-[11px] text-cyan-500 truncate block">
                      {step.cmd}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyCmd(step.cmd)}
                    className="rounded-lg border border-[var(--studio-border)] p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)] shrink-0"
                    title="نسخ الأمر"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Encrypted AES-256 Backup Card */}
          <div className="studio-panel rounded-2xl p-5 space-y-3 border border-emerald-500/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="flex items-center gap-2 text-sm font-black text-emerald-500">
                  <Lock className="h-4 w-4" />
                  النسخة الاحتياطية المشفّرة بكلمة سر (AES-GCM 256-bit)
                </h3>
                <p className="text-xs text-[var(--studio-muted)]">
                  احمِ بيانات المبيعات والموردين والزبائن داخل ملف <code className="font-mono-tech">.jhb</code> مشفّر بالكامل داخل متصفحك — لا يخرج شيء للخادم.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="password"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder="كلمة مرور التشفير (4 أحرف فأكثر)..."
                className="flex-1 min-w-[210px] rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                disabled={cryptoBusy}
                onClick={() => void handleEncryptedExport()}
                className="btn-laser inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-50"
              >
                {cryptoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
                تصدير مشفّر (.jhb)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/20 whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                <span>فك تشفير واستعادة (.jhb)</span>
                <input
                  type="file"
                  accept=".jhb,application/json"
                  onChange={(e) => void handleEncryptedRestore(e)}
                  disabled={cryptoBusy}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Step-by-Step Windows Terminal Commands */}
          <div className="studio-panel rounded-2xl p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-black text-[var(--studio-text)]">
              <Terminal className="h-4 w-4 text-cyan-500" />
              أوامر التشغيل السريع على Windows (PowerShell / CMD)
            </h3>
            <div className="grid gap-2 md:grid-cols-2">
              {[
                { label: '1) تثبيت الحزم', cmd: 'npm install' },
                { label: '2) إنشاء ملف الإعدادات', cmd: 'copy .env.example .env' },
                { label: '3) تشغيل الاستوديو على المنفذ 3000', cmd: 'npm run dev' },
                { label: '4) بناء نسخة الإنتاج', cmd: 'npm run build' },
                { label: '5) تثبيت FFmpeg لتصدير MP4', cmd: 'winget install Gyan.FFmpeg' },
                { label: '6) تشغيل ملف EXE تلقائياً', cmd: 'windows\\BUILD_WINDOWS_EXE.bat' },
              ].map((step) => (
                <div
                  key={step.cmd}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--studio-text)]">{step.label}</div>
                    <code dir="ltr" className="font-mono-tech text-[11px] text-cyan-500 truncate block">
                      {step.cmd}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyCmd(step.cmd)}
                    className="rounded-lg border border-[var(--studio-border)] p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)] shrink-0"
                    title="نسخ الأمر"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Folder Structure Table */}
          <div className="studio-panel rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--studio-border)] text-xs font-black text-[var(--studio-text)]">
              محتويات ملف المشروع المضغوط (ZIP)
            </div>
            <div className="divide-y divide-[var(--studio-border)]">
              {FOLDER_STRUCTURE.map((f) => (
                <div key={f.path} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                  <code className="font-mono-tech font-bold text-[var(--accent-primary)]">{f.path}</code>
                  <span className="text-[var(--studio-muted)]">{f.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LOCAL & FREE AI */}
      {tab === 'ai' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="studio-panel rounded-2xl p-5 space-y-2.5 text-xs leading-relaxed">
              <h3 className="text-sm font-black text-emerald-500">المسار المجاني الفوري (بدون أي مفتاح API)</h3>
              <p className="text-[var(--studio-muted)]">
                يعمل الاستوديو مباشرة بمسار <strong>Auto-Free</strong> عبر 8 نماذج نصوص من Pollinations و4 محركات صور مجانية، بالإضافة إلى ويكيبيديا وDuckDuckGo وMyMemory للترجمة. يمكنك تفعيل أي مزود من <strong>مركز المزودين</strong>.
              </p>
            </div>
            <div className="studio-panel rounded-2xl p-5 space-y-2.5 text-xs leading-relaxed">
              <h3 className="text-sm font-black text-blue-500">مفاتيح الخادم وتليجرام (ملف .env فقط)</h3>
              <p className="text-[var(--studio-muted)]">
                لأسباب أمنية، لا نطلب إدخال أي مفتاح API داخل المتصفح. انسخ ملف <code className="font-mono-tech">.env.example</code> إلى <code className="font-mono-tech">.env</code> على جهازك وأضف المفاتيح التي تريدها (مثل <code className="font-mono-tech">GROQ_API_KEY</code> أو <code className="font-mono-tech">OPENROUTER_API_KEY</code> أو <code className="font-mono-tech">TELEGRAM_BOT_TOKEN</code> و<code className="font-mono-tech">TELEGRAM_CHAT_ID</code>) ثم أعد تشغيل الخادم.
              </p>
            </div>
          </div>

          <div className="studio-panel rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-black text-[var(--studio-text)]">أوامر سريعة لتشغيل الذكاء المحلي (Ollama / LM Studio / FFmpeg)</h3>
            <div className="space-y-2.5">
              {LOCAL_COMMANDS.map((c) => (
                <div
                  key={c.cmd}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-[var(--studio-text)]">{c.label}</div>
                    <div className="text-[11px] text-[var(--studio-muted)]">{c.desc}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <code dir="ltr" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 font-mono-tech text-[11px] text-cyan-500">
                      {c.cmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyCmd(c.cmd)}
                      className="rounded-lg border border-[var(--studio-border)] p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                      title="نسخ الأمر"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--studio-muted)] pt-1">
              يدعم الاستوديو أيضاً: <strong>LM Studio</strong> (منفذ 1234)، <strong>Jan.ai</strong> (1337)، <strong>LocalAI</strong> (8080)، <strong>KoboldCpp</strong> (5001)، <strong>vLLM</strong> (8000)، <strong>MLX</strong> (8085)، <strong>SGLang</strong> (30000)، <strong>Aphrodite</strong> (2242)، <strong>GPT4All</strong> (4891)، <strong>Exo</strong> (52415)، و<strong>RamaLama</strong> (8082).
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: VIDEO, SALES & FULL SUITE GUIDE */}
      {tab === 'video' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="studio-panel rounded-2xl p-5 space-y-2.5 text-xs leading-relaxed">
            <h3 className="text-sm font-black text-cyan-500">1) التصدير المباشر وميزات محرر هوليوود الجديدة</h3>
            <ul className="space-y-1.5 text-[var(--studio-muted)]">
              <li>• <strong>تقطيع الصمت تلقائياً (Auto-Cut Silence):</strong> يحلل التعليق الصوتي ويحذف فراغات السكوت الطويلة تلقائياً لرفع إيقاع الريلز.</li>
              <li>• <strong>مكتبة موسيقى بدون حقوق + مؤثرات SFX:</strong> 4 مسارات جاهزة بدون حقوق تُولّد فوراً مع تفعيل <strong>Auto-Ducking</strong> تلقائياً + أزرار تجربة (Whoosh / Pop / Laser / Drop).</li>
              <li>• <strong>قوالب الألوان السينمائية (LUT) المخصصة:</strong> احفظ إعدادات الألوان الخاصة بكل براند أو منتج وطبّقها بضغطة على <strong>كل مشاهد المشروع</strong>.</li>
              <li>• <strong>التصدير الثلاثي دفعة واحدة:</strong> <code className="font-mono-tech">9:16 + 1:1 + 16:9</code> + تصدير WebM أو HD MP4 (عند توفر FFmpeg) + تنزيل ترجمة <code className="font-mono-tech">.SRT</code>.</li>
            </ul>
          </div>
          <div className="studio-panel rounded-2xl p-5 space-y-2.5 text-xs leading-relaxed">
            <h3 className="text-sm font-black text-emerald-500">2) تحويل أي WebM إلى MP4 بدون إنترنت</h3>
            <p className="text-[var(--studio-muted)]">
              بعد تنزيل ملف المشروع ZIP، ستجد ملف <code className="font-mono-tech">windows/CONVERT_TO_MP4.bat</code>. اسحب أي فيديو WebM فوق الملف مباشرة وسيُنتج نسخة <code className="font-mono-tech">MP4 (H.264 / AAC)</code> عالية الجودة خلال ثوانٍ.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] p-2.5">
              <code dir="ltr" className="font-mono-tech text-[11px] text-emerald-500 truncate">winget install Gyan.FFmpeg</code>
              <button
                type="button"
                onClick={() => void copyCmd('winget install Gyan.FFmpeg')}
                className="rounded-lg border border-[var(--studio-border)] p-1.5 text-[var(--studio-muted)] hover:text-[var(--studio-text)] shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="studio-panel rounded-2xl p-5 space-y-2.5 text-xs leading-relaxed md:col-span-2">
            <h3 className="text-sm font-black text-amber-500">3) شرح المبيعات التفاعلية، المخزون، الكفالات ورفع GitHub</h3>
            <div className="grid gap-3 sm:grid-cols-2 text-[var(--studio-muted)]">
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">رابط عرض السعر التفاعلي للزبون</div>
                <p>سجّل دخولك من زر <strong>مزامنة سحابية</strong> ثم افتح عروض الأسعار واضغط <strong>رابط للزبون</strong>. الزبون يفتحه من تلفونه ويضغط <strong>موافق على عرض السعر</strong>، ثم اضغط <strong>تحديث الموافقات</strong> بالأرشيف لتتحول الحالة تلقائياً.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">المخزون وتنبيهات النقص والخصم التلقائي</div>
                <p>أضف الكمية وحد التنبيه لكل منتج في <strong>مكتبة المنتجات</strong> مع أزرار <strong>+ / -</strong> سريعة وفلتر <strong>نقص المخزون</strong>. عند الضغط على <strong>تحويل لفاتورة</strong> تُخصم الكمية تلقائياً ويصلك تنبيه فوري إذا وصل أي منتج للحد الأدنى.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">متابعة الأقساط وسجل الكفالات (Serial)</div>
                <p>تبويب الأرشيف في عروض الأسعار يعرض بطاقة <strong>الذمم والأقساط المتبقية</strong> والعروض المتأخرة +3 أيام مع رسالة واتساب جاهزة. وفي قسم <strong>شهادات الضمان</strong> افتح تبويب <strong>سجل الكفالات والصيانة</strong> لمتابعة الأرقام التسلسلية ومواعيد الصيانة.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">مركز التوصيل والورشة والباقات وكتالوج QR</div>
                <p>من تبويب <strong>المبيعات ← التوصيل والورشة والباقات</strong> نظّم طلبات التوصيل، أوامر عمل الورشة مع طباعة وصل، أنشئ باقات جاهزة، وانشر رابط ورمز QR لكتالوجك الرقمي المتوفر بالمخزن.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">واتساب ← عرض سعر وأوامر صوتية</div>
                <p>في عروض الأسعار اضغط <strong>رسالة ← عرض</strong> لتحويل رسالة الزبون تلقائياً لبنود مسعّرة، واستخدم زر المايك بالشريط العلوي للتنقل بالأوامر الصوتية العربية، واسحب الترجمة مباشرة فوق شاشة المحرر.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">الموردين، ملصقات QR، وحاسبة الاستيراد</div>
                <p>من تبويب <strong>المبيعات ← الموردين والباركود والاستيراد</strong> سجّل أوامر الشراء (تُضاف الكمية تلقائياً للمخزن عند الاستلام)، اطبع ملصقات QR للرفوف والكراتين، واحسب الكلفة الواصلة مع سعر البيع المقترح.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">الأغلفة، توحيد الصور، OCR الطلبات والتفاوض</div>
                <p>من تبويب <strong>التصميم ← الأغلفة والصور وOCR والتفاوض</strong> صمم أغلفة Reels مع معاينة شبكة إنستغرام، وحّد خلفيات صور منتجاتك دفعة واحدة، واقرأ صور الفواتير والطلبات لإرسالها مباشرة إلى عروض الأسعار.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">الموردين، ملصقات QR، وحاسبة الاستيراد</div>
                <p>من تبويب <strong>المبيعات ← الموردين والباركود والاستيراد</strong> سجّل أوامر الشراء (تُضاف الكمية تلقائياً للمخزن عند الاستلام)، اطبع ملصقات QR للرفوف والكراتين، واحسب الكلفة الواصلة مع سعر البيع المقترح.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">الأغلفة، توحيد الصور، OCR الطلبات والتفاوض</div>
                <p>من تبويب <strong>التصميم ← الأغلفة والصور وOCR والتفاوض</strong> صمم أغلفة Reels مع معاينة شبكة إنستغرام، وحّد خلفيات صور منتجاتك دفعة واحدة، واقرأ صور الفواتير والطلبات لإرسالها مباشرة إلى عروض الأسعار.</p>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1">
                <div className="font-bold text-[var(--studio-text)]">مزامنة التعديلات إلى GitHub</div>
                <p>المشروع هنا يعمل محلياً داخل المنصة؛ لدفع كل التعديلات إلى مستودعك على GitHub استخدم زر <strong>GitHub</strong> الموجود بالمحادثة أو بالشريط العلوي للمنصة لإتمام المزامنة مباشرة.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LIVE SYSTEM DIAGNOSTICS & ACTIVITY LOG */}
      {tab === 'diagnostics' && (
        <div className="space-y-4">
          <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="flex items-center gap-2 text-sm font-black text-[var(--studio-text)]">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                الفحص الشامل الحي (Auto-Fallback + FFmpeg + الصور + التخزين)
              </h3>
              <p className="text-xs text-[var(--studio-muted)]">
                يفحص استجابة مزودات الذكاء، توفر FFmpeg لتصدير MP4، سلامة صور المنتجات، وحجم البيانات المحفوظة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runFullDiagnostics()}
              disabled={diagLoading}
              className="btn-laser inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-50"
            >
              {diagLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span>{diagLoading ? 'جارٍ الفحص...' : 'تشغيل الفحص الشامل'}</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="studio-panel rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--studio-muted)]">
                <Film className="h-3.5 w-3.5 text-cyan-500" /> محرك FFmpeg (تصدير MP4)
              </div>
              <div className="text-sm font-black text-[var(--studio-text)]">
                {ffmpegAvailable === null
                  ? 'لم يُفحص بعد'
                  : ffmpegAvailable
                    ? 'متوفر وجاهز للتحويل'
                    : 'غير مثبت (يعمل WebM مباشرة)'}
              </div>
            </div>
            <div className="studio-panel rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--studio-muted)]">
                <HardDrive className="h-3.5 w-3.5 text-blue-500" /> حجم البيانات التقريبي
              </div>
              <div className="text-sm font-black font-mono-tech tabular-nums text-[var(--studio-text)]">
                {storageKb === null ? 'لم يُفحص بعد' : `${storageKb.toLocaleString('en-US')} KB`}
              </div>
            </div>
            <div className="studio-panel rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--studio-muted)]">
                <ImageOff className="h-3.5 w-3.5 text-emerald-500" /> فحص صور المنتجات
              </div>
              <div className="text-sm font-black text-[var(--studio-text)]">
                {brokenImages === null
                  ? 'لم يُفحص بعد'
                  : brokenImages.length === 0
                    ? 'كل الصور سليمة ✓'
                    : `${brokenImages.length} صورة تحتاج مراجعة`}
              </div>
            </div>
          </div>

          {brokenImages && brokenImages.length > 0 && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" /> صور منتجات بها ملاحظات:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {brokenImages.map((name, i) => (
                  <span key={`${name}-${i}`} className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {healthItems && healthItems.length > 0 && (
            <div className="studio-panel rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-black text-[var(--studio-text)]">
                نتائج فحص مزودات الذكاء والاتصال ({healthItems.length})
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {healthItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--studio-text)] truncate">{item.label}</span>
                      <span
                        className={`font-mono-tech text-[10px] font-bold shrink-0 ${
                          item.status === 'ok'
                            ? 'text-emerald-500'
                            : item.status === 'unconfigured'
                              ? 'text-amber-500'
                              : 'text-rose-500'
                        }`}
                      >
                        {item.status === 'ok' ? 'OK' : item.status === 'unconfigured' ? 'ENV' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--studio-muted)]">{item.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="studio-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-xs font-black text-[var(--studio-text)]">
                <Activity className="h-4 w-4 text-blue-500" />
                سجل العمليات الأخيرة ({(db.activityLog || []).length})
              </h4>
              {(db.activityLog || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateDb((prev) => ({ ...prev, activityLog: [] }));
                    onNotify('تم مسح سجل العمليات.', 'info');
                  }}
                  className="text-[11px] font-semibold text-[var(--studio-muted)] hover:text-rose-500"
                >
                  مسح السجل
                </button>
              )}
            </div>
            {(db.activityLog || []).length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--studio-muted)]">
                لا توجد عمليات مسجّلة بعد — أي حفظ عرض سعر أو تحويل لفاتورة أو دفعة سيظهر هنا تلقائياً.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--studio-border)]">
                {(db.activityLog || []).slice(0, 40).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span className="text-[var(--studio-text)]">{log.action}</span>
                    <span className="font-mono-tech text-[10.5px] text-[var(--studio-muted)] tabular-nums">
                      {log.timestamp.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CHANGELOG */}
      {tab === 'changelog' && (
        <div className="studio-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-black text-[var(--studio-text)]">
              <Sparkles className="h-4 w-4 text-emerald-500" />
              الميزات والتطويرات المفعّلة ({filteredLog.length})
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-[var(--studio-muted)]" />
              <input
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="ابحث داخل السجل..."
                className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] py-1.5 pr-9 pl-3 text-xs text-[var(--studio-text)]"
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLog.map((feat, idx) => (
              <div
                key={`${idx}-${feat.slice(0, 12)}`}
                className="flex items-start gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-2.5 text-[11.5px] leading-snug"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                <span className="text-[var(--studio-text)]">
                  <strong className="font-mono-tech text-[var(--accent-primary)] me-1">{idx + 1}.</strong>
                  {feat}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
