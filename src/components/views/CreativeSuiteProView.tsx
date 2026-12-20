import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FilePlus2,
  Handshake,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Sparkles,
  Upload,
} from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/studioDefaults';
import type { QuotationProDoc, StudioDatabase, StudioSection } from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb: React.Dispatch<React.SetStateAction<StudioDatabase>>;
  onNavigate: (section: StudioSection, payload?: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SuiteTab = 'thumbnail' | 'batch-photo' | 'ocr' | 'negotiation';

const THUMB_PALETTES = [
  { id: 'cyan', label: 'ليزر سماوي', bg1: '#070C16', bg2: '#0B4F9E', accent: '#00E5FF' },
  { id: 'emerald', label: 'زمردي ذهبي', bg1: '#062019', bg2: '#059669', accent: '#FACC15' },
  { id: 'crimson', label: 'ناري جريء', bg1: '#18060A', bg2: '#B91C1C', accent: '#F97316' },
  { id: 'royal', label: 'ملكي فاخر', bg1: '#0F172A', bg2: '#4F46E5', accent: '#38BDF8' },
];

export function CreativeSuiteProView({ db, onUpdateDb, onNavigate, onNotify }: Props) {
  const [tab, setTab] = useState<SuiteTab>('thumbnail');

  // Thumbnail Studio state
  const thumbCanvasRef = useRef<HTMLCanvasElement>(null);
  const [thHeadline, setThHeadline] = useState('أقوى مضخة في بغداد!');
  const [thSub, setThSub] = useState('ضمان الفحص والتشغيل الفعلي + توصيل مجاني');
  const [thBadge, setThBadge] = useState('عرض خاص');
  const [thProductUrl, setThProductUrl] = useState(db.productLibrary[0]?.imageUrl || STUDIO_ASSETS.centrifugal);
  const [thRatio, setThRatio] = useState<'9:16' | '16:9'>('9:16');
  const [thPaletteId, setThPaletteId] = useState('cyan');
  const [thPreviewUrl, setThPreviewUrl] = useState('');

  // Batch Photo Unifier state
  const [batchFiles, setBatchFiles] = useState<{ name: string; url: string }[]>([]);
  const [batchBg, setBatchBg] = useState<'white' | 'dark' | 'gradient'>('white');
  const [batchRatio, setBatchRatio] = useState<'1:1' | '4:5' | '16:9'>('1:1');
  const [batchWatermark, setBatchWatermark] = useState(true);
  const [batchProcessing, setBatchProcessing] = useState(false);

  // Invoice/Order OCR state
  const [ocrImage, setOcrImage] = useState('');
  const [ocrMime, setOcrMime] = useState('image/jpeg');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrResult, setOcrResult] = useState<{ nameAr: string; specs: string; brand: string; qty: number; priceUsd: number }[]>([]);

  // Negotiation Assistant state
  const [negTotalUsd, setNegTotalUsd] = useState(1500);
  const [negDiscPct, setNegDiscPct] = useState(10);
  const [negTone, setNegTone] = useState<'iraqi' | 'formal'>('iraqi');

  const activePalette = THUMB_PALETTES.find((p) => p.id === thPaletteId) || THUMB_PALETTES[0];

  // Render live Thumbnail Canvas
  useEffect(() => {
    if (tab !== 'thumbnail') return;
    const canvas = thumbCanvasRef.current;
    if (!canvas) return;
    const w = thRatio === '9:16' ? 720 : 1280;
    const h = thRatio === '9:16' ? 1280 : 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = (prodImg?: HTMLImageElement) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, activePalette.bg1);
      grad.addColorStop(1, activePalette.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Glow ring
      const rg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.min(w, h) * 0.52);
      rg.addColorStop(0, `${activePalette.accent}44`);
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);

      // Product image
      if (prodImg && prodImg.naturalWidth > 0) {
        const boxW = thRatio === '9:16' ? w * 0.8 : w * 0.44;
        const boxH = thRatio === '9:16' ? h * 0.46 : h * 0.72;
        const scale = Math.min(boxW / prodImg.naturalWidth, boxH / prodImg.naturalHeight);
        const dw = prodImg.naturalWidth * scale;
        const dh = prodImg.naturalHeight * scale;
        const dx = thRatio === '9:16' ? (w - dw) / 2 : w * 0.06;
        const dy = thRatio === '9:16' ? h * 0.34 : (h - dh) / 2;
        ctx.drawImage(prodImg, dx, dy, dw, dh);
      }

      // Badge
      if (thBadge.trim()) {
        ctx.save();
        ctx.fillStyle = activePalette.accent;
        ctx.beginPath();
        ctx.roundRect(w - 220, 42, 180, 50, 14);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.font = '900 26px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillText(thBadge.trim().slice(0, 18), w - 130, 77);
        ctx.restore();
      }

      // Headline
      ctx.save();
      ctx.direction = 'rtl';
      ctx.textAlign = thRatio === '9:16' ? 'center' : 'right';
      const tx = thRatio === '9:16' ? w / 2 : w - 54;
      const ty = thRatio === '9:16' ? 210 : h * 0.42;
      ctx.font = `900 ${thRatio === '9:16' ? 68 : 66}px Cairo, sans-serif`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(2,6,23,0.9)';
      ctx.strokeText(thHeadline, tx, ty, thRatio === '9:16' ? w - 80 : w * 0.48);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(thHeadline, tx, ty, thRatio === '9:16' ? w - 80 : w * 0.48);

      ctx.font = `700 ${thRatio === '9:16' ? 30 : 28}px Cairo, sans-serif`;
      ctx.fillStyle = activePalette.accent;
      ctx.fillText(thSub, tx, ty + 62, thRatio === '9:16' ? w - 90 : w * 0.48);

      // Footer brand strip
      ctx.fillStyle = 'rgba(2,6,23,0.82)';
      ctx.fillRect(0, h - 78, w, 78);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 26px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${db.settings.companyNameAr} · ${db.settings.phone}`, w / 2, h - 29);
      ctx.restore();

      try {
        setThPreviewUrl(canvas.toDataURL('image/png'));
      } catch {
        // tainted canvas guard
      }
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => draw(img);
    img.onerror = () => draw();
    img.src = thProductUrl;
  }, [tab, thHeadline, thSub, thBadge, thProductUrl, thRatio, activePalette, db.settings.companyNameAr, db.settings.phone]);

  const handleBatchProcess = async () => {
    if (batchFiles.length === 0) {
      onNotify('اختر صورة أو أكثر أولاً.', 'error');
      return;
    }
    setBatchProcessing(true);
    try {
      const target =
        batchRatio === '1:1' ? { w: 1080, h: 1080 } : batchRatio === '4:5' ? { w: 1080, h: 1350 } : { w: 1280, h: 720 };
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      await new Promise<void>((res) => {
        logoImg.onload = () => res();
        logoImg.onerror = () => res();
        logoImg.src = STUDIO_ASSETS.logoOfficial;
      });

      for (const f of batchFiles) {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error('Image load error'));
          img.src = f.url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = target.w;
        canvas.height = target.h;
        const ctx = canvas.getContext('2d')!;
        if (batchBg === 'white') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, target.w, target.h);
        } else if (batchBg === 'dark') {
          ctx.fillStyle = '#070C16';
          ctx.fillRect(0, 0, target.w, target.h);
        } else {
          const g = ctx.createLinearGradient(0, 0, target.w, target.h);
          g.addColorStop(0, '#0F172A');
          g.addColorStop(1, '#1E3A8A');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, target.w, target.h);
        }

        const pad = 70;
        const scale = Math.min((target.w - pad * 2) / img.naturalWidth, (target.h - pad * 2) / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.filter = 'contrast(1.06) saturate(1.08) brightness(1.03)';
        ctx.drawImage(img, (target.w - dw) / 2, (target.h - dh) / 2, dw, dh);
        ctx.filter = 'none';

        if (batchWatermark && logoImg.naturalWidth > 0) {
          ctx.drawImage(logoImg, target.w - 110, 28, 78, 78);
        }

        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `Jannah_Pro_${f.name.replace(/\.[^.]+$/, '')}.png`;
        a.click();
        await new Promise((r) => setTimeout(r, 120));
      }
      onNotify(`تم توحيد وتصدير ${batchFiles.length} صور بجودة استوديو!`, 'success');
    } catch {
      onNotify('تعذر معالجة بعض الصور.', 'error');
    } finally {
      setBatchProcessing(false);
    }
  };

  const handleRunOcr = async () => {
    if (!ocrImage) {
      onNotify('ارفع صورة فاتورة أو ورقة طلب أولاً.', 'error');
      return;
    }
    setOcrLoading(true);
    try {
      const base64 = ocrImage.includes(',') ? ocrImage.split(',')[1] : ocrImage;
      const resp = await fetch('/api/ai/analyze-product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: ocrMime }),
      });
      const data = (await resp.json()) as {
        nameAr?: string;
        brand?: string;
        specs?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'تعذر قراءة الصورة.');
      setOcrResult([
        {
          nameAr: data.nameAr || 'بند مستخرج من الصورة',
          brand: data.brand || '',
          specs: data.specs || '',
          qty: 1,
          priceUsd: 0,
        },
      ]);
      onNotify('تم استخراج البيانات من الصورة بنجاح — يمكنك تعديلها وإرسالها لعرض السعر!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تحليل الصورة (تأكد من إعداد Gemini).', 'error');
    } finally {
      setOcrLoading(false);
    }
  };

  const negotiationReplies = useMemo(() => {
    const requestedOff = (negTotalUsd * negDiscPct) / 100;
    const maxSafePct = Math.min(4, Math.max(2, negDiscPct * 0.4));
    const maxSafeOff = (negTotalUsd * maxSafePct) / 100;
    const afterSafe = negTotalUsd - maxSafeOff;
    if (negTone === 'iraqi') {
      return [
        {
          title: 'رد مرن بدون كسر السعر (الأفضل)',
          text: `هلا أستاذنا الغالي، والله سعرنا محسوب على الكلفة وأجهزة أصلية مفحوصة بورشتنا، ما نگدر ننزل ${negDiscPct}% ($${requestedOff.toFixed(0)}) لأن الفرق يطلع من الجودة. بس لخاطرك أقدملك توصيل مجاني داخل بغداد + فحص وتشغيل مجاني قبل التسليم + خصم رمزي ${maxSafePct.toFixed(0)}% ليصير الصافي $${afterSafe.toFixed(0)}. شرايك؟`,
        },
        {
          title: 'رد تحويل إلى باقة قيمة مضافة',
          text: `تدلل أستاذ، إذا الكمية كاملة ناخذها سوية اليوم أجهزلك وياها توصيل وضمان فحص وتشغيل كامل وبنفس السعر الأصلي ($${negTotalUsd.toFixed(0)}) حتى تاخذ قيمة أعلى بدون ما تقلل من مواصفات الجهاز الأصلي.`,
        },
        {
          title: 'رد حفظ السعر مع حافز سريع',
          text: `الطلب بمبلغ $${negTotalUsd.toFixed(0)} شامل الضمان والفحص. إذا تثبّت الحجز اليوم، أرتبلك خصم $${maxSafeOff.toFixed(0)} وتثبيت السعر قبل أي تغيير بسعر الصرف.`,
        },
      ];
    }
    return [
      {
        title: 'رد رسمي احترافي مع بديل قيمة مضافة',
        text: `تحية طيبة، نشكر ثقتكم بشركة جنة الحارث. أسعارنا تعكس المنتجات الأصلية المعتمدة والفحص الفني قبل التسليم، لذا لا يمكن تطبيق خصم ${negDiscPct}%. بالمقابل يسعدنا تقديم توصيل مجاني داخل بغداد مع خصم خاص ${maxSafePct.toFixed(0)}% ليصبح المجموع $${afterSafe.toFixed(0)}.`,
      },
      {
        title: 'رد رسمي للكميات والمشاريع',
        text: `نقدّر طلبكم بقيمة $${negTotalUsd.toFixed(0)}، وفي حال زيادة الكمية أو اعتماد باقة متكاملة يمكن دراسة سعر مشروع مخصص يشمل الفحص والتركيب.`,
      },
    ];
  }, [negTotalUsd, negDiscPct, negTone]);

  const inputCls =
    'w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)] focus:border-cyan-500/60 focus:outline-none';

  return (
    <div className="space-y-5 animate-view">
      <div className="studio-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[var(--studio-text)]">جناح الإبداع والذكاء المتقدم (Thumbnails · Batch · OCR · تفاوض)</h2>
          <p className="text-xs text-[var(--studio-muted)]">
            أدوات بمستوى وكالات عالمية: أغلفة ريلز/يوتيوب مع معاينة إنستغرام، توحيد صور المنتجات دفعة واحدة، قراءة الفواتير بالكاميرا، ومساعد التفاوض الذكي.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              { id: 'thumbnail', label: 'استوديو أغلفة الريلز', icon: Sparkles },
              { id: 'batch-photo', label: 'توحيد صور المنتجات', icon: Layers },
              { id: 'ocr', label: 'قارئ الفواتير OCR', icon: Camera },
              { id: 'negotiation', label: 'مساعد التفاوض والخصم', icon: Handshake },
            ] as { id: SuiteTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'border-violet-500/60 bg-gradient-to-l from-violet-600 to-blue-600 text-white shadow-lg'
                    : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: THUMBNAIL STUDIO */}
      {tab === 'thumbnail' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-4 space-y-3 lg:col-span-5">
            <input value={thHeadline} onChange={(e) => setThHeadline(e.target.value)} placeholder="العنوان العريض..." className={inputCls} />
            <input value={thSub} onChange={(e) => setThSub(e.target.value)} placeholder="النص الفرعي..." className={inputCls} />
            <input value={thBadge} onChange={(e) => setThBadge(e.target.value)} placeholder="شارة (مثال: عرض خاص)" className={inputCls} />
            <select value={thProductUrl} onChange={(e) => setThProductUrl(e.target.value)} className={inputCls}>
              {db.productLibrary.map((p) => (
                <option key={p.id} value={p.imageUrl}>{p.nameAr} — {p.brand}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              {(['9:16', '16:9'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setThRatio(r)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    thRatio === r
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-muted)]'
                  }`}
                >
                  {r === '9:16' ? '9:16 Reels / TikTok' : '16:9 YouTube'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THUMB_PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setThPaletteId(p.id)}
                  className={`rounded-xl border px-3 py-2 text-[11px] font-bold flex items-center gap-2 ${
                    thPaletteId === p.id ? 'border-white text-white' : 'border-[var(--studio-border)] text-[var(--studio-muted)]'
                  }`}
                  style={{ background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})` }}
                >
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: p.accent }} />
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!thPreviewUrl) return;
                const a = document.createElement('a');
                a.href = thPreviewUrl;
                a.download = `Jannah_Thumbnail_${thRatio.replace(':', 'x')}.png`;
                a.click();
                onNotify('تم تنزيل صورة الغلاف بدقة عالية PNG!', 'success');
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-cyan-600 to-blue-600 py-2.5 text-xs font-black text-white"
            >
              <Download className="h-4 w-4" /> تنزيل الغلاف PNG
            </button>
          </div>

          <div className="studio-panel rounded-2xl p-4 space-y-4 lg:col-span-7 flex flex-col items-center">
            <canvas ref={thumbCanvasRef} className="max-h-[430px] w-auto max-w-full rounded-xl shadow-2xl border border-[var(--studio-border)]" />
            {thPreviewUrl && (
              <div className="w-full space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--studio-muted)]">معاينة شكل الغلاف داخل شبكة إنستغرام:</div>
                <div className="grid grid-cols-3 gap-1.5 max-w-xs mx-auto rounded-xl bg-black/50 p-2">
                  <div className="aspect-[3/4] rounded bg-slate-800" />
                  <img src={thPreviewUrl} alt="IG Grid Preview" className="aspect-[3/4] w-full object-cover rounded ring-2 ring-cyan-400" />
                  <div className="aspect-[3/4] rounded bg-slate-800" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BATCH PHOTO UNIFIER */}
      {tab === 'batch-photo' && (
        <div className="studio-panel rounded-2xl p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-xs text-[var(--studio-muted)] space-y-1">
              <span>خلفية الاستوديو</span>
              <select value={batchBg} onChange={(e) => setBatchBg(e.target.value as 'white' | 'dark' | 'gradient')} className={inputCls}>
                <option value="white">أبيض استوديو نظيف (للكتالوج)</option>
                <option value="dark">أسود كربوني فاخر</option>
                <option value="gradient">تدرج أزرق ملكي</option>
              </select>
            </label>
            <label className="text-xs text-[var(--studio-muted)] space-y-1">
              <span>المقاس الموحّد</span>
              <select value={batchRatio} onChange={(e) => setBatchRatio(e.target.value as '1:1' | '4:5' | '16:9')} className={inputCls}>
                <option value="1:1">1:1 مربع (إنستغرام / كتالوج)</option>
                <option value="4:5">4:5 طولي (بوست احترافي)</option>
                <option value="16:9">16:9 عرضي (يوتيوب / بانر)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-bold text-[var(--studio-text)]">
              <input type="checkbox" checked={batchWatermark} onChange={(e) => setBatchWatermark(e.target.checked)} className="accent-cyan-400 h-4 w-4" />
              <span>إضافة شعار الشركة بالزاوية</span>
            </label>
          </div>

          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-8 cursor-pointer hover:border-cyan-400 transition">
            <Upload className="h-7 w-7 text-cyan-400" />
            <span className="text-xs font-bold text-[var(--studio-text)]">اختر عدة صور للمنتجات دفعة واحدة</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files || []).slice(0, 20);
                Promise.all(
                  list.map(
                    (f) =>
                      new Promise<{ name: string; url: string }>((res) => {
                        const r = new FileReader();
                        r.onload = () => res({ name: f.name, url: String(r.result || '') });
                        r.readAsDataURL(f);
                      })
                  )
                ).then(setBatchFiles);
              }}
            />
          </label>

          {batchFiles.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {batchFiles.map((f, i) => (
                  <img key={i} src={f.url} alt={f.name} className="h-20 w-full object-contain rounded-lg border border-[var(--studio-border)] bg-white p-1" />
                ))}
              </div>
              <button
                type="button"
                disabled={batchProcessing}
                onClick={() => void handleBatchProcess()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {batchProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                <span>معالجة وتصدير {batchFiles.length} صور موحدة</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INVOICE / ORDER OCR */}
      {tab === 'ocr' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-5">
            <h3 className="text-sm font-black text-[var(--studio-text)]">التقط أو ارفع صورة فاتورة أو ورقة طلب</h3>
            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-6 cursor-pointer hover:border-cyan-400">
              <Camera className="h-7 w-7 text-cyan-400" />
              <span className="text-xs font-bold text-[var(--studio-text)]">رفع صورة / فتح الكاميرا</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setOcrMime(file.type || 'image/jpeg');
                  const r = new FileReader();
                  r.onload = () => setOcrImage(String(r.result || ''));
                  r.readAsDataURL(file);
                }}
              />
            </label>
            {ocrImage && <img src={ocrImage} alt="OCR input" className="max-h-56 mx-auto rounded-xl border border-[var(--studio-border)]" />}
            <button
              type="button"
              disabled={ocrLoading || !ocrImage}
              onClick={() => void handleRunOcr()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 text-xs font-black text-white disabled:opacity-50"
            >
              {ocrLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>تحليل وقراءة البيانات بالذكاء</span>
            </button>
          </div>

          <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-7">
            <h3 className="text-sm font-black text-[var(--studio-text)]">البنود المستخرجة (قابلة للتعديل)</h3>
            {ocrResult.length === 0 ? (
              <p className="text-xs text-[var(--studio-muted)] py-8 text-center">ارفع صورة ثم اضغط تحليل لتحويلها لبنود جاهزة لعرض السعر.</p>
            ) : (
              <>
                {ocrResult.map((it, idx) => (
                  <div key={idx} className="grid sm:grid-cols-2 gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3">
                    <input value={it.nameAr} onChange={(e) => setOcrResult((p) => p.map((x, i) => (i === idx ? { ...x, nameAr: e.target.value } : x)))} placeholder="الاسم" className={inputCls} />
                    <input value={it.brand} onChange={(e) => setOcrResult((p) => p.map((x, i) => (i === idx ? { ...x, brand: e.target.value } : x)))} placeholder="الوكالة" className={inputCls} />
                    <input value={it.specs} onChange={(e) => setOcrResult((p) => p.map((x, i) => (i === idx ? { ...x, specs: e.target.value } : x)))} placeholder="المواصفات" className={`${inputCls} sm:col-span-2`} />
                    <input type="number" min={1} value={it.qty} onChange={(e) => setOcrResult((p) => p.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) || 1 } : x)))} placeholder="الكمية" className={`${inputCls} font-mono-tech`} />
                    <input type="number" min={0} value={it.priceUsd} onChange={(e) => setOcrResult((p) => p.map((x, i) => (i === idx ? { ...x, priceUsd: Number(e.target.value) || 0 } : x)))} placeholder="السعر ($)" className={`${inputCls} font-mono-tech`} />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const newDoc: QuotationProDoc = {
                      id: `doc-${Date.now()}`,
                      docType: 'quotation',
                      status: 'draft',
                      quoteNumber: `QT-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
                      issueDate: new Date().toISOString().slice(0, 10),
                      expiryDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                      customerName: 'عميل (OCR)',
                      customerCompany: '',
                      customerPhone: '',
                      customerAddress: 'بغداد',
                      currency: db.settings.currency,
                      exchangeRate: db.settings.exchangeRate,
                      template: 'corporate-blue',
                      items: ocrResult.map((it, i) => ({
                        id: `ocr-${Date.now()}-${i}`,
                        nameAr: it.nameAr,
                        nameEn: it.nameAr,
                        brand: it.brand,
                        specs: it.specs,
                        quantity: it.qty,
                        unitPriceUsd: it.priceUsd,
                      })),
                      discountUsd: 0,
                      transportUsd: 0,
                      taxPercent: 0,
                      termsAr: 'الأسعار تشمل الفحص والتشغيل الفعلي قبل التسليم.',
                      termsEn: 'Prices include workshop testing.',
                      signatoryName: db.settings.companyNameAr,
                      showStamp: true,
                      showQr: true,
                      showBannerHeader: true,
                      createdAt: new Date().toISOString(),
                    };
                    onUpdateDb((prev) => ({ ...prev, quotations: [newDoc, ...prev.quotations].slice(0, 60) }));
                    onNotify('تم إنشاء عرض سعر من الصورة المستخرجة!', 'success');
                    onNavigate('quotations');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-black text-white"
                >
                  <FilePlus2 className="h-4 w-4" /> إرسال لعرض السعر
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: NEGOTIATION ASSISTANT */}
      {tab === 'negotiation' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-4">
            <h3 className="text-sm font-black text-[var(--studio-text)]">بيانات التفاوض</h3>
            <label className="block text-xs text-[var(--studio-muted)] space-y-1">
              <span>قيمة الطلب الكلية ($)</span>
              <input type="number" min={1} value={negTotalUsd} onChange={(e) => setNegTotalUsd(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
            </label>
            <label className="block text-xs text-[var(--studio-muted)] space-y-1">
              <span>الخصم الذي طلبه الزبون (%)</span>
              <input type="number" min={1} max={50} value={negDiscPct} onChange={(e) => setNegDiscPct(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNegTone('iraqi')}
                className={`rounded-xl border py-2 text-xs font-bold ${negTone === 'iraqi' ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300' : 'border-[var(--studio-border)] text-[var(--studio-muted)]'}`}
              >
                لهجة عراقية ودودة
              </button>
              <button
                type="button"
                onClick={() => setNegTone('formal')}
                className={`rounded-xl border py-2 text-xs font-bold ${negTone === 'formal' ? 'border-blue-400 bg-blue-500/20 text-blue-300' : 'border-[var(--studio-border)] text-[var(--studio-muted)]'}`}
              >
                فصحى رسمية للشركات
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {negotiationReplies.map((rep, i) => (
              <div key={i} className="studio-panel rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-cyan-400">{rep.title}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(rep.text);
                        onNotify('تم نسخ الرد!', 'success');
                      }}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--studio-text)]"
                    >
                      نسخ
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(rep.text)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white"
                    >
                      <MessageCircle className="h-3 w-3" /> واتساب
                    </a>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[var(--studio-text)]">{rep.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
