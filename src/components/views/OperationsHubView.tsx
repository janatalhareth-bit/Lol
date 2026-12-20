import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  FilePlus2,
  Loader2,
  MessageCircle,
  PackageCheck,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import { publishPublicCatalog } from '../../lib/firebase';
import type {
  DeliveryScheduleItem,
  ProductBundle,
  QuotationProDoc,
  StudioDatabase,
  StudioSection,
  WorkshopTicket,
} from '../../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb: React.Dispatch<React.SetStateAction<StudioDatabase>>;
  onNavigate: (section: StudioSection, payload?: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type HubTab = 'delivery' | 'workshop' | 'bundles' | 'qr-catalog';

const DELIVERY_STATUS_META: Record<DeliveryScheduleItem['status'], { label: string; cls: string }> = {
  preparing: { label: 'قيد التجهيز', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  on_the_way: { label: 'بالطريق', cls: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  delivered: { label: 'تم التسليم ✓', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
};

const TICKET_STATUS_META: Record<WorkshopTicket['status'], { label: string; cls: string }> = {
  inspecting: { label: 'قيد الفحص', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  repairing: { label: 'قيد الصيانة', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  ready: { label: 'جاهز للتسليم', cls: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  delivered: { label: 'تم التسليم ✓', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
};

export function OperationsHubView({ db, onUpdateDb, onNavigate, onNotify }: Props) {
  const [tab, setTab] = useState<HubTab>('delivery');
  const [search, setSearch] = useState('');

  // Delivery draft
  const [dCustomer, setDCustomer] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dAddress, setDAddress] = useState('بغداد');
  const [dDate, setDDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dDriver, setDDriver] = useState('مندوب الشركة');
  const [dQuoteNo, setDQuoteNo] = useState('');
  const [dNotes, setDNotes] = useState('');

  // Workshop draft
  const [wCustomer, setWCustomer] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wDevice, setWDevice] = useState('');
  const [wSerial, setWSerial] = useState('');
  const [wIssue, setWIssue] = useState('');
  const [wParts, setWParts] = useState('');
  const [wCost, setWCost] = useState(0);
  const [printTicket, setPrintTicket] = useState<WorkshopTicket | null>(null);

  // Bundle draft
  const [bName, setBName] = useState('');
  const [bDesc, setBDesc] = useState('');
  const [bDiscount, setBDiscount] = useState(0);
  const [bSelectedIds, setBSelectedIds] = useState<string[]>([]);

  // Public QR catalog state
  const [catalogUrl, setCatalogUrl] = useState('');
  const [catalogQr, setCatalogQr] = useState('');
  const [publishingCatalog, setPublishingCatalog] = useState(false);

  const deliveries = db.deliveries || [];
  const tickets = db.workshopTickets || [];
  const bundles = db.bundles || [];

  const inStockProducts = useMemo(
    () => db.productLibrary.filter((p) => typeof p.stockQty !== 'number' || p.stockQty > 0),
    [db.productLibrary]
  );

  useEffect(() => {
    if (!catalogUrl) return;
    void QRCode.toDataURL(catalogUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#070C16', light: '#ffffff' },
    }).then(setCatalogQr);
  }, [catalogUrl]);

  const inputCls =
    'w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)] focus:border-cyan-500/60 focus:outline-none';

  const handleAddDelivery = () => {
    if (!dCustomer.trim() || !dAddress.trim()) {
      onNotify('أدخل اسم الزبون وعنوان التوصيل أولاً.', 'error');
      return;
    }
    const item: DeliveryScheduleItem = {
      id: `dlv-${Date.now()}`,
      quoteNumber: dQuoteNo.trim() || undefined,
      customerName: dCustomer.trim(),
      customerPhone: dPhone.trim(),
      address: dAddress.trim(),
      deliveryDate: dDate,
      driverOrTech: dDriver.trim() || 'مندوب الشركة',
      status: 'preparing',
      notes: dNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({
      ...prev,
      deliveries: [item, ...(prev.deliveries || [])].slice(0, 200),
    }));
    setDCustomer('');
    setDPhone('');
    setDQuoteNo('');
    setDNotes('');
    onNotify(`تمت جدولة توصيل لـ «${item.customerName}».`, 'success');
  };

  const handleAddTicket = () => {
    if (!wCustomer.trim() || !wDevice.trim()) {
      onNotify('أدخل اسم الزبون واسم الجهاز أولاً.', 'error');
      return;
    }
    const ticket: WorkshopTicket = {
      id: `wk-${Date.now()}`,
      ticketNo: `WS-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
      customerName: wCustomer.trim(),
      customerPhone: wPhone.trim(),
      deviceName: wDevice.trim(),
      serialNumber: wSerial.trim() || undefined,
      issueDescription: wIssue.trim() || 'فحص وربط وتشغيل',
      partsUsed: wParts.trim() || undefined,
      costUsd: Math.max(0, Number(wCost) || 0),
      status: 'inspecting',
      receivedDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({
      ...prev,
      workshopTickets: [ticket, ...(prev.workshopTickets || [])].slice(0, 250),
    }));
    setWCustomer('');
    setWPhone('');
    setWDevice('');
    setWSerial('');
    setWIssue('');
    setWParts('');
    setWCost(0);
    onNotify(`تم فتح أمر عمل رقم ${ticket.ticketNo}.`, 'success');
  };

  const handleCreateBundle = () => {
    if (!bName.trim() || bSelectedIds.length === 0) {
      onNotify('اكتب اسم الباقة واختر منتجاً واحداً على الأقل.', 'error');
      return;
    }
    const chosen = bSelectedIds
      .map((id) => db.productLibrary.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({
        productId: p.id,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        specs: p.specs,
        quantity: 1,
        unitPriceUsd: typeof p.unitPriceUsd === 'number' && p.unitPriceUsd > 0 ? p.unitPriceUsd : 100,
      }));
    const bundle: ProductBundle = {
      id: `bnd-${Date.now()}`,
      name: bName.trim(),
      description: bDesc.trim(),
      discountUsd: Math.max(0, Number(bDiscount) || 0),
      items: chosen,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({
      ...prev,
      bundles: [bundle, ...(prev.bundles || [])].slice(0, 80),
    }));
    setBName('');
    setBDesc('');
    setBDiscount(0);
    setBSelectedIds([]);
    onNotify(`تم حفظ الباقة «${bundle.name}» بنجاح.`, 'success');
  };

  const sendBundleToQuote = (bundle: ProductBundle) => {
    const newDoc: QuotationProDoc = {
      id: `doc-${Date.now()}`,
      docType: 'quotation',
      status: 'draft',
      quoteNumber: `QT-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
      issueDate: new Date().toISOString().slice(0, 10),
      expiryDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      customerName: 'العميل المحترم',
      customerCompany: '',
      customerPhone: '',
      customerAddress: 'بغداد',
      currency: db.settings.currency,
      exchangeRate: db.settings.exchangeRate,
      template: 'corporate-blue',
      items: bundle.items.map((it, i) => ({
        id: `bi-${Date.now()}-${i}`,
        nameAr: it.nameAr,
        nameEn: it.nameEn,
        specs: it.specs,
        quantity: it.quantity,
        unitPriceUsd: it.unitPriceUsd,
      })),
      discountUsd: bundle.discountUsd,
      transportUsd: 0,
      taxPercent: 0,
      notesAr: `باقة جاهزة: ${bundle.name}${bundle.description ? ` — ${bundle.description}` : ''}`,
      termsAr: 'الأسعار تشمل الفحص والتشغيل الفعلي قبل التسليم · توصيل مجاني داخل بغداد.',
      termsEn: 'Prices include workshop testing prior to delivery. Free delivery inside Baghdad.',
      signatoryName: db.settings.companyNameAr,
      showStamp: true,
      showQr: true,
      showBannerHeader: true,
      createdAt: new Date().toISOString(),
    };
    onUpdateDb((prev) => ({
      ...prev,
      quotations: [newDoc, ...prev.quotations].slice(0, 60),
    }));
    onNotify(`تم تجهيز عرض سعر بالباقة «${bundle.name}»!`, 'success');
    onNavigate('quotations');
  };

  const handlePublishCatalog = async () => {
    setPublishingCatalog(true);
    try {
      const res = await publishPublicCatalog(db);
      setCatalogUrl(res.url);
      try {
        await navigator.clipboard.writeText(res.url);
        onNotify(`تم نشر كتالوج QR (${res.count} منتج متوفر) ونسخ الرابط للحافظة!`, 'success');
      } catch {
        onNotify(`تم نشر كتالوج QR (${res.count} منتج متوفر) بنجاح!`, 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر نشر كتالوج QR.', 'error');
    } finally {
      setPublishingCatalog(false);
    }
  };

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-5 animate-view">
      {/* Executive Header & Tabs */}
      <div className="no-print studio-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[var(--studio-text)]">مركز التوصيل والورشة والباقات وكتالوج QR</h2>
            <p className="text-xs text-[var(--studio-muted)]">
              إدارة موحدة لطلبات التوصيل، تذاكر ورشة الفحص، باقات العروض الجاهزة، ورابط كتالوج الزبائن التفاعلي.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-[var(--studio-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث سريع..."
              className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] py-2 ps-8 pe-3 text-xs text-[var(--studio-text)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              { id: 'delivery', label: `جدول التوصيل (${deliveries.length})`, icon: Truck },
              { id: 'workshop', label: `أوامر الورشة (${tickets.length})`, icon: Wrench },
              { id: 'bundles', label: `الباقات الجاهزة (${bundles.length})`, icon: PackageCheck },
              { id: 'qr-catalog', label: `كتالوج QR (${inStockProducts.length})`, icon: QrCode },
            ] as { id: HubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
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
                    ? 'border-cyan-500/60 bg-gradient-to-l from-blue-600 to-cyan-600 text-white shadow-lg'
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

      {/* TAB 1: DELIVERIES */}
      {tab === 'delivery' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-4 space-y-3 lg:col-span-4">
            <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-2">
              <Plus className="h-4 w-4 text-cyan-400" /> جدولة توصيل أو تنصيب جديد
            </h3>
            <input value={dCustomer} onChange={(e) => setDCustomer(e.target.value)} placeholder="اسم الزبون" className={inputCls} />
            <input value={dPhone} onChange={(e) => setDPhone(e.target.value)} dir="ltr" placeholder="هاتف الزبون (0770...)" className={`${inputCls} font-mono-tech`} />
            <input value={dAddress} onChange={(e) => setDAddress(e.target.value)} placeholder="العنوان / المحافظة" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={dDate} onChange={(e) => setDDate(e.target.value)} className={inputCls} />
              <input value={dQuoteNo} onChange={(e) => setDQuoteNo(e.target.value)} dir="ltr" placeholder="رقم الفاتورة (اختياري)" className={`${inputCls} font-mono-tech`} />
            </div>
            <input value={dDriver} onChange={(e) => setDDriver(e.target.value)} placeholder="السائق / الفني المكلّف" className={inputCls} />
            <textarea value={dNotes} onChange={(e) => setDNotes(e.target.value)} rows={2} placeholder="ملاحظات التوصيل أو التنصيب..." className={inputCls} />
            <button type="button" onClick={handleAddDelivery} className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 text-xs font-black text-white">
              إضافة للجدول
            </button>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {deliveries.filter((d) => !q || d.customerName.toLowerCase().includes(q) || d.address.toLowerCase().includes(q)).length === 0 ? (
              <div className="studio-panel rounded-2xl p-10 text-center text-xs text-[var(--studio-muted)]">
                لا توجد طلبات توصيل مجدولة حالياً.
              </div>
            ) : (
              deliveries
                .filter((d) => !q || d.customerName.toLowerCase().includes(q) || d.address.toLowerCase().includes(q))
                .map((d) => {
                  const meta = DELIVERY_STATUS_META[d.status];
                  const waDigits = (d.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
                  const waText = encodeURIComponent(
                    `السلام عليكم أستاذ ${d.customerName}، طلبكم من ${db.settings.companyNameAr}${d.quoteNumber ? ` (رقم ${d.quoteNumber})` : ''} ${
                      d.status === 'on_the_way' ? `بالطريق إليكم مع ${d.driverOrTech}` : d.status === 'delivered' ? 'تم تسليمه بنجاح، نورتونا!' : `قيد التجهيز وسيصلكم بتاريخ ${d.deliveryDate}`
                    }. العنوان: ${d.address}.`
                  );
                  return (
                    <div key={d.id} className="studio-panel rounded-2xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-black text-[var(--studio-text)]">
                            {d.customerName} {d.quoteNumber && <span className="font-mono-tech text-xs text-cyan-400">· {d.quoteNumber}</span>}
                          </div>
                          <div className="text-[11px] text-[var(--studio-muted)]">{d.address} · الموعد: {d.deliveryDate} · الفني/السائق: {d.driverOrTech}</div>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.cls}`}>{meta.label}</span>
                      </div>
                      {d.notes && <p className="text-xs text-[var(--studio-muted)]">{d.notes}</p>}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(['preparing', 'on_the_way', 'delivered'] as DeliveryScheduleItem['status'][]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              onUpdateDb((prev) => ({
                                ...prev,
                                deliveries: (prev.deliveries || []).map((x) => (x.id === d.id ? { ...x, status: st } : x)),
                              }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-[10.5px] font-bold border transition ${
                              d.status === st
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                                : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-muted)]'
                            }`}
                          >
                            {DELIVERY_STATUS_META[st].label}
                          </button>
                        ))}
                        <a
                          href={`https://wa.me/${waDigits}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-500"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> إشعار واتساب
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDb((prev) => ({
                              ...prev,
                              deliveries: (prev.deliveries || []).filter((x) => x.id !== d.id),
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

      {/* TAB 2: WORKSHOP TICKETS */}
      {tab === 'workshop' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="no-print studio-panel rounded-2xl p-4 space-y-3 lg:col-span-4">
            <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-emerald-400" /> فتح أمر عمل ورشة جديد
            </h3>
            <input value={wCustomer} onChange={(e) => setWCustomer(e.target.value)} placeholder="اسم الزبون" className={inputCls} />
            <input value={wPhone} onChange={(e) => setWPhone(e.target.value)} dir="ltr" placeholder="هاتف الزبون" className={`${inputCls} font-mono-tech`} />
            <input value={wDevice} onChange={(e) => setWDevice(e.target.value)} placeholder="اسم الجهاز / المضخة / الماطور" className={inputCls} />
            <input value={wSerial} onChange={(e) => setWSerial(e.target.value)} dir="ltr" placeholder="السيريال (اختياري)" className={`${inputCls} font-mono-tech`} />
            <textarea value={wIssue} onChange={(e) => setWIssue(e.target.value)} rows={2} placeholder="وصف العطل أو الفحص المطلوب..." className={inputCls} />
            <input value={wParts} onChange={(e) => setWParts(e.target.value)} placeholder="قطع الغيار المستخدمة" className={inputCls} />
            <label className="block space-y-1 text-[11px] text-[var(--studio-muted)]">
              <span>كلفة الصيانة / الفحص ($)</span>
              <input type="number" min={0} value={wCost} onChange={(e) => setWCost(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
            </label>
            <button type="button" onClick={handleAddTicket} className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-black text-white">
              تسجيل أمر العمل
            </button>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {tickets.filter((t) => !q || t.customerName.toLowerCase().includes(q) || t.deviceName.toLowerCase().includes(q) || t.ticketNo.toLowerCase().includes(q)).length === 0 ? (
              <div className="studio-panel rounded-2xl p-10 text-center text-xs text-[var(--studio-muted)]">
                لا توجد أوامر عمل مسجلة في الورشة حالياً.
              </div>
            ) : (
              tickets
                .filter((t) => !q || t.customerName.toLowerCase().includes(q) || t.deviceName.toLowerCase().includes(q) || t.ticketNo.toLowerCase().includes(q))
                .map((t) => {
                  const meta = TICKET_STATUS_META[t.status];
                  const waDigits = (t.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
                  const waText = encodeURIComponent(
                    `السلام عليكم أستاذ ${t.customerName}، تحديث أمر عمل الورشة رقم ${t.ticketNo} لجهاز ${t.deviceName}: الحالة الآن «${meta.label}»${t.costUsd > 0 ? ` — الكلفة: $${t.costUsd}` : ''}.`
                  );
                  return (
                    <div key={t.id} className="studio-panel rounded-2xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-black text-[var(--studio-text)]">
                            <span className="font-mono-tech text-cyan-400 me-2">{t.ticketNo}</span>
                            {t.deviceName}
                          </div>
                          <div className="text-[11px] text-[var(--studio-muted)]">
                            الزبون: {t.customerName} · الاستلام: {t.receivedDate} {t.serialNumber ? `· SN: ${t.serialNumber}` : ''}
                          </div>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.cls}`}>{meta.label}</span>
                      </div>
                      <div className="text-xs text-[var(--studio-muted)]">
                        <strong>العطل/الطلب:</strong> {t.issueDescription}
                        {t.partsUsed && <> · <strong>القطع:</strong> {t.partsUsed}</>}
                        {t.costUsd > 0 && <> · <strong className="text-emerald-400 font-mono-tech">${t.costUsd}</strong></>}
                      </div>
                      <div className="no-print flex flex-wrap items-center gap-1.5 pt-1">
                        {(['inspecting', 'repairing', 'ready', 'delivered'] as WorkshopTicket['status'][]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              onUpdateDb((prev) => ({
                                ...prev,
                                workshopTickets: (prev.workshopTickets || []).map((x) => (x.id === t.id ? { ...x, status: st } : x)),
                              }))
                            }
                            className={`rounded-lg px-2 py-1 text-[10px] font-bold border ${
                              t.status === st
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                : 'border-[var(--studio-border)] bg-[var(--studio-bg)] text-[var(--studio-muted)]'
                            }`}
                          >
                            {TICKET_STATUS_META[st].label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setPrintTicket(t);
                            window.setTimeout(() => window.print(), 120);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1 text-[10px] font-bold text-[var(--studio-text)]"
                        >
                          <Printer className="h-3 w-3" /> وصل ورشة
                        </button>
                        <a
                          href={`https://wa.me/${waDigits}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          <MessageCircle className="h-3 w-3" /> واتساب
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDb((prev) => ({
                              ...prev,
                              workshopTickets: (prev.workshopTickets || []).filter((x) => x.id !== t.id),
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

          {printTicket && (
            <div className="hidden print:block fixed inset-0 bg-white text-slate-900 p-8 z-50 space-y-5">
              <div className="flex items-center justify-between border-b-2 border-blue-900 pb-3">
                <div>
                  <h1 className="text-2xl font-black text-blue-950">{db.settings.companyNameAr} — وصل استلام وتسليم ورشة</h1>
                  <p className="text-xs text-slate-600 mt-0.5">هاتف وواتساب: {db.settings.phone} · {db.branches.map((b) => b.addressAr).join(' | ')}</p>
                </div>
                <div className="text-left font-mono-tech text-xs">
                  <div className="font-black text-base text-blue-900">{printTicket.ticketNo}</div>
                  <div>{printTicket.receivedDate}</div>
                </div>
              </div>
              <div className="border border-slate-300 rounded-xl p-5 space-y-2.5 text-sm">
                <div><strong>الزبون:</strong> {printTicket.customerName} {printTicket.customerPhone ? `(${printTicket.customerPhone})` : ''}</div>
                <div><strong>الجهاز / الموديل:</strong> {printTicket.deviceName} {printTicket.serialNumber ? `· SN: ${printTicket.serialNumber}` : ''}</div>
                <div><strong>حالة الجهاز:</strong> {TICKET_STATUS_META[printTicket.status].label}</div>
                <div><strong>وصف العطل / العمل المطلوب:</strong> {printTicket.issueDescription}</div>
                {printTicket.partsUsed && <div><strong>القطع المستخدمة:</strong> {printTicket.partsUsed}</div>}
                <div><strong>الكلفة التقديرية / النهائية:</strong> <span className="font-mono-tech font-bold">${printTicket.costUsd.toFixed(2)}</span> ({Math.round(printTicket.costUsd * db.settings.exchangeRate).toLocaleString('en-US')} د.ع)</div>
                {printTicket.notes && <div><strong>ملاحظات:</strong> {printTicket.notes}</div>}
              </div>
              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-dashed border-slate-400 pt-2">توقيع المستلم (الزبون)</div>
                <div className="border-t border-dashed border-slate-400 pt-2">ختم وتوقيع ورشة {db.settings.companyNameAr}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUNDLES */}
      {tab === 'bundles' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-4 space-y-3 lg:col-span-5">
            <h3 className="text-sm font-black text-[var(--studio-text)] flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-amber-400" /> إنشاء باقة عرض جاهزة (Bundle)
            </h3>
            <input value={bName} onChange={(e) => setBName(e.target.value)} placeholder="اسم الباقة (مثال: باقة منزل متكاملة)" className={inputCls} />
            <input value={bDesc} onChange={(e) => setBDesc(e.target.value)} placeholder="وصف مختصر (شامل الربط والتوصيل...)" className={inputCls} />
            <label className="block space-y-1 text-[11px] text-[var(--studio-muted)]">
              <span>خصم الباقة ($)</span>
              <input type="number" min={0} value={bDiscount} onChange={(e) => setBDiscount(Number(e.target.value) || 0)} className={`${inputCls} font-mono-tech`} />
            </label>
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--studio-muted)]">اختر المنتجات داخل الباقة ({bSelectedIds.length}):</div>
              <div className="max-h-56 overflow-y-auto space-y-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] p-2">
                {db.productLibrary.map((p) => {
                  const checked = bSelectedIds.includes(p.id);
                  return (
                    <label key={p.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[var(--studio-elevated)] cursor-pointer">
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setBSelectedIds((prev) =>
                              prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                            )
                          }
                          className="accent-cyan-400"
                        />
                        <span className="truncate font-semibold text-[var(--studio-text)]">{p.nameAr}</span>
                      </span>
                      <span className="font-mono-tech text-[10px] text-emerald-400">
                        ${typeof p.unitPriceUsd === 'number' && p.unitPriceUsd > 0 ? p.unitPriceUsd : 100}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <button type="button" onClick={handleCreateBundle} className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 py-2.5 text-xs font-black text-white">
              حفظ الباقة الجاهزة
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {bundles.length === 0 ? (
              <div className="studio-panel sm:col-span-2 rounded-2xl p-10 text-center text-xs text-[var(--studio-muted)]">
                أنشئ أول باقة جاهزة (مضخة + قاطع + ربط) لإضافتها لعروض الأسعار بضغطة واحدة.
              </div>
            ) : (
              bundles.map((b) => {
                const sub = b.items.reduce((a, it) => a + it.quantity * it.unitPriceUsd, 0);
                const net = Math.max(0, sub - b.discountUsd);
                return (
                  <div key={b.id} className="studio-panel rounded-2xl p-4 space-y-3 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-black text-[var(--studio-text)]">{b.name}</h4>
                        {b.description && <p className="text-[11px] text-[var(--studio-muted)]">{b.description}</p>}
                      </div>
                      <span className="font-mono-tech text-sm font-black text-emerald-400">${net.toFixed(0)}</span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[var(--studio-muted)]">
                      {b.items.map((it, idx) => (
                        <li key={idx} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3 w-3 text-cyan-400 shrink-0" />
                          <span className="truncate">{it.nameAr}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => sendBundleToQuote(b)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" /> لعرض السعر
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDb((prev) => ({
                            ...prev,
                            bundles: (prev.bundles || []).filter((x) => x.id !== b.id),
                          }))
                        }
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-400 hover:bg-rose-500 hover:text-white"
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

      {/* TAB 4: PUBLIC QR CATALOG */}
      {tab === 'qr-catalog' && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="studio-panel rounded-2xl p-5 space-y-4 lg:col-span-5 text-center">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-400 mx-auto">
              <QrCode className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-[var(--studio-text)]">كتالوج الزبائن الإلكتروني بـ QR</h3>
              <p className="text-xs text-[var(--studio-muted)] leading-relaxed">
                انشر المنتجات المتوفرة بالمخزن حالياً ({inStockProducts.length} منتج) واطبع رمز QR للمحل ليفتح الزبون الكتالوج ويطلب عبر واتساب مباشرة.
              </p>
            </div>
            <button
              type="button"
              disabled={publishingCatalog}
              onClick={() => void handlePublishCatalog()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-cyan-600 to-blue-600 py-3 text-xs font-black text-white shadow-lg disabled:opacity-50"
            >
              {publishingCatalog ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
              <span>نشر / تحديث الكتالوج السحابي</span>
            </button>

            {catalogQr && (
              <div className="space-y-3 pt-2">
                <img src={catalogQr} alt="QR Catalog" className="mx-auto h-48 w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl" />
                <div className="flex items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-[11px]">
                  <span dir="ltr" className="truncate font-mono-tech text-cyan-300 flex-1 text-start">{catalogUrl}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(catalogUrl);
                      onNotify('تم نسخ رابط الكتالوج.', 'success');
                    }}
                    className="rounded-lg bg-cyan-600 p-1.5 text-white shrink-0"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-4 py-2 text-xs font-bold text-[var(--studio-text)]"
                >
                  <Printer className="h-3.5 w-3.5" /> طباعة ملصق QR
                </button>
              </div>
            )}
          </div>

          <div className="studio-panel rounded-2xl p-5 space-y-3 lg:col-span-7">
            <h4 className="text-sm font-black text-[var(--studio-text)]">معاينة المنتجات التي ستظهر للزبون ({inStockProducts.length})</h4>
            <div className="grid gap-2.5 sm:grid-cols-2 max-h-[500px] overflow-y-auto">
              {inStockProducts.map((p) => (
                <div key={p.id} className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3 flex items-center gap-3">
                  {p.imageUrl && (
                    <img src={p.imageUrl} alt={p.nameAr} className="h-12 w-12 rounded-lg object-contain bg-white/95 p-1 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[var(--studio-text)]">{p.nameAr}</div>
                    <div className="text-[10.5px] text-[var(--studio-muted)]">{p.brand} · {p.category}</div>
                    <div className="text-[10.5px] font-mono-tech text-emerald-400">
                      {typeof p.unitPriceUsd === 'number' && p.unitPriceUsd > 0 ? `$${p.unitPriceUsd}` : 'حسب الطلب'}
                      {typeof p.stockQty === 'number' ? ` · متوفر: ${p.stockQty}` : ''}
                    </div>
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
