import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cable, Compass, FilePlus2, Film, Gauge, Send, Zap } from 'lucide-react';
import { findBrandLogoUrl } from '../../data/studioDefaults';
import type { ProductMediaItem, StudioDatabase } from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onSendToEditor: (product: ProductMediaItem) => void;
  onSendToQuotation: (product: ProductMediaItem) => void;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

type UseCase = 'house' | 'building' | 'well' | 'fire' | 'factory' | 'oil';
type PhaseMode = '1ph' | '3ph';

const USE_CASES: {
  id: UseCase;
  label: string;
  categoryMatch: string;
  defaultHead: number;
  defaultFlow: number;
  efficiency: number;
  advice: string;
}[] = [
  {
    id: 'house',
    label: 'منزل أو خزان أرضي',
    categoryMatch: 'طرد مركزي',
    defaultHead: 18,
    defaultFlow: 6,
    efficiency: 0.58,
    advice: 'يُنصح بمضخة طرد مركزي هادئة بقدرة مناسبة لارتفاع الطوابق مع فحص ضغط قبل التسليم.',
  },
  {
    id: 'building',
    label: 'عمارة / مجمع سكني',
    categoryMatch: 'طرد مركزي',
    defaultHead: 38,
    defaultFlow: 20,
    efficiency: 0.68,
    advice: 'يُنصح بمجموعة ضخ طرد مركزي أو بوستر بضمان الفحص والتشغيل بالورشة.',
  },
  {
    id: 'well',
    label: 'بئر / سحب عميق',
    categoryMatch: 'غاطسة',
    defaultHead: 65,
    defaultFlow: 18,
    efficiency: 0.65,
    advice: 'المضخات الغاطسة الستانلس ستيل هي الأفضل للآبار والتصريف والعمل المستمر.',
  },
  {
    id: 'fire',
    label: 'منظومة إطفاء حريق',
    categoryMatch: 'الحريق',
    defaultHead: 80,
    defaultFlow: 60,
    efficiency: 0.72,
    advice: 'تحتاج منظومة حريق متكاملة (مضخة رئيسية + جوكي + لوحة تحكم) معتمدة ومفحوصة.',
  },
  {
    id: 'factory',
    label: 'ورشة أو معمل صناعي',
    categoryMatch: 'ماطورات',
    defaultHead: 45,
    defaultFlow: 40,
    efficiency: 0.72,
    advice: 'الماطورات الكهربائية الصناعية بملف نحاسي ثابت تتحمل التشغيل الطويل والجهد الثقيل.',
  },
  {
    id: 'oil',
    label: 'ضخ دهن أو زفت ثقيل',
    categoryMatch: 'الدهن',
    defaultHead: 25,
    defaultFlow: 12,
    efficiency: 0.5,
    advice: 'يُنصح بمضخات الدهن والزفت المخصصة للسوائل اللزجة ودرجات الحرارة العالية.',
  },
];

function suggestCableMm2(amps: number, distanceM: number): number {
  const factor = distanceM > 40 ? 1.5 : distanceM > 20 ? 1.2 : 1;
  const eff = amps * factor;
  if (eff <= 16) return 2.5;
  if (eff <= 25) return 4;
  if (eff <= 36) return 6;
  if (eff <= 50) return 10;
  if (eff <= 70) return 16;
  if (eff <= 95) return 25;
  if (eff <= 125) return 35;
  return 50;
}

export function PumpSelectorView({ db, onSendToEditor, onSendToQuotation, onNotify }: Props) {
  const [useCase, setUseCase] = useState<UseCase>('building');
  const [headM, setHeadM] = useState<number>(38);
  const [flowM3h, setFlowM3h] = useState<number>(20);
  const [phase, setPhase] = useState<PhaseMode>('3ph');
  const [cableDistM, setCableDistM] = useState<number>(25);
  const [customerPhone, setCustomerPhone] = useState('');

  const activeCase = USE_CASES.find((u) => u.id === useCase) || USE_CASES[0];

  const handleSelectCase = (u: (typeof USE_CASES)[number]) => {
    setUseCase(u.id);
    setHeadM(u.defaultHead);
    setFlowM3h(u.defaultFlow);
  };

  // Real hydraulic + electrical sizing math
  const eng = useMemo(() => {
    const rho = useCase === 'oil' ? 920 : 1000;
    const g = 9.81;
    const qM3s = flowM3h / 3600;
    const hydraulicKw = (rho * g * qM3s * headM) / 1000;
    const shaftKw = hydraulicKw / activeCase.efficiency;
    const motorKw = Math.max(0.55, shaftKw * 1.15); // 15% safety margin
    const motorHp = motorKw * 1.34102;
    const voltage = phase === '3ph' ? 380 : 220;
    const pf = 0.82;
    const runningAmps =
      phase === '3ph' ? (motorKw * 1000) / (Math.sqrt(3) * voltage * pf) : (motorKw * 1000) / (voltage * pf);
    const breakerAmps = Math.ceil((runningAmps * 1.35) / 5) * 5;
    const cableMm2 = suggestCableMm2(runningAmps, cableDistM);
    const generatorKva = Math.ceil((motorKw * 2.5) / 5) * 5; // accounts for motor starting surge

    // Generate realistic centrifugal H-Q performance curve centered on the operating point
    const hMax = Math.round(headM * 1.28);
    const qMax = Math.max(10, Math.round(flowM3h * 1.6));
    const curve = Array.from({ length: 9 }, (_, i) => {
      const q = Math.round((qMax / 8) * i);
      const ratio = q / Math.max(1, flowM3h);
      const h = Math.max(0, Number((hMax - (hMax - headM) * Math.pow(ratio, 1.85)).toFixed(1)));
      const eff = Math.max(
        18,
        Math.round(activeCase.efficiency * 100 * Math.max(0.25, 1 - 0.55 * Math.pow(ratio - 1, 2)))
      );
      return { flow: q, head: h, efficiency: eff };
    });

    return {
      motorKw,
      motorHp,
      runningAmps,
      breakerAmps: Math.max(10, breakerAmps),
      cableMm2,
      generatorKva: Math.max(5, generatorKva),
      curve,
    };
  }, [useCase, headM, flowM3h, phase, cableDistM, activeCase.efficiency]);

  const recommendations = useMemo(() => {
    const matched = db.productLibrary.filter(
      (p) => p.category.includes(activeCase.categoryMatch) || p.nameAr.includes(activeCase.categoryMatch)
    );
    return matched.length > 0 ? matched : db.productLibrary.slice(0, 4);
  }, [activeCase.categoryMatch, db.productLibrary]);

  const waHref = useMemo(() => {
    const summaryText = [
      `توصية هندسية — ${db.settings.companyNameAr}`,
      `الاستخدام: ${activeCase.label}`,
      `الارتفاع (Head): ${headM} متر | التصريف (Flow): ${flowM3h} م³/ساعة`,
      `القدرة التقديرية للماطور: ${eng.motorKw.toFixed(1)} kW (${eng.motorHp.toFixed(1)} HP)`,
      `النظام الكهربائي: ${phase === '3ph' ? '3 فاز (380V)' : '1 فاز (220V)'}`,
      `القاطع المقترح: ${eng.breakerAmps}A | الكيبل (${cableDistM}م): ${eng.cableMm2} mm² | مولد احتياطي: ${eng.generatorKva} kVA`,
      '',
      `الترشيح الأول: ${recommendations[0]?.nameAr || 'مضخة مناسبة'} (${recommendations[0]?.brand || 'أصلي'})`,
      `فحص وتشغيل مضمون قبل التسليم · توصيل مجاني داخل بغداد`,
      `هاتف/واتساب: ${db.settings.phone}`,
    ].join('\n');
    const clean = customerPhone.replace(/\D/g, '').replace(/^0/, '964') || db.settings.whatsapp;
    return `https://wa.me/${clean}?text=${encodeURIComponent(summaryText)}`;
  }, [
    db.settings.companyNameAr,
    db.settings.phone,
    db.settings.whatsapp,
    activeCase.label,
    headM,
    flowM3h,
    eng,
    phase,
    cableDistM,
    recommendations,
    customerPhone,
  ]);

  return (
    <div className="space-y-6">
      <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 text-white shadow-lg shrink-0">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-[var(--studio-text)]">
              الحاسبة الهندسية ومنحنى أداء المضخة (Pump Curve & Electrical Sizing)
            </h2>
            <p className="text-xs text-[var(--studio-muted)]">
              احسب الارتفاع والتصريف والقدرة (kW/HP) والقاطع والكيبل والمولد، وأرسل التوصية الفنية مباشرة عبر واتساب.
            </p>
          </div>
        </div>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onNotify('تم تجهيز التوصية الهندسية لواتساب.', 'success')}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 whitespace-nowrap"
        >
          <Send className="h-3.5 w-3.5" /> إرسال الورقة الهندسية واتساب
        </a>
      </div>

      {/* Live Engineering Readout Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="studio-panel rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--studio-muted)]">
            <span>القدرة المطلوبة للماطور</span>
            <Gauge className="h-4 w-4 text-blue-500" />
          </div>
          <div className="font-mono-tech text-xl font-black text-[var(--studio-text)] tabular-nums">
            {eng.motorKw.toFixed(1)} kW
          </div>
          <div className="font-mono-tech text-[11px] text-blue-500 tabular-nums">
            ≈ {eng.motorHp.toFixed(1)} HP (مع هامش أمان 15%)
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--studio-muted)]">
            <span>القاطع الكهربائي (Breaker)</span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <div className="font-mono-tech text-xl font-black text-amber-500 tabular-nums">
            {eng.breakerAmps} A
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--studio-muted)] tabular-nums">
            تيار التشغيل ≈ {eng.runningAmps.toFixed(1)} A ({phase === '3ph' ? '380V' : '220V'})
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--studio-muted)]">
            <span>مقاس الكيبل المقترح</span>
            <Cable className="h-4 w-4 text-cyan-500" />
          </div>
          <div className="font-mono-tech text-xl font-black text-cyan-500 tabular-nums">
            {eng.cableMm2} mm²
          </div>
          <div className="text-[11px] text-[var(--studio-muted)] font-mono-tech tabular-nums">
            لمسافة {cableDistM} متر تقريباً
          </div>
        </div>

        <div className="studio-panel rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--studio-muted)]">
            <span>المولد الاحتياطي (Generator)</span>
            <Zap className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="font-mono-tech text-xl font-black text-emerald-500 tabular-nums">
            {eng.generatorKva} kVA
          </div>
          <div className="text-[11px] text-[var(--studio-muted)]">يشمل معامل بدء التشغيل (Inrush)</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Controls */}
        <div className="studio-panel rounded-2xl p-5 space-y-4 lg:col-span-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--studio-muted)]">نوع الاستخدام المطلوب</label>
            <div className="grid grid-cols-2 gap-2">
              {USE_CASES.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectCase(u)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold text-start transition ${
                    useCase === u.id
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-text)]'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between font-bold text-[var(--studio-muted)]">
              <span>الارتفاع الكلي (Head)</span>
              <span className="font-mono-tech text-blue-500 tabular-nums">{headM} م</span>
            </div>
            <input
              type="range"
              min={5}
              max={150}
              value={headM}
              onChange={(e) => setHeadM(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between font-bold text-[var(--studio-muted)]">
              <span>التصريف المطلوب (Flow)</span>
              <span className="font-mono-tech text-emerald-500 tabular-nums">{flowM3h} م³/ساعة</span>
            </div>
            <input
              type="range"
              min={2}
              max={120}
              value={flowM3h}
              onChange={(e) => setFlowM3h(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-[var(--studio-muted)]">التغذية الكهربائية</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--studio-bg)] p-1 border border-[var(--studio-border)]">
                <button
                  type="button"
                  onClick={() => setPhase('1ph')}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                    phase === '1ph' ? 'bg-blue-600 text-white' : 'text-[var(--studio-muted)]'
                  }`}
                >
                  220V (1Φ)
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('3ph')}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                    phase === '3ph' ? 'bg-blue-600 text-white' : 'text-[var(--studio-muted)]'
                  }`}
                >
                  380V (3Φ)
                </button>
              </div>
            </div>

            <label className="space-y-1 text-[11px] font-bold text-[var(--studio-muted)]">
              <span>مسافة الكيبل: <strong className="font-mono-tech text-cyan-500">{cableDistM}م</strong></span>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={cableDistM}
                onChange={(e) => setCableDistM(Number(e.target.value))}
                className="w-full accent-cyan-500 mt-2"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs text-[var(--studio-muted)]">
            <span>رقم واتساب الزبون (اختياري)</span>
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              dir="ltr"
              placeholder="0770xxxxxxx"
              className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 font-mono-tech text-[var(--studio-text)]"
            />
          </label>

          <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
            تنبيه هندسي: الحسابات تقديرية لتسريع الاختيار الأولي؛ يرجى تأكيد الكيرف الفعلي للوكالة ومقاسات الأنابيب مع مهندس الورشة قبل التجهيز النهائي.
          </p>
        </div>

        {/* Interactive Pump Curve Chart + Recommendations */}
        <div className="space-y-5 lg:col-span-7">
          <div className="studio-panel rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[var(--studio-text)]">
                منحنى أداء المضخة (H-Q Pump Curve) ونقطة العمل المثلى (BEP)
              </h3>
              <span className="font-mono-tech text-[11px] font-bold text-emerald-500 tabular-nums">
                BEP: {flowM3h} m³/h @ {headM} m
              </span>
            </div>
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={eng.curve} margin={{ top: 10, right: 16, left: -8, bottom: 8 }}>
                  <defs>
                    <linearGradient id="pumpHeadGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis
                    dataKey="flow"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{ value: 'Flow (m³/h)', position: 'insideBottom', offset: -4, fill: '#94a3b8', fontSize: 11 }}
                  />
                  <YAxis
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{ value: 'Head (m)', angle: -90, position: 'insideLeft', offset: 18, fill: '#94a3b8', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(59,130,246,0.4)',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="head"
                    name="الارتفاع (م)"
                    stroke="#2563eb"
                    strokeWidth={3}
                    fill="url(#pumpHeadGrad)"
                  />
                  <ReferenceDot x={flowM3h} y={headM} r={6} fill="#10b981" stroke="#fff" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-black text-[var(--studio-text)]">
              المنتجات المرشحة من مكتبتك ({recommendations.length})
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {recommendations.map((p) => {
                const logo = p.brandLogoUrl || findBrandLogoUrl(p.brand);
                return (
                  <div key={p.id} className="studio-panel rounded-2xl overflow-hidden flex flex-col">
                    <div className="relative h-40 bg-white p-3 flex items-center justify-center">
                      <img src={p.imageUrl} alt={p.nameAr} className="max-h-full max-w-full object-contain" />
                      {logo && (
                        <div className="absolute top-2 end-2 rounded-lg border border-slate-200 bg-white px-1.5 py-1 shadow-xs">
                          <img src={logo} alt={p.brand} className="h-5 max-w-[56px] object-contain" />
                        </div>
                      )}
                    </div>
                    <div className="p-4 space-y-2 flex-1 flex flex-col">
                      <h3 className="text-sm font-black text-[var(--studio-text)]">{p.nameAr}</h3>
                      <div className="text-[11px] font-bold text-blue-500">
                        {p.brand} · {p.category}
                      </div>
                      <p className="text-[11px] text-[var(--studio-muted)] leading-relaxed">{p.specs}</p>
                      <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => onSendToQuotation(p)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2 text-[11px] font-bold text-white hover:bg-emerald-500"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" /> عرض سعر
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendToEditor(p)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 py-2 text-[11px] font-bold text-white hover:bg-blue-500"
                        >
                          <Film className="h-3.5 w-3.5" /> للفيديو
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
