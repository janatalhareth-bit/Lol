import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Calculator,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  PackagePlus,
  Plus,
  Printer,
  QrCode,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import type { PurchaseOrder, StudioDatabase, SupplierRecord } from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb: React.Dispatch<React.SetStateAction<StudioDatabase>>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SupplyTab = 'suppliers' | 'labels' | 'landed-cost';

export function SupplyHubView({ db, onUpdateDb, onNotify }: Props) {
  const [tab, setTab] = useState<SupplyTab>('suppliers');

  // Supplier draft
  const [sName, setSName] = useState('');
  const [sCity, setSCity] = useState('تركيا / إسطنبول');
  const [sPhone, setSPhone] = useState('');
  const [sBrands, setSBrands] = useState('');

  // PO draft
  const [poSupplier, setPoSupplier] = useState('');
  const [poPhone, setPoPhone] = useState('');
  const [poItemId, setPoItemId] = useState('');
  const [poQty, setPoQty] = useState(5);
  const [poCost, setPoCost] = useState(120);
  const [poNotes, setPoNotes] = useState('');

  // QR label printer
  const [labelSelectedIds, setLabelSelectedIds] = useState<string[]>(() =>
    db.productLibrary.slice(0, 6).map((p) => p.id)
  );
  const [labelQrs, setLabelQrs] = useState<Record<string, string>>({});

  // Landed cost calculator
  const [lcName, setLcName] = useState('مضخة طرد مركزي صناعية');
  const [lcBrand, setLcBrand] = useState('TURKSAN POMPA');
  const [lcQty, setLcQty] = useState(20);
  const [lcFactoryUnitUsd, setLcFactoryUnitUsd] = useState(140);
  const [lcFreightTotalUsd, setLcFreightTotalUsd] = useState(480);
  const [lcCustomsPct, setLcCustomsPct] = useState(7.5);
  const [lcHandlingUsd, setLcHandlingUsd] = useState(120);
  const [lcMarginPct, setLcMarginPct] = useState(22);

  const suppliers = db.suppliers || [];
  const purchaseOrders = db.purchaseOrders || [];

  const landedMetrics = useMemo(() => {
    const qty = Math.max(1, lcQty);
    const goodsTotal = qty * Math.max(0, lcFactoryUnitUsd);
    const customsUsd = (goodsTotal * Math.max(0, lcCustomsPct)) / 100;
    const totalLanded = goodsTotal + Math.max(0, lcFreightTotalUsd) + customsUsd + Math.max(0, lcHandlingUsd);
    const unitLandedUsd = totalLanded / qty;
    const suggestedPriceUsd = unitLandedUsd * (1 + Math.max(0, lcMarginPct) / 100);
    const unitProfitUsd = suggestedPriceUsd - unitLandedUsd;
    const totalProfitUsd = unitProfitUsd * qty;
    return { goodsTotal, customsUsd, totalLanded, unitLandedUsd, suggestedPriceUsd, unitProfitUsd, totalProfitUsd };
  }, [lcQty, lcFactoryUnitUsd, lcFreightTotalUsd, lcCustomsPct, lcHandlingUsd, lcMarginPct]);

  useEffect(() => {
    if (tab !== 'labels') return;
    let alive = true;
    const chosen = db.productLibrary.filter((p) => labelSelectedIds.includes(p.id)).slice(0, 24);
    Promise.all(
      chosen.map(async (p) => {
        const payload = `${p.sku || p.id} | ${p.nameAr} | ${p.brand} | $${p.unitPriceUsd || 0} | Qty:${p.stockQty ?? '-'}`;
        const url = await QRCode.toDataURL(payload, { width: 160, margin: 1 });
        return [p.id, url] as const;
      })
    ).then((pairs) => {
      if (!alive) return;
      const map: Record<string, string> = {};
      for (const [id, url] of pairs) map[id] = url;
      setLabelQrs(map);
    });
    return () => {
      alive = false;
    };
  }, [tab, labelSelectedIds, db.productLibrary]);

  const inputCls =
    'w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)] focus:border-cyan-500/60 focus:outline-none';

  const handleAddSupplier = () => {
    if (!sName.trim()) {
      onNotify('أدخل اسم المورد أو الوكالة.', 'error');
      return;
    }
    const sup: SupplierRecord = {
      id: `sup-${Date.now()}`,
      name: sName.trim(),
      countryOrCity: sCity.trim(),
      phone: sPhone.trim(),
      brands: sBrands.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({ ...prev, suppliers: [sup, ...(prev.suppliers || [])].slice(0, 100) }));
    setSName('');
    setSPhone('');
    setSBrands('');
    onNotify(`تم حفظ المورد «${sup.name}».`, 'success');
  };

  const handleCreatePo = () => {
    const prod = db.productLibrary.find((p) => p.id === poItemId) || db.productLibrary[0];
    if (!poSupplier.trim() || !prod) {
      onNotify('اختر أو اكتب اسم المورد والمنتج.', 'error');
      return;
    }
    const po: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber: `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
      supplierName: poSupplier.trim(),
      supplierPhone: poPhone.trim(),
      orderDate: new Date().toISOString().slice(0, 10),
      status: 'draft',
      items: [
        {
          productId: prod.id,
          nameAr: prod.nameAr,
          quantity: Math.max(1, Number(poQty) || 1),
          unitCostUsd: Math.max(0, Number(poCost) || 0),
        },
      ],
      notes: poNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({ ...prev, purchaseOrders: [po, ...(prev.purchaseOrders || [])].slice(0, 150) }));
    setPoNotes('');
    onNotify(`تم إنشاء أمر شراء رقم ${po.poNumber}.`, 'success');
  };

  const handleReceivePo = (po: PurchaseOrder) => {
    if (po.status === 'received') return;
    onUpdateDb((prev) => ({
      ...prev,
      purchaseOrders: (prev.purchaseOrders || []).map((x) =>
        x.id === po.id ? { ...x, status: 'received' } : x
      ),
      productLibrary: prev.productLibrary.map((p) => {
        const match = po.items.find((it) => it.productId === p.id || it.nameAr === p.nameAr);
        if (!match) return p;
        return {
          ...p,
          stockQty: (typeof p.stockQty === 'number' ? p.stockQty : 0) + match.quantity,
        };
      }),
    }));
    onNotify(`تم استلام أمر الشراء ${po.poNumber} وإضافة الكمية للمخزن تلقائياً!`, 'success');
  };

  return (
    <div className="space-y-5 animate-view">
      <div className="no-print studio-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[var(--studio-text)]">الموردين وأوامر الشراء وملصقات QR وحاسبة الاستيراد</h2>
          <p className="text-xs text-[var(--studio-muted)]">
            أدر وكالاتك ومورديك، اطلب بضاعة وأضفها تلقائياً للمخزن عند الاستلام، اطبع ملصقات QR للكراتين، واحسب الكلفة الواصلة للقطعة.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { id: 'suppliers', label: `الموردين وأوامر الشراء (${purchaseOrders.length})`, icon: ShoppingCart },
              { id: 'labels', label: 'ملصقات QR للرفوف والكراتين', icon: QrCode },
              { id: 'landed-cost', label: 'حاسبة الشحن والكمارك (Landed)', icon: Calculator },
            ] as { id: SupplyTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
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
                    ? 'border-emerald-500/60 bg-gradient-to-l from-emerald-600 to-teal-600 text-white shadow-lg'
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

      {/* TAB 1: SUPPLIERS & PO */}
      {tab === 'suppliers' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="space-y-4 lg:col-span-4">
            <div className="studio-panel rounded-2xl p-4 space-y-2.5">
              <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-emerald-400" /> إضافة مورد / وكالة
              </h3>
              <input value={sName} onChange={(e) => setSName(e.target.value)} placeholder="اسم المورد أو الشركة" className={inputCls} />
              <input value={sCity} onChange={(e) => setSCity(e.target.value)} placeholder="البلد / المدينة" className={inputCls} />
              <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} dir="ltr" placeholder="هاتف / واتساب" className={`${inputCls} font-mono-tech`} />
              <input value={sBrands} onChange={(e) => setSBrands(e.target.value)} placeholder="الوكالات (مثال: TURKSAN, HLEM)" className={inputCls} />
              <button type="button" onClick={handleAddSupplier} className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 text-xs font-black text-white">
                حفظ المورد
              </button>
              {suppliers.length > 0 && (
                <div className="pt-2 space-y-1.5 border-t border-[var(--studio-border)] max-h-40 overflow-y-auto">
                  {suppliers.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--studio-bg)]/70 px-2.5 py-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setPoSupplier(s.name);
                          setPoPhone(s.phone);
                        }}
                        className="truncate text-start hover:text-emerald-400"
                      >
                        <strong className="text-[var(--studio-text)]">{s.name}</strong>
                        <span className="ms-1 text-[var(--studio-muted)]">· {s.countryOrCity}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDb((prev) => ({
                            ...prev,
                            suppliers: (prev.suppliers || []).filter((x) => x.id !== s.id),
                          }))
                        }
                        className="text-rose-400 hover:text-rose-300"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="studio-panel rounded-2xl p-4 space-y-2.5">
              <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-1.5">
                <ClipboardList className="h-4 w-4 text-cyan-400" /> إصدار أمر شراء (PO)
              </h3>
              <input value={poSupplier} onChange={(e) => setPoSupplier(e.target.value)} placeholder="اسم المورد" className={inputCls} />
              <input value={poPhone} onChange={(e) => setPoPhone(e.target.value)} dir="ltr" placeholder="واتساب المورد" className={`${inputCls} font-mono-tech`} />
              <select value={poItemId} onChange={(e) => setPoItemId(e.target.value)} className={inputCls}>
                {db.productLibrary.map((p) => (
                  <option key={p.id} value={p.id}>{p.nameAr} — {p.brand}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10.5px] text-[var(--studio-muted)] space-y-1">
                  <span>الكمية</span>
                  <input type="number" min={1} value={poQty} onChange={(e) => setPoQty(Number(e.target.value) || 1)} className={`${inputCls} font-mono-tech`} />
                </label>
                <label className="text-[10.5px] text-[var(--studio-muted)] space-y-1">
                  <span>كلفة الوحدة ($)</span>
                  <input type="number" min={0} value={poCost} onChange={(e) => setPoCost(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
                </label>
              </div>
              <input value={poNotes} onChange={(e) => setPoNotes(e.target.value)} placeholder="ملاحظات الشحن أو الدفع..." className={inputCls} />
              <button type="button" onClick={handleCreatePo} className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-black text-white">
                إنشاء أمر الشراء
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {purchaseOrders.length === 0 ? (
              <div className="studio-panel rounded-2xl p-10 text-center text-xs text-[var(--studio-muted)]">
                لا توجد أوامر شراء مسجلة بعد. عند الضغط على «تم الاستلام» تُضاف الكمية للمخزن تلقائياً.
              </div>
            ) : (
              purchaseOrders.map((po) => {
                const total = po.items.reduce((a, it) => a + it.quantity * it.unitCostUsd, 0);
                const waDigits = (po.supplierPhone || '').replace(/\D/g, '');
                const waMsg = encodeURIComponent(
                  `طلب شراء رقم ${po.poNumber} من ${db.settings.companyNameAr}\n` +
                    po.items.map((it) => `• ${it.nameAr} × ${it.quantity} ($${it.unitCostUsd})`).join('\n') +
                    `\nالإجمالي: $${total.toFixed(2)}`
                );
                return (
                  <div key={po.id} className="studio-panel rounded-2xl p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-[var(--studio-text)]">
                          <span className="font-mono-tech text-cyan-400 me-2">{po.poNumber}</span>
                          {po.supplierName}
                        </div>
                        <div className="text-[11px] text-[var(--studio-muted)]">التاريخ: {po.orderDate} · الإجمالي: <strong className="text-emerald-400 font-mono-tech">${total.toFixed(2)}</strong></div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                          po.status === 'received'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {po.status === 'received' ? 'تم الاستلام وإضافة للمخزن ✓' : 'قيد الانتظار'}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--studio-muted)]">
                      {po.items.map((it, i) => (
                        <div key={i}>• {it.nameAr} — الكمية: <strong className="font-mono-tech text-[var(--studio-text)]">{it.quantity}</strong> (${it.unitCostUsd}/قطعة)</div>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {po.status !== 'received' && (
                        <button
                          type="button"
                          onClick={() => handleReceivePo(po)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> تم الاستلام (+للمخزن)
                        </button>
                      )}
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}?text=${waMsg}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-300"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> إرسال للمورد
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDb((prev) => ({
                            ...prev,
                            purchaseOrders: (prev.purchaseOrders || []).filter((x) => x.id !== po.id),
                          }))
                        }
                        className="ms-auto rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRINTABLE QR LABELS */}
      {tab === 'labels' && (
        <div className="space-y-4">
          <div className="no-print studio-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--studio-muted)]">
              اختر المنتجات لطباعة ملصقات QR للكراتين والرفوف ({labelSelectedIds.length} محدد):
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setLabelSelectedIds(db.productLibrary.map((p) => p.id))}
                className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-bold text-[var(--studio-text)]"
              >
                تحديد الكل
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-black text-white"
              >
                <Printer className="h-4 w-4" /> طباعة الملصقات (A4 / حراري)
              </button>
            </div>
          </div>

          <div className="no-print studio-panel rounded-2xl p-3 flex flex-wrap gap-1.5">
            {db.productLibrary.map((p) => {
              const selected = labelSelectedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setLabelSelectedIds((prev) =>
                      prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                    )
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    selected
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-muted)]'
                  }`}
                >
                  {p.nameAr}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
            {db.productLibrary
              .filter((p) => labelSelectedIds.includes(p.id))
              .map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border-2 border-dashed border-slate-400 bg-white text-slate-900 p-3 flex items-center gap-3"
                >
                  {labelQrs[p.id] && (
                    <img src={labelQrs[p.id]} alt={p.nameAr} className="h-20 w-20 shrink-0 border border-slate-200 rounded p-0.5" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[9.5px] font-black text-blue-800">{db.settings.companyNameAr}</div>
                    <div className="text-xs font-black leading-tight line-clamp-2">{p.nameAr}</div>
                    <div className="font-mono-tech text-[10px] text-slate-600">{p.sku || p.brand}</div>
                    <div className="font-mono-tech text-xs font-black text-emerald-700">
                      {typeof p.unitPriceUsd === 'number' && p.unitPriceUsd > 0 ? `$${p.unitPriceUsd}` : 'حسب الطلب'}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 3: LANDED COST CALCULATOR */}
      {tab === 'landed-cost' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-6">
            <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-2">
              <Truck className="h-4 w-4 text-cyan-400" /> بيانات الشحنة والاستيراد
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 text-xs text-[var(--studio-muted)] space-y-1">
                <span>اسم المنتج / الموديل</span>
                <input value={lcName} onChange={(e) => setLcName(e.target.value)} className={inputCls} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>الوكالة / البراند</span>
                <input value={lcBrand} onChange={(e) => setLcBrand(e.target.value)} className={inputCls} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>الكمية بالشحنة</span>
                <input type="number" min={1} value={lcQty} onChange={(e) => setLcQty(Number(e.target.value) || 1)} className={`${inputCls} font-mono-tech`} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>سعر المصنع للقطعة ($)</span>
                <input type="number" min={0} value={lcFactoryUnitUsd} onChange={(e) => setLcFactoryUnitUsd(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>أجور النقل والشحن الكلية ($)</span>
                <input type="number" min={0} value={lcFreightTotalUsd} onChange={(e) => setLcFreightTotalUsd(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>نسبة الكمارك (%)</span>
                <input type="number" min={0} step="0.5" value={lcCustomsPct} onChange={(e) => setLcCustomsPct(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
              </label>
              <label className="text-xs text-[var(--studio-muted)] space-y-1">
                <span>مصاريف تخليص وتفريغ ($)</span>
                <input type="number" min={0} value={lcHandlingUsd} onChange={(e) => setLcHandlingUsd(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
              </label>
              <label className="col-span-2 text-xs text-[var(--studio-muted)] space-y-1">
                <span>هامش الربح المطلوب (%)</span>
                <input type="range" min={5} max={80} value={lcMarginPct} onChange={(e) => setLcMarginPct(Number(e.target.value))} className="w-full accent-emerald-500" />
                <div className="font-mono-tech font-bold text-emerald-400 text-end">{lcMarginPct}%</div>
              </label>
            </div>
          </div>

          <div className="studio-panel rounded-2xl p-5 space-y-4 lg:col-span-6">
            <h3 className="text-sm font-black text-[var(--studio-text)]">نتائج الكلفة الواصلة والتسعير المقترح</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-3.5">
                <div className="text-[11px] text-[var(--studio-muted)]">كلفة القطعة الواصلة</div>
                <div className="font-mono-tech text-xl font-black text-cyan-400">${landedMetrics.unitLandedUsd.toFixed(2)}</div>
                <div className="text-[10.5px] text-[var(--studio-muted)]">
                  ≈ {Math.round(landedMetrics.unitLandedUsd * db.settings.exchangeRate).toLocaleString('en-US')} د.ع
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
                <div className="text-[11px] text-emerald-300">سعر البيع المقترح</div>
                <div className="font-mono-tech text-xl font-black text-emerald-400">${landedMetrics.suggestedPriceUsd.toFixed(2)}</div>
                <div className="text-[10.5px] text-emerald-200/80">
                  ≈ {Math.round(landedMetrics.suggestedPriceUsd * db.settings.exchangeRate).toLocaleString('en-US')} د.ع
                </div>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-3.5">
                <div className="text-[11px] text-[var(--studio-muted)]">الكمارك + الشحن + التفريغ</div>
                <div className="font-mono-tech text-base font-bold text-amber-400">
                  ${(landedMetrics.customsUsd + lcFreightTotalUsd + lcHandlingUsd).toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-3.5">
                <div className="text-[11px] text-[var(--studio-muted)]">صافي الربح المتوقع للشحنة</div>
                <div className="font-mono-tech text-base font-bold text-emerald-400">${landedMetrics.totalProfitUsd.toFixed(2)}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateDb((prev) => ({
                  ...prev,
                  productLibrary: [
                    {
                      id: `prod-${Date.now()}`,
                      nameAr: lcName.trim() || 'منتج مستورد',
                      nameEn: lcName.trim() || 'Imported Product',
                      brand: lcBrand.trim() || 'JANATI PUMP',
                      category: 'معدات صناعية',
                      specs: `مستورد — الكلفة الواصلة $${landedMetrics.unitLandedUsd.toFixed(2)}`,
                      suggestedAdHook: `${lcName} — وصول جديد لدى ${db.settings.companyNameAr}`,
                      englishVideoPrompt: `Studio product shot of ${lcBrand} industrial equipment`,
                      suggestedSubtitle: `${lcName} — أصلي ومفحوص`,
                      imageUrl: db.productLibrary[0]?.imageUrl || '',
                      stockQty: Math.max(1, lcQty),
                      minStockQty: 2,
                      unitPriceUsd: Number(landedMetrics.suggestedPriceUsd.toFixed(2)),
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.productLibrary,
                  ],
                }));
                onNotify('تمت إضافة المنتج لمكتبة المنتجات مع السعر والكمية المحسوبة!', 'success');
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-600 to-cyan-600 py-3 text-xs font-black text-white shadow-lg"
            >
              <PackagePlus className="h-4 w-4" /> حفظ المنتج بالمكتبة والمخزن بهذا السعر
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
