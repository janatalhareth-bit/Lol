import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  BookOpen,
  DollarSign,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Film,
  Laptop,
  Loader2,
  MessageCircle,
  PackagePlus,
  Palette,
  Printer,
  Scale,
  Send,
  Share2,
  TrendingUp,
  Upload,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { DEVELOPER_CREDIT, OFFICIAL_BRAND_LOGOS, STUDIO_ASSETS } from '../../data/studioDefaults';
import type {
  CustomerRecord,
  ProductMediaItem,
  QuotationProDoc,
  StudioDatabase,
  StudioSection,
} from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb?: (updater: (prev: StudioDatabase) => StudioDatabase) => void;
  onNavigate: (section: StudioSection) => void;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const CHART_COLORS = ['#2563eb', '#10b981', '#06b6d4', '#f59e0b', '#ef4444', '#8b5cf6'];

function calcDocTotalUsd(doc: QuotationProDoc): number {
  const sub = doc.items.reduce((acc, it) => acc + it.quantity * it.unitPriceUsd, 0);
  const afterDisc = Math.max(0, sub - (doc.discountUsd || 0));
  const tax = (afterDisc * (doc.taxPercent || 0)) / 100;
  return Math.max(0, afterDisc + tax + (doc.transportUsd || 0));
}

function calcDocPaidUsd(doc: QuotationProDoc): number {
  if (Array.isArray(doc.payments) && doc.payments.length > 0) {
    return doc.payments.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
  }
  if (typeof doc.paidAmountUsd === 'number' && doc.paidAmountUsd > 0) {
    return doc.paidAmountUsd;
  }
  return doc.status === 'paid' ? calcDocTotalUsd(doc) : 0;
}

export function downloadWindowsBatLauncher(onNotify: (text: string, type?: 'success' | 'error' | 'info') => void) {
  const url = window.location.origin;
  const batContent = `@echo off
chcp 65001 >nul
title JANNAH AI CREATIVE STUDIO — ULTRA
echo ====================================================
echo   JANNAH AI CREATIVE STUDIO - ULTRA
echo   JANAT AL-HARITH CO | 07713213240
echo   Developer: MUSTAFA SAAD @6g.r
echo ====================================================
echo.
set "APP_URL=${url}"

where msedge >nul 2>&1
if %errorlevel%==0 (
  start "" msedge --app="%APP_URL%" --window-size=1440,900
  exit /b
)
where chrome >nul 2>&1
if %errorlevel%==0 (
  start "" chrome --app="%APP_URL%" --window-size=1440,900
  exit /b
)
start "" "%APP_URL%"
exit /b
`;
  const blob = new Blob([batContent], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'START_JANNAH_STUDIO.bat';
  a.click();
  URL.revokeObjectURL(a.href);
  onNotify('تم تنزيل مشغّل سطح المكتب Windows 10/11 (START_JANNAH_STUDIO.bat)!', 'success');
}

export function StudioAnalyticsView({ db, onUpdateDb, onNavigate, onNotify }: Props) {
  const [sendingReport, setSendingReport] = useState(false);
  const productImportRef = useRef<HTMLInputElement>(null);
  const customerImportRef = useRef<HTMLInputElement>(null);

  const productsByBrand = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of db.productLibrary) {
      const key = p.brand || 'أخرى';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [db.productLibrary]);

  const socialByPlatform = useMemo(() => {
    const labels: Record<string, string> = {
      facebook: 'فيسبوك',
      instagram: 'إنستغرام',
      tiktok: 'تيك توك',
      youtube: 'يوتيوب',
      telegram: 'تليجرام',
    };
    const counts: Record<string, number> = { facebook: 0, instagram: 0, tiktok: 0, youtube: 0, telegram: 0 };
    for (const post of db.socialPosts) {
      counts[post.platform] = (counts[post.platform] || 0) + 1;
    }
    return Object.entries(counts).map(([k, value]) => ({ name: labels[k] || k, value }));
  }, [db.socialPosts]);

  const quoteStats = useMemo(() => {
    const counts: Record<string, number> = { draft: 0, sent: 0, approved: 0, paid: 0 };
    for (const q of db.quotations) {
      counts[q.status] = (counts[q.status] || 0) + 1;
    }
    return [
      { name: 'مسودة', value: counts.draft },
      { name: 'مُرسل', value: counts.sent },
      { name: 'معتمد', value: counts.approved },
      { name: 'مدفوع', value: counts.paid },
    ];
  }, [db.quotations]);

  const financials = useMemo(() => {
    let totalQuotedUsd = 0;
    let totalCollectedUsd = 0;
    let invoiceCount = 0;
    let overdueCount = 0;
    const customerTotals = new Map<string, { name: string; totalUsd: number; count: number }>();
    const productTotals = new Map<string, { name: string; qty: number; revenueUsd: number }>();

    for (const q of db.quotations) {
      const t = calcDocTotalUsd(q);
      const paid = Math.min(t, calcDocPaidUsd(q));
      totalQuotedUsd += t;
      totalCollectedUsd += paid;
      if (q.docType === 'invoice') invoiceCount += 1;
      if (q.status !== 'approved' && q.status !== 'paid') {
        const ageDays = (Date.now() - Date.parse(q.createdAt || q.issueDate)) / 86400000;
        if (ageDays >= 3) overdueCount += 1;
      }
      const key = (q.customerName || 'عميل غير محدد').trim();
      const prev = customerTotals.get(key) || { name: key, totalUsd: 0, count: 0 };
      customerTotals.set(key, { name: key, totalUsd: prev.totalUsd + t, count: prev.count + 1 });

      for (const it of q.items || []) {
        const pName = (it.nameAr || it.nameEn || '').trim();
        if (!pName) continue;
        const pPrev = productTotals.get(pName) || { name: pName, qty: 0, revenueUsd: 0 };
        const qNum = Number(it.quantity) || 0;
        productTotals.set(pName, {
          name: pName,
          qty: pPrev.qty + qNum,
          revenueUsd: pPrev.revenueUsd + qNum * (Number(it.unitPriceUsd) || 0),
        });
      }
    }

    const remainingUsd = Math.max(0, totalQuotedUsd - totalCollectedUsd);
    const collectionRate = totalQuotedUsd > 0 ? Math.round((totalCollectedUsd / totalQuotedUsd) * 100) : 0;
    const conversionRate = db.quotations.length > 0 ? Math.round((invoiceCount / db.quotations.length) * 100) : 0;
    const topCustomers = Array.from(customerTotals.values())
      .sort((a, b) => b.totalUsd - a.totalUsd)
      .slice(0, 5);
    const topProducts = Array.from(productTotals.values())
      .sort((a, b) => b.qty - a.qty || b.revenueUsd - a.revenueUsd)
      .slice(0, 5);

    return {
      totalQuotedUsd,
      totalCollectedUsd,
      remainingUsd,
      collectionRate,
      conversionRate,
      invoiceCount,
      overdueCount,
      topCustomers,
      topProducts,
    };
  }, [db.quotations]);

  const totalClips = useMemo(
    () => db.projects.reduce((acc, p) => acc + p.clips.length, 0),
    [db.projects]
  );

  const sendDailyTelegramReport = async () => {
    if (sendingReport) return;
    setSendingReport(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const lines = [
        `تقرير الأداء اليومي — ${db.settings.companyNameAr}`,
        `التاريخ: ${today}`,
        '',
        `• إجمالي العروض والفواتير: ${db.quotations.length} (منها ${financials.invoiceCount} فاتورة)`,
        `• إجمالي المبيعات والعروض: $${financials.totalQuotedUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} (${Math.round(financials.totalQuotedUsd * db.settings.exchangeRate).toLocaleString('en-US')} د.ع)`,
        `• المقبوض الفعلي: $${financials.totalCollectedUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} (${financials.collectionRate}%)`,
        `• المتبقي للتحصيل: $${financials.remainingUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
        `• عروض تحتاج متابعة (+3 أيام): ${financials.overdueCount}`,
        `• معدل التحويل لفواتير: ${financials.conversionRate}%`,
        `• المنتجات بالمكتبة: ${db.productLibrary.length} | مشاريع الفيديو: ${db.projects.length}`,
      ].join('\n');

      const res = await fetch('/api/publish/telegram-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: lines }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'تأكد من إعداد TELEGRAM_BOT_TOKEN وTELEGRAM_CHAT_ID في ملف .env.', 'error');
      } else {
        onNotify('تم إرسال التقرير المالي اليومي إلى قناة تليجرام بنجاح!', 'success');
      }
    } catch {
      onNotify('تعذر الاتصال بخدمة إرسال تليجرام.', 'error');
    } finally {
      setSendingReport(false);
    }
  };

  const handleImportProductsExcel = async (file: File | null) => {
    if (!file || !onUpdateDb) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      if (!rows.length) {
        onNotify('الملف فارغ أو لا يحتوي صفوف بيانات.', 'error');
        return;
      }
      const imported: ProductMediaItem[] = rows
        .map((r, idx): ProductMediaItem | null => {
          const nameAr = String(r['الاسم'] || r['nameAr'] || r['name'] || r['المنتج'] || '').trim();
          if (!nameAr) return null;
          const brand = String(r['الوكالة'] || r['البراند'] || r['brand'] || 'JANATI PUMP').trim();
          const category = String(r['الفئة'] || r['category'] || 'مضخات').trim();
          const specs = String(r['المواصفات'] || r['specs'] || 'أصلي مع ضمان الفحص والتشغيل').trim();
          const imageUrl = String(r['الصورة'] || r['imageUrl'] || STUDIO_ASSETS.centrifugal).trim();
          return {
            id: `prod-xl-${Date.now()}-${idx}`,
            nameAr,
            nameEn: String(r['nameEn'] || nameAr),
            brand,
            category,
            specs,
            suggestedAdHook: `${nameAr} متوفر الآن لدى شركة جنة الحارث مع فحص مضمون`,
            englishVideoPrompt: `Commercial studio shot of industrial water pump ${brand}, crisp lighting`,
            suggestedSubtitle: `${nameAr} — توصيل مجاني داخل بغداد`,
            imageUrl,
            createdAt: new Date().toISOString(),
          };
        })
        .filter((x): x is ProductMediaItem => Boolean(x));

      if (!imported.length) {
        onNotify('لم نجد عمود باسم (الاسم / المنتج / nameAr) داخل ملف Excel.', 'error');
        return;
      }
      onUpdateDb((prev) => ({
        ...prev,
        productLibrary: [...imported, ...prev.productLibrary].slice(0, 300),
        activityLog: [
          {
            id: `act-xlp-${Date.now()}`,
            action: `استيراد ${imported.length} منتج من ملف Excel (${file.name})`,
            section: 'dashboard' as const,
            timestamp: new Date().toISOString(),
          },
          ...(prev.activityLog || []),
        ].slice(0, 100),
      }));
      onNotify(`تم استيراد ${imported.length} منتج بنجاح إلى مكتبة المنتجات!`, 'success');
    } catch {
      onNotify('تعذر قراءة ملف Excel. تأكد من الصيغة .xlsx أو .csv.', 'error');
    }
  };

  const handleImportCustomersExcel = async (file: File | null) => {
    if (!file || !onUpdateDb) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const imported: CustomerRecord[] = rows
        .map((r, idx): CustomerRecord | null => {
          const name = String(r['الاسم'] || r['العميل'] || r['name'] || '').trim();
          if (!name) return null;
          return {
            id: `cust-xl-${Date.now()}-${idx}`,
            name,
            company: String(r['الشركة'] || r['company'] || '').trim() || undefined,
            phone: String(r['الهاتف'] || r['الواتساب'] || r['phone'] || '07700000000').trim(),
            address: String(r['العنوان'] || r['address'] || 'بغداد').trim(),
            notes: String(r['ملاحظات'] || r['notes'] || '').trim() || undefined,
            createdAt: new Date().toISOString(),
          };
        })
        .filter((x): x is CustomerRecord => Boolean(x));

      if (!imported.length) {
        onNotify('لم نجد عمود باسم (الاسم / العميل / name) داخل الملف.', 'error');
        return;
      }
      onUpdateDb((prev) => ({
        ...prev,
        customers: [...imported, ...prev.customers].slice(0, 500),
        activityLog: [
          {
            id: `act-xlc-${Date.now()}`,
            action: `استيراد ${imported.length} عميل من ملف Excel (${file.name})`,
            section: 'dashboard' as const,
            timestamp: new Date().toISOString(),
          },
          ...(prev.activityLog || []),
        ].slice(0, 100),
      }));
      onNotify(`تم استيراد ${imported.length} عميل بنجاح إلى سجل العملاء!`, 'success');
    } catch {
      onNotify('تعذر قراءة ملف Excel. تأكد من الصيغة .xlsx أو .csv.', 'error');
    }
  };

  const quickActions: { id: StudioSection; label: string; desc: string; icon: typeof Zap; color: string }[] = [
    { id: 'fast-templates', label: 'قالب فيديو سريع', desc: 'جاهز بأقل من ثانية', icon: Zap, color: 'text-amber-500' },
    { id: 'pump-selector', label: 'منحنى المضخة والكهرباء', desc: 'Pump Curve · قاطع · مولد', icon: TrendingUp, color: 'text-cyan-500' },
    { id: 'social-designer', label: 'مصمم بوست/ستوري', desc: '1:1 · 9:16 · غلاف', icon: Palette, color: 'text-pink-500' },
    { id: 'catalog', label: 'كتالوج الشركة PDF', desc: 'ملف A4 للزبائن', icon: BookOpen, color: 'text-blue-500' },
    { id: 'comparison', label: 'مقارنة منتجين VS', desc: 'صورة واتساب جاهزة', icon: Scale, color: 'text-teal-500' },
    { id: 'sales-replies', label: 'ردود المبيعات العراقية', desc: 'واتساب + ذكاء اصطناعي', icon: MessageCircle, color: 'text-emerald-500' },
  ];

  return (
    <div className="space-y-6">
      <input
        ref={productImportRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          void handleImportProductsExcel(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
      <input
        ref={customerImportRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          void handleImportCustomersExcel(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />

      {/* Executive Broadcast Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-500/25 bg-gradient-to-l from-[#0B1E3D] via-[#0B1222] to-[#062C22] p-6 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-white p-2 shadow-lg shrink-0">
              <img src={STUDIO_ASSETS.logoOfficial} alt="شعار جنة الحارث" className="h-14 w-14 object-contain" />
            </div>
            <div>
              <div className="font-mono-tech text-[11px] font-semibold text-emerald-300">
                {db.settings.companyNameEn} · {db.settings.phone}
              </div>
              <h2 className="mt-0.5 text-xl font-black">{db.settings.companyNameAr} — لوحة القيادة المالية والإنتاجية</h2>
              <p className="mt-0.5 text-xs text-slate-300">
                مبيعات · تحصيل · إنتاج فيديو · أتمتة تليجرام · تطوير {DEVELOPER_CREDIT.name} {DEVELOPER_CREDIT.handle}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => void sendDailyTelegramReport()}
              disabled={sendingReport}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500/20 border border-sky-400/40 px-3.5 py-2 text-xs font-bold text-sky-100 hover:bg-sky-500/35 transition whitespace-nowrap disabled:opacity-50"
            >
              {sendingReport ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>تقرير يومي تليجرام</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNotify('جاري فتح التقرير المالي للطباعة / PDF!', 'info');
                window.setTimeout(() => window.print(), 120);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 transition whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة التقرير PDF</span>
            </button>
            <button
              type="button"
              onClick={() => downloadWindowsBatLauncher(onNotify)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition whitespace-nowrap"
            >
              <Laptop className="h-4 w-4 text-emerald-300" />
              <span>مشغّل Windows</span>
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 6 Official Agency Logos */}
        <div className="mt-5 grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {OFFICIAL_BRAND_LOGOS.map((b) => (
            <div key={b.id} className="rounded-xl bg-white px-2 py-1.5 flex items-center justify-center">
              <img src={b.url} alt={b.name} className="h-8 w-full object-contain" />
            </div>
          ))}
        </div>
      </div>

      {/* Financial Executive KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="studio-panel rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--studio-muted)]">
            <span>إجمالي العروض والفواتير</span>
            <DollarSign className="h-4 w-4 text-blue-500" />
          </div>
          <div className="font-mono-tech text-2xl font-black text-[var(--studio-text)] tabular-nums">
            ${financials.totalQuotedUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--studio-muted)] tabular-nums">
            ≈ {Math.round(financials.totalQuotedUsd * db.settings.exchangeRate).toLocaleString('en-US')} د.ع
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--studio-muted)]">
            <span>المقبوض الفعلي (تحصيل)</span>
            <Wallet className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="font-mono-tech text-2xl font-black text-emerald-500 tabular-nums">
            ${financials.totalCollectedUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--studio-bg)]">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${financials.collectionRate}%` }} />
          </div>
          <div className="text-[11px] text-[var(--studio-muted)] font-mono-tech tabular-nums">
            نسبة التحصيل: {financials.collectionRate}%
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--studio-muted)]">
            <span>الرصيد المتبقي</span>
            <FileCheck2 className="h-4 w-4 text-amber-500" />
          </div>
          <div className="font-mono-tech text-2xl font-black text-amber-500 tabular-nums">
            ${financials.remainingUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[11px] text-[var(--studio-muted)]">
            {financials.overdueCount > 0 ? `${financials.overdueCount} عرض متأخر عن المتابعة` : 'لا توجد متابعات متأخرة'}
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--studio-muted)]">
            <span>معدل التحويل لفواتير</span>
            <TrendingUp className="h-4 w-4 text-cyan-500" />
          </div>
          <div className="font-mono-tech text-2xl font-black text-cyan-500 tabular-nums">
            {financials.conversionRate}%
          </div>
          <div className="text-[11px] text-[var(--studio-muted)] font-mono-tech tabular-nums">
            {financials.invoiceCount} فاتورة من {db.quotations.length} مستند
          </div>
        </div>
      </div>

      {/* Studio Operations KPI Strip + Excel Import Bar */}
      <div className="studio-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-blue-500" />
            <span className="text-[var(--studio-muted)]">مشاريع الفيديو:</span>
            <strong className="font-mono-tech tabular-nums text-[var(--studio-text)]">
              {db.projects.length} ({totalClips} مشهد)
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <PackagePlus className="h-4 w-4 text-emerald-500" />
            <span className="text-[var(--studio-muted)]">المنتجات:</span>
            <strong className="font-mono-tech tabular-nums text-[var(--studio-text)]">{db.productLibrary.length}</strong>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-cyan-500" />
            <span className="text-[var(--studio-muted)]">العملاء:</span>
            <strong className="font-mono-tech tabular-nums text-[var(--studio-text)]">{db.customers.length}</strong>
          </div>
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-amber-500" />
            <span className="text-[var(--studio-muted)]">المنشورات:</span>
            <strong className="font-mono-tech tabular-nums text-[var(--studio-text)]">{db.socialPosts.length}</strong>
          </div>
        </div>
        {onUpdateDb && (
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => productImportRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/40 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>استيراد منتجات Excel</span>
            </button>
            <button
              type="button"
              onClick={() => customerImportRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:border-blue-500/40 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>استيراد عملاء Excel</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Launchpad */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              type="button"
              onClick={() => onNavigate(act.id)}
              className="studio-panel rounded-2xl p-4 text-start flex items-center gap-3.5 hover:border-blue-500/50 transition"
            >
              <div className={`rounded-xl bg-[var(--studio-bg)] border border-[var(--studio-border)] p-3 ${act.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-[var(--studio-text)] truncate">{act.label}</div>
                <div className="text-[11px] text-[var(--studio-muted)] truncate">{act.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts + Top Customers */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--studio-text)]">
            <BarChart3 className="h-4 w-4 text-blue-500" />
            توزيع المنتجات حسب الوكالات المعتمدة
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productsByBrand} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(59,130,246,0.4)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" name="عدد المنتجات" radius={[8, 8, 0, 0]}>
                  {productsByBrand.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-[var(--studio-text)]">
            <FileCheck2 className="h-4 w-4 text-emerald-500" />
            حالة عروض الأسعار والفواتير
          </div>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={quoteStats.some((q) => q.value > 0) ? quoteStats : [{ name: 'لا توجد عروض بعد', value: 1 }]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {(quoteStats.some((q) => q.value > 0) ? quoteStats : [{ name: 'empty', value: 1 }]).map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(16,185,129,0.4)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {quoteStats.map((q, i) => (
              <div key={q.name} className="flex items-center justify-between border-b border-[var(--studio-border)] py-1">
                <span className="flex items-center gap-1.5 text-[var(--studio-muted)]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i] }} />
                  {q.name}
                </span>
                <span className="font-mono-tech font-bold tabular-nums text-[var(--studio-text)]">{q.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Social Chart + Top Customers Table */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-6">
          <div className="text-sm font-black text-[var(--studio-text)]">المنشورات المجدولة حسب المنصة</div>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={socialByPlatform} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(16,185,129,0.4)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" name="عدد المنشورات" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="text-sm font-black text-[var(--studio-text)]">أعلى العملاء قيمة</div>
            <button
              type="button"
              onClick={() => onNavigate('quotations')}
              className="text-[11px] font-bold text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              فتح عروض الأسعار
            </button>
          </div>
          {financials.topCustomers.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--studio-muted)]">
              ستظهر هنا قائمة أعلى العملاء فور حفظ أول عرض سعر أو فاتورة.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--studio-border)] text-[var(--studio-muted)]">
                    <th className="py-2 text-right font-semibold">العميل</th>
                    <th className="py-2 text-center font-semibold">المستندات</th>
                    <th className="py-2 text-left font-semibold">الإجمالي ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--studio-border)]">
                  {financials.topCustomers.map((c) => (
                    <tr key={c.name} className="hover:bg-[var(--studio-elevated)]/40">
                      <td className="py-2.5 font-semibold text-[var(--studio-text)] truncate max-w-[200px]">{c.name}</td>
                      <td className="py-2.5 text-center font-mono-tech tabular-nums text-[var(--studio-muted)]">{c.count}</td>
                      <td className="py-2.5 text-left font-mono-tech font-bold tabular-nums text-emerald-500">
                        ${c.totalUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Top-Selling Products Ranking */}
      {financials.topProducts.length > 0 && (
        <div className="studio-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black text-[var(--studio-text)]">أكثر المنتجات طلباً ومبيعاً في الفواتير</div>
            <button
              type="button"
              onClick={() => onNavigate('product-library')}
              className="text-[11px] font-bold text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              فتح مكتبة المنتجات
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {financials.topProducts.map((p, idx) => (
              <div
                key={p.name}
                className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--studio-muted)]">
                  <span className="font-mono-tech font-bold text-[var(--laser-2)]">#{idx + 1}</span>
                  <span className="font-mono-tech tabular-nums">{p.qty} وحدة</span>
                </div>
                <div className="text-xs font-bold text-[var(--studio-text)] truncate" title={p.name}>{p.name}</div>
                <div className="font-mono-tech text-[11px] font-bold text-emerald-500 tabular-nums">
                  ${p.revenueUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
