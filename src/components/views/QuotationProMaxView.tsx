import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  Archive,
  ArrowRightLeft,
  Calculator,
  CopyPlus,
  Eraser,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  ImageDown,
  Link2,
  Loader2,
  MessageCircle,
  Package,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Truck,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  OFFICIAL_BRAND_LOGOS,
  PARTNER_BRANDS,
  STUDIO_ASSETS,
} from '../../data/studioDefaults';
import { publishSharedQuote, syncSharedQuoteStatuses } from '../../lib/firebase';
import type {
  DeliveryScheduleItem,
  ProductMediaItem,
  QuotationProDoc,
  QuotationProItem,
  StudioDatabase,
  WarrantyRecord,
  WorkshopTicket,
} from '../../types/studio';

interface QuotationProMaxViewProps {
  db: StudioDatabase;
  onUpdateDb: (updater: (prev: StudioDatabase) => StudioDatabase) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type EditorTab = 'info' | 'items' | 'terms' | 'archive';
type StatusFilter = 'all' | QuotationProDoc['status'];

const DOC_TYPE_LABELS: Record<QuotationProDoc['docType'], { ar: string; en: string }> = {
  quotation: { ar: 'عرض سعر رسمي', en: 'QUOTATION' },
  invoice: { ar: 'فاتورة مبيعات', en: 'SALES INVOICE' },
  proforma: { ar: 'فاتورة أولية', en: 'PROFORMA INVOICE' },
};

const STATUS_LABELS: Record<QuotationProDoc['status'], string> = {
  draft: 'مسودة',
  sent: 'مُرسل',
  approved: 'مؤكد',
  paid: 'مدفوع',
};

const STATUS_COLORS: Record<QuotationProDoc['status'], string> = {
  draft: 'text-slate-400',
  sent: 'text-sky-400',
  approved: 'text-emerald-400',
  paid: 'text-cyan-400',
};

function createDraftDoc(exchangeRate: number, docType: QuotationProDoc['docType'] = 'quotation'): QuotationProDoc {
  const today = new Date();
  const exp = new Date(Date.now() + 7 * 86400000);
  const prefix = docType === 'invoice' ? 'INV' : docType === 'proforma' ? 'PRF' : 'JH';
  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    docType,
    status: 'draft',
    quoteNumber: `${prefix}-${today.getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
    issueDate: today.toISOString().slice(0, 10),
    expiryDate: exp.toISOString().slice(0, 10),
    customerName: 'السيد العميل المحترم',
    customerCompany: '',
    customerPhone: '07700000000',
    customerAddress: 'بغداد، العراق',
    paymentMethod: 'نقداً عند التسليم',
    currency: 'USD',
    exchangeRate,
    template: 'corporate-blue',
    items: [
      {
        id: `qi-${Date.now()}`,
        nameAr: 'مضخة طرد مركزي 100-315',
        nameEn: 'Centrifugal Pump 100-315',
        brand: 'JANATI PUMP',
        specs: 'أصلية مع فحص التشغيل بورشة جنة الحارث',
        unit: 'قطعة',
        imageUrl: STUDIO_ASSETS.centrifugal,
        quantity: 1,
        unitPriceUsd: 0,
      },
    ],
    discountUsd: 0,
    transportUsd: 0,
    taxPercent: 0,
    notesAr: '',
    termsAr:
      'الأسعار قابلة للتحديث بعد انتهاء مدة العرض. الفحص والتشغيل مضمونان في ورشة شركة جنة الحارث. التوصيل مجاني داخل بغداد.',
    termsEn: 'Prices valid until expiry date. Testing guaranteed at Jannah Al-Harith workshop. Free delivery inside Baghdad.',
    signatoryName: 'إدارة المبيعات الفنية — شركة جنة الحارث',
    showStamp: true,
    showQr: true,
    showBannerHeader: true,
    createdAt: today.toISOString(),
  };
}

function hydrateDoc(d: Partial<QuotationProDoc>, exchangeRate: number): QuotationProDoc {
  const base = createDraftDoc(exchangeRate, d.docType || 'quotation');
  return {
    ...base,
    ...d,
    docType: d.docType || 'quotation',
    status: d.status || 'draft',
    taxPercent: typeof d.taxPercent === 'number' ? d.taxPercent : 0,
    showBannerHeader: d.showBannerHeader ?? true,
    items: Array.isArray(d.items) && d.items.length > 0 ? d.items : base.items,
  };
}

function computeTotals(doc: QuotationProDoc) {
  const subtotalUsd = doc.items.reduce((acc, it) => acc + it.quantity * it.unitPriceUsd, 0);
  const afterDiscount = Math.max(0, subtotalUsd - (doc.discountUsd || 0));
  const taxUsd = (afterDiscount * (doc.taxPercent || 0)) / 100;
  const totalUsd = Math.max(0, afterDiscount + taxUsd + (doc.transportUsd || 0));
  return { subtotalUsd, afterDiscount, taxUsd, totalUsd };
}

export function QuotationProMaxView({ db, onUpdateDb, onNotify }: QuotationProMaxViewProps) {
  const [doc, setDoc] = useState<QuotationProDoc>(() =>
    db.quotations[0] ? hydrateDoc(db.quotations[0], db.settings.exchangeRate) : createDraftDoc(db.settings.exchangeRate)
  );
  const [activeTab, setActiveTab] = useState<EditorTab>('info');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [sendingTg, setSendingTg] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [syncingApprovals, setSyncingApprovals] = useState(false);
  const [lastShareUrl, setLastShareUrl] = useState<string>('');
  const [waParserOpen, setWaParserOpen] = useState(false);
  const [waRawText, setWaRawText] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [calcCostUsd, setCalcCostUsd] = useState<number>(100);
  const [calcMarginPct, setCalcMarginPct] = useState<number>(20);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState<string>('نقداً');
  const [payNote, setPayNote] = useState<string>('');
  const [statementCustomer, setStatementCustomer] = useState<string | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigDrawingRef = useRef(false);
  const sigHasInkRef = useRef(false);

  const { subtotalUsd, taxUsd, totalUsd } = computeTotals(doc);
  const paymentsList = doc.payments || [];
  const paidTotalUsd = useMemo(
    () => paymentsList.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0),
    [paymentsList]
  );
  const remainingUsd = Math.max(0, totalUsd - paidTotalUsd);
  const paidPercent = totalUsd > 0 ? Math.min(100, Math.round((paidTotalUsd / totalUsd) * 100)) : 0;
  const isEn = doc.docLang === 'en';

  const appendActivity = (prev: StudioDatabase, action: string) =>
    [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        action,
        section: 'quotations' as const,
        timestamp: new Date().toISOString(),
      },
      ...(prev.activityLog || []),
    ].slice(0, 100);

  const fmtMoney = (usd: number) =>
    doc.currency === 'USD'
      ? `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `${Math.round(usd * doc.exchangeRate).toLocaleString('en-US')} د.ع`;

  const waShareUrl = useMemo(() => {
    const lines = doc.items.map(
      (it, i) => `${i + 1}) ${it.nameAr}${it.brand ? ` (${it.brand})` : ''} × ${it.quantity} = ${fmtMoney(it.quantity * it.unitPriceUsd)}`
    );
    const extras: string[] = [];
    if (doc.discountUsd > 0) extras.push(`الخصم: -${fmtMoney(doc.discountUsd)}`);
    if (doc.taxPercent > 0) extras.push(`الضريبة (${doc.taxPercent}%): ${fmtMoney(taxUsd)}`);
    if (doc.transportUsd > 0) extras.push(`النقل: ${fmtMoney(doc.transportUsd)}`);
    const txt = [
      `${DOC_TYPE_LABELS[doc.docType].ar} — ${db.settings.companyNameAr}`,
      `الرقم: ${doc.quoteNumber}`,
      `العميل: ${doc.customerName}`,
      '',
      ...lines,
      ...(extras.length ? ['', ...extras] : []),
      '',
      `الإجمالي النهائي: ${fmtMoney(totalUsd)}`,
      `صالح لغاية: ${doc.expiryDate}`,
      `📞 ${db.settings.phone} | توصيل مجاني داخل بغداد`,
    ].join('\n');
    return `https://wa.me/${db.settings.whatsapp}?text=${encodeURIComponent(txt)}`;
  }, [doc, db.settings.companyNameAr, db.settings.phone, db.settings.whatsapp, taxUsd, totalUsd]);

  useEffect(() => {
    let active = true;
    const payload = `JANAT AL-HARITH CO | ${DOC_TYPE_LABELS[doc.docType].en}: ${doc.quoteNumber} | Customer: ${doc.customerName} | Total: ${fmtMoney(totalUsd)} | Tel: ${db.settings.phone}`;
    QRCode.toDataURL(payload, { width: 180, margin: 1, color: { dark: '#0B1B34', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [doc.quoteNumber, doc.docType, doc.customerName, doc.currency, doc.exchangeRate, totalUsd, db.settings.phone]);

  const overdueQuotes = useMemo(
    () =>
      db.quotations.filter((q) => {
        if (q.status === 'approved' || q.status === 'paid') return false;
        const ageDays = (Date.now() - Date.parse(q.createdAt || q.issueDate)) / 86400000;
        return ageDays >= 3;
      }),
    [db.quotations]
  );

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.quotations.filter((item) => {
      if (statusFilter !== 'all' && (item.status || 'draft') !== statusFilter) return false;
      if (!q) return true;
      return (
        item.quoteNumber.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        (item.customerCompany || '').toLowerCase().includes(q)
      );
    });
  }, [db.quotations, searchQuery, statusFilter]);

  const addItem = () => {
    const it: QuotationProItem = {
      id: `qi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nameAr: 'مضخة / ماطور صناعي',
      nameEn: 'Industrial Pump / Motor',
      brand: 'TURKSAN POMPA',
      specs: 'أصلي مع ضمان الفحص والتشغيل',
      unit: 'قطعة',
      imageUrl: STUDIO_ASSETS.submersible,
      quantity: 1,
      unitPriceUsd: 0,
    };
    setDoc((d) => ({ ...d, items: [...d.items, it] }));
  };

  const addFromLibrary = (product: ProductMediaItem) => {
    const it: QuotationProItem = {
      id: `qi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      brand: product.brand,
      specs: product.specs || 'أصلي مع ضمان الفحص والتشغيل',
      unit: 'قطعة',
      imageUrl: product.imageUrl,
      quantity: 1,
      unitPriceUsd: 0,
    };
    setDoc((d) => ({ ...d, items: [...d.items, it] }));
    onNotify(`تم سحب "${product.nameAr}" من المكتبة إلى المستند.`, 'success');
  };

  const updateItem = (id: string, patch: Partial<QuotationProItem>) => {
    setDoc((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }));
  };

  const removeItem = (id: string) => {
    setDoc((d) => ({
      ...d,
      items: d.items.length > 1 ? d.items.filter((x) => x.id !== id) : d.items,
    }));
  };

  const saveDocument = () => {
    const stamped: QuotationProDoc = {
      ...doc,
      paidAmountUsd: paidTotalUsd,
      updatedAt: new Date().toISOString(),
    };
    setDoc(stamped);
    onUpdateDb((prev) => ({
      ...prev,
      quotations: [stamped, ...prev.quotations.filter((q) => q.id !== stamped.id)].slice(0, 60),
      activityLog: appendActivity(
        prev,
        `حفظ ${DOC_TYPE_LABELS[doc.docType].ar} رقم ${doc.quoteNumber} (${doc.customerName})`
      ),
    }));
    onNotify(`تم حفظ ${DOC_TYPE_LABELS[doc.docType].ar} رقم ${doc.quoteNumber}.`, 'success');
  };

  const convertToInvoice = () => {
    const lowStockAlerts: string[] = [];
    let deductedCount = 0;
    const shouldDeduct = !doc.inventoryDeducted;

    const converted: QuotationProDoc = hydrateDoc(
      {
        ...doc,
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docType: 'invoice',
        status: 'approved',
        quoteNumber: `INV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        linkedParentQuoteId: doc.quoteNumber,
        inventoryDeducted: true,
        issueDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      db.settings.exchangeRate
    );
    setDoc(converted);
    onUpdateDb((prev) => {
      const nextProducts = shouldDeduct
        ? prev.productLibrary.map((prod) => {
            if (typeof prod.stockQty !== 'number') return prod;
            const match = doc.items.find(
              (it) =>
                it.nameAr.trim().toLowerCase() === prod.nameAr.trim().toLowerCase() ||
                (it.nameEn && prod.nameEn && it.nameEn.trim().toLowerCase() === prod.nameEn.trim().toLowerCase())
            );
            if (!match) return prod;
            const nextQty = Math.max(0, prod.stockQty - (Number(match.quantity) || 0));
            deductedCount += 1;
            const threshold = typeof prod.minStockQty === 'number' ? prod.minStockQty : 2;
            if (nextQty <= threshold) {
              lowStockAlerts.push(`${prod.nameAr} (${nextQty} متبقي)`);
            }
            return { ...prod, stockQty: nextQty };
          })
        : prev.productLibrary;

      return {
        ...prev,
        productLibrary: nextProducts,
        quotations: [converted, ...prev.quotations].slice(0, 60),
        activityLog: appendActivity(
          prev,
          `تحويل العرض ${doc.quoteNumber} إلى فاتورة مبيعات ${converted.quoteNumber}${deductedCount ? ` (خصم ${deductedCount} من المخزون)` : ''}`
        ),
      };
    });

    if (lowStockAlerts.length > 0) {
      onNotify(
        `تم التحويل لفاتورة ${converted.quoteNumber} وخصم المخزون. تنبيه نقص: ${lowStockAlerts.join('، ')}`,
        'info'
      );
    } else if (deductedCount > 0) {
      onNotify(`تم التحويل لفاتورة ${converted.quoteNumber} وخصم ${deductedCount} أصناف من المخزون تلقائياً.`, 'success');
    } else {
      onNotify(`تم التحويل إلى فاتورة مبيعات رسمية رقم ${converted.quoteNumber}.`, 'success');
    }
  };

  const handleCreateFullSalesCycle = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
    const primaryItem = doc.items[0];
    const deviceSummary =
      doc.items.length > 1
        ? `${primaryItem?.nameAr || 'مضخة / منظومة'} (+${doc.items.length - 1} بند)`
        : primaryItem?.nameAr || 'مضخة / منظومة جنة الحارث';
    const refNo = doc.quoteNumber;
    const nowIso = new Date().toISOString();

    let addedParts: string[] = [];
    onUpdateDb((prev) => {
      const hasTicket = (prev.workshopTickets || []).some((t) => t.notes?.includes(refNo));
      const hasDelivery = (prev.deliveries || []).some((d) => d.quoteNumber === refNo);
      const hasWarranty = (prev.warranties || []).some((w) => w.notes?.includes(refNo));

      const nextTickets: WorkshopTicket[] = hasTicket
        ? prev.workshopTickets || []
        : (() => {
            addedParts.push('تذكرة ورشة');
            return [
              {
                id: `wt-${Date.now()}`,
                ticketNo: `WS-${refNo.replace(/[^A-Za-z0-9]/g, '').slice(-6) || Date.now().toString().slice(-5)}`,
                customerName: doc.customerName || 'زبون جنة الحارث',
                customerPhone: doc.customerPhone || '',
                deviceName: deviceSummary,
                issueDescription: `فحص وتجهيز ما قبل التسليم للوثيقة ${refNo}`,
                costUsd: 0,
                status: 'inspecting',
                receivedDate: today,
                notes: `مرتبط تلقائياً مع ${refNo}`,
                createdAt: nowIso,
              },
              ...(prev.workshopTickets || []),
            ];
          })();

      const nextDeliveries: DeliveryScheduleItem[] = hasDelivery
        ? prev.deliveries || []
        : (() => {
            addedParts.push('موعد توصيل');
            return [
              {
                id: `dl-${Date.now() + 1}`,
                quoteNumber: refNo,
                customerName: doc.customerName || 'زبون جنة الحارث',
                customerPhone: doc.customerPhone || '',
                address: doc.customerAddress || 'بغداد',
                deliveryDate: today,
                driverOrTech: 'مندوب جنة الحارث',
                status: 'preparing',
                notes: `تسليم مواد ${refNo} — ${deviceSummary}`,
                createdAt: nowIso,
              },
              ...(prev.deliveries || []),
            ];
          })();

      const nextWarranties: WarrantyRecord[] = hasWarranty
        ? prev.warranties || []
        : (() => {
            addedParts.push('شهادة ضمان');
            return [
              {
                id: `wr-${Date.now() + 2}`,
                certNo: `JH-W-${refNo.replace(/[^A-Za-z0-9]/g, '').slice(-6) || Date.now().toString().slice(-5)}`,
                serialNumber: `SN-${Date.now().toString().slice(-6)}`,
                customerName: doc.customerName || 'زبون جنة الحارث',
                customerPhone: doc.customerPhone || '',
                productName: deviceSummary,
                brand: primaryItem?.brand || 'جنة الحارث',
                purchaseDate: today,
                expiryDate: nextYear,
                status: 'active',
                notes: `صادرة تلقائياً من ${refNo}`,
                createdAt: nowIso,
              },
              ...(prev.warranties || []),
            ];
          })();

      return {
        ...prev,
        workshopTickets: nextTickets,
        deliveries: nextDeliveries,
        warranties: nextWarranties,
        activityLog:
          addedParts.length > 0
            ? appendActivity(prev, `إنشاء دورة مبيعات كاملة (${addedParts.join(' + ')}) للوثيقة ${refNo}`)
            : prev.activityLog,
      };
    });

    if (addedParts.length > 0) {
      onNotify(`تم إنشاء ${addedParts.join(' + ')} تلقائياً للوثيقة ${refNo}!`, 'success');
    } else {
      onNotify(`تم إنشاء تذكرة الورشة والتوصيل والضمان مسبقاً للوثيقة ${refNo}.`, 'info');
    }
  };

  const handleShareInteractiveLink = async () => {
    setSharingLink(true);
    try {
      const { token, url } = await publishSharedQuote(doc, db.settings);
      setLastShareUrl(url);
      const nextStatus: QuotationProDoc['status'] =
        doc.status === 'approved' || doc.status === 'paid' ? doc.status : 'sent';
      const updatedDoc: QuotationProDoc = {
        ...doc,
        shareToken: token,
        sharedAt: new Date().toISOString(),
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      setDoc(updatedDoc);
      onUpdateDb((prev) => {
        const exists = prev.quotations.some((x) => x.id === updatedDoc.id);
        return {
          ...prev,
          quotations: exists
            ? prev.quotations.map((x) => (x.id === updatedDoc.id ? updatedDoc : x))
            : [updatedDoc, ...prev.quotations].slice(0, 60),
          activityLog: appendActivity(prev, `نشر رابط تفاعلي للزبون للعرض ${updatedDoc.quoteNumber}`),
        };
      });
      try {
        await navigator.clipboard.writeText(url);
        onNotify('تم إنشاء رابط تفاعلي للزبون ونسخه للحافظة! أرسله له عبر واتساب ليوافق عليه.', 'success');
      } catch {
        onNotify(`تم إنشاء الرابط التفاعلي للزبون بنجاح.`, 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر إنشاء الرابط التفاعلي.', 'error');
    } finally {
      setSharingLink(false);
    }
  };

  const handleSyncCloudApprovals = async () => {
    setSyncingApprovals(true);
    try {
      const statuses = await syncSharedQuoteStatuses(db.quotations);
      let approvedCount = 0;
      onUpdateDb((prev) => ({
        ...prev,
        quotations: prev.quotations.map((q) => {
          const remote = statuses[q.id];
          if (!remote) return q;
          if (remote.status === 'approved' && q.status !== 'approved' && q.status !== 'paid') {
            approvedCount += 1;
            return {
              ...q,
              status: 'approved',
              customerApprovedAt: remote.approvedAtIso || new Date().toISOString(),
            };
          }
          return q;
        }),
      }));
      if (doc.id && statuses[doc.id]?.status === 'approved' && doc.status !== 'approved' && doc.status !== 'paid') {
        setDoc((prev) => ({
          ...prev,
          status: 'approved',
          customerApprovedAt: statuses[doc.id].approvedAtIso || new Date().toISOString(),
        }));
      }
      onNotify(
        approvedCount > 0
          ? `تم رصد ${approvedCount} موافقة جديدة من الزبائن وتحديث الحالة تلقائياً!`
          : 'تم فحص الروابط التفاعلية — لا توجد موافقات جديدة حالياً.',
        approvedCount > 0 ? 'success' : 'info'
      );
    } catch {
      onNotify('تعذر تحديث حالات الموافقة حالياً.', 'error');
    } finally {
      setSyncingApprovals(false);
    }
  };

  const convertToDeliveryReceipt = () => {
    const receipt: QuotationProDoc = hydrateDoc(
      {
        ...doc,
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docType: 'invoice',
        status: 'approved',
        quoteNumber: `DLV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        linkedParentQuoteId: doc.quoteNumber,
        deliveryNote: 'وصل تسليم مواد — تم فحص وتشغيل جميع البنود والتأكد من سلامتها عند التسليم.',
        issueDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      db.settings.exchangeRate
    );
    setDoc(receipt);
    onUpdateDb((prev) => ({
      ...prev,
      quotations: [receipt, ...prev.quotations].slice(0, 60),
      activityLog: appendActivity(prev, `إنشاء وصل تسليم ${receipt.quoteNumber} مرتبط بالمستند ${doc.quoteNumber}`),
    }));
    onNotify(`تم إنشاء وصل تسليم رقم ${receipt.quoteNumber}.`, 'success');
  };

  const addPayment = () => {
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('أدخل مبلغ دفعة صحيح أكبر من صفر.', 'error');
      return;
    }
    const entry = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      date: payDate || new Date().toISOString().slice(0, 10),
      amountUsd: Number(amount.toFixed(2)),
      method: payMethod || 'نقداً',
      note: payNote.trim() || undefined,
    };
    const nextPayments = [...paymentsList, entry];
    const nextPaid = nextPayments.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
    const nextStatus: QuotationProDoc['status'] =
      totalUsd > 0 && nextPaid >= totalUsd - 0.01 ? 'paid' : doc.status === 'draft' ? 'approved' : doc.status;
    const updated: QuotationProDoc = {
      ...doc,
      payments: nextPayments,
      paidAmountUsd: Number(nextPaid.toFixed(2)),
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    setDoc(updated);
    onUpdateDb((prev) => ({
      ...prev,
      quotations: [updated, ...prev.quotations.filter((q) => q.id !== updated.id)].slice(0, 60),
      activityLog: appendActivity(
        prev,
        `تسجيل دفعة $${entry.amountUsd.toFixed(2)} للمستند ${doc.quoteNumber}${nextStatus === 'paid' ? ' (مدفوع بالكامل)' : ''}`
      ),
    }));
    setPayAmount('');
    setPayNote('');
    onNotify(
      nextStatus === 'paid'
        ? `تم تسجيل الدفعة واكتمال تسديد المستند ${doc.quoteNumber} بالكامل!`
        : `تم تسجيل دفعة بقيمة $${entry.amountUsd.toFixed(2)}.`,
      'success'
    );
  };

  const removePayment = (paymentId: string) => {
    const nextPayments = paymentsList.filter((p) => p.id !== paymentId);
    const nextPaid = nextPayments.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
    const nextStatus: QuotationProDoc['status'] =
      doc.status === 'paid' && nextPaid < totalUsd - 0.01 ? 'approved' : doc.status;
    const updated: QuotationProDoc = {
      ...doc,
      payments: nextPayments,
      paidAmountUsd: Number(nextPaid.toFixed(2)),
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    setDoc(updated);
    onUpdateDb((prev) => ({
      ...prev,
      quotations: [updated, ...prev.quotations.filter((q) => q.id !== updated.id)].slice(0, 60),
      activityLog: appendActivity(prev, `حذف دفعة من المستند ${doc.quoteNumber}`),
    }));
    onNotify('تم حذف الدفعة وتحديث المتبقي.', 'info');
  };

  const getSigPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleSigDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    sigDrawingRef.current = true;
    sigHasInkRef.current = true;
    const { x, y } = getSigPos(e);
    ctx.strokeStyle = '#0B3B8C';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleSigMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!sigDrawingRef.current) return;
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getSigPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSigUp = () => {
    sigDrawingRef.current = false;
  };

  const clearSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    sigHasInkRef.current = false;
    setDoc((d) => ({ ...d, signatureDataUrl: undefined }));
    onNotify('تم مسح التوقيع.', 'info');
  };

  const saveSignaturePad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas || !sigHasInkRef.current) {
      onNotify('ارسم التوقيع أولاً داخل المربع ثم اضغط اعتماد التوقيع.', 'error');
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    setDoc((d) => ({ ...d, signatureDataUrl: dataUrl }));
    onNotify('تم اعتماد التوقيع الإلكتروني على المستند.', 'success');
  };

  const createNewDoc = (type: QuotationProDoc['docType']) => {
    setDoc(createDraftDoc(db.settings.exchangeRate, type));
    setActiveTab('info');
    onNotify(`تم إنشاء ${DOC_TYPE_LABELS[type].ar} جديد.`, 'info');
  };

  const duplicateDoc = (target: QuotationProDoc) => {
    const dup = hydrateDoc(
      {
        ...target,
        id: `doc-${Date.now()}`,
        quoteNumber: `${target.docType === 'invoice' ? 'INV' : target.docType === 'proforma' ? 'PRF' : 'JH'}-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        status: 'draft',
        payments: [],
        paidAmountUsd: 0,
        deliveryNote: undefined,
        linkedParentQuoteId: undefined,
        createdAt: new Date().toISOString(),
      },
      db.settings.exchangeRate
    );
    setDoc(dup);
    setActiveTab('info');
    onNotify('تم نسخ المستند برقم جديد جاهز للتعديل.', 'success');
  };

  const deleteSavedDoc = (id: string) => {
    onUpdateDb((prev) => {
      const target = prev.quotations.find((q) => q.id === id);
      return {
        ...prev,
        quotations: prev.quotations.filter((q) => q.id !== id),
        activityLog: target
          ? appendActivity(prev, `حذف المستند ${target.quoteNumber} — ${target.customerName}`)
          : prev.activityLog,
        trash: target
          ? [
              {
                id: `tr-q-${Date.now()}`,
                kind: 'quotation' as const,
                label: `${target.quoteNumber} — ${target.customerName}`,
                deletedAt: new Date().toISOString(),
                payload: target,
              },
              ...prev.trash,
            ].slice(0, 60)
          : prev.trash,
      };
    });
    onNotify('تم نقل المستند إلى سلة المحذوفات.', 'info');
  };

  const exportExcel = () => {
    const rows: (string | number)[][] = [
      [db.settings.companyNameAr, '', '', '', '', '', db.settings.companyNameEn],
      [`${DOC_TYPE_LABELS[doc.docType].ar} — ${DOC_TYPE_LABELS[doc.docType].en}`],
      ['رقم المستند:', doc.quoteNumber, 'تاريخ الإصدار:', doc.issueDate, 'صالح لغاية:', doc.expiryDate],
      ['العميل:', doc.customerName, 'الشركة:', doc.customerCompany || '-', 'الهاتف:', doc.customerPhone],
      ['العنوان:', doc.customerAddress, 'طريقة الدفع:', doc.paymentMethod || '-', 'العملة:', doc.currency],
      [],
      ['#', 'اسم المنتج (عربي)', 'البراند / الوكالة', 'المواصفات', 'الوحدة', 'الكمية', 'سعر الوحدة ($)', 'الإجمالي ($)'],
      ...doc.items.map((it, idx) => [
        idx + 1,
        it.nameAr,
        it.brand || '-',
        it.specs,
        it.unit || 'قطعة',
        it.quantity,
        it.unitPriceUsd,
        it.quantity * it.unitPriceUsd,
      ]),
      [],
      ['', '', '', '', '', '', 'المجموع الفرعي ($):', subtotalUsd],
      ['', '', '', '', '', '', 'الخصم ($):', doc.discountUsd],
      ['', '', '', '', '', '', `الضريبة (${doc.taxPercent}%):`, taxUsd],
      ['', '', '', '', '', '', 'أجور النقل ($):', doc.transportUsd],
      ['', '', '', '', '', '', 'الإجمالي النهائي ($):', totalUsd],
      ['', '', '', '', '', '', 'الإجمالي بالدينار (IQD):', Math.round(totalUsd * doc.exchangeRate)],
      [],
      ['الشروط:', doc.termsAr],
      ['الهاتف والواتساب:', db.settings.phone, 'الفروع:', db.branches.map((b) => b.addressAr).join(' | ')],
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 18 }, { wch: 34 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, doc.docType === 'invoice' ? 'Invoice' : 'Quotation');
    XLSX.writeFile(wb, `${doc.quoteNumber}_${doc.customerName.replace(/\s+/g, '_')}.xlsx`);
    onNotify('تم تصدير ملف Excel (.xlsx) بنجاح.', 'success');
  };

  const exportFullArchiveExcel = () => {
    const wb = XLSX.utils.book_new();

    const quoteRows = [
      ['الرقم', 'النوع', 'الحالة', 'التاريخ', 'الزبون', 'الهاتف', 'العملة', 'الإجمالي ($)', 'المدفوع ($)', 'المتبقي ($)'],
      ...db.quotations.map((q) => {
        const { totalUsd: qTot } = computeTotals(hydrateDoc(q, db.settings.exchangeRate));
        const paid = (q.payments || []).reduce((a, p) => a + (Number(p.amountUsd) || 0), 0);
        return [
          q.quoteNumber,
          DOC_TYPE_LABELS[q.docType].ar,
          STATUS_LABELS[q.status],
          q.issueDate,
          q.customerName,
          q.customerPhone || '',
          q.currency,
          Number(qTot.toFixed(2)),
          Number(paid.toFixed(2)),
          Number(Math.max(0, qTot - paid).toFixed(2)),
        ];
      }),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(quoteRows), 'Quotations');

    const prodRows = [
      ['الاسم عربي', 'الاسم إنجليزي', 'الماركة', 'الفئة', 'الكمية بالمخزون', 'حد التنبيه'],
      ...(db.productLibrary || []).map((p) => [
        p.nameAr,
        p.nameEn || '',
        p.brand,
        p.category,
        p.stockQty ?? '',
        p.minStockQty ?? '',
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(prodRows), 'Products');

    const warRows = [
      ['رقم الشهادة', 'السيريال', 'الزبون', 'الهاتف', 'المنتج', 'تاريخ الشراء', 'تاريخ الانتهاء', 'الحالة'],
      ...(db.warranties || []).map((w) => [
        w.certNo,
        w.serialNumber,
        w.customerName,
        w.customerPhone,
        w.productName,
        w.purchaseDate,
        w.expiryDate,
        w.status,
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(warRows), 'Warranties');

    const delRows = [
      ['رقم الفاتورة', 'الزبون', 'الهاتف', 'العنوان', 'التاريخ', 'المندوب', 'الحالة'],
      ...(db.deliveries || []).map((d) => [
        d.quoteNumber || '',
        d.customerName,
        d.customerPhone,
        d.address,
        d.deliveryDate,
        d.driverOrTech,
        d.status,
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(delRows), 'Deliveries');

    const wsRows = [
      ['رقم التذكرة', 'الزبون', 'الهاتف', 'الجهاز', 'المشكلة', 'التكلفة ($)', 'الحالة', 'تاريخ الاستلام'],
      ...(db.workshopTickets || []).map((t) => [
        t.ticketNo,
        t.customerName,
        t.customerPhone,
        t.deviceName,
        t.issueDescription,
        t.costUsd,
        t.status,
        t.receivedDate,
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(wsRows), 'Workshop');

    XLSX.writeFile(wb, `Jannah_Full_Archive_${new Date().toISOString().slice(0, 10)}.xlsx`);
    onNotify('تم تصدير أرشيف Excel الشامل (5 أوراق عمل)!', 'success');
  };

  const sendQuoteTelegram = async () => {
    if (sendingTg) return;
    setSendingTg(true);
    try {
      const lines = doc.items.map(
        (it, i) => `${i + 1}) ${it.nameAr}${it.brand ? ` (${it.brand})` : ''} × ${it.quantity} = ${fmtMoney(it.quantity * it.unitPriceUsd)}`
      );
      const text = `📄 ${DOC_TYPE_LABELS[doc.docType].ar} — ${db.settings.companyNameAr}\n🔢 الرقم: ${doc.quoteNumber}\n👤 العميل: ${doc.customerName}${doc.customerCompany ? ` (${doc.customerCompany})` : ''}\n📱 الهاتف: ${doc.customerPhone}\n\n${lines.join('\n')}\n\n💰 الإجمالي النهائي: ${fmtMoney(totalUsd)}\n📅 صالح لغاية: ${doc.expiryDate}\n🚚 توصيل مجاني داخل بغداد | 📞 ${db.settings.phone}`;
      const res = await fetch('/api/publish/telegram-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error || 'تعذر الإرسال — تأكد من إعداد TELEGRAM_BOT_TOKEN وTELEGRAM_CHAT_ID في ملف .env.', 'error');
      } else {
        onNotify(`تم إرسال ملخص ${DOC_TYPE_LABELS[doc.docType].ar} (${doc.quoteNumber}) إلى تليجرام.`, 'success');
      }
    } catch {
      onNotify('فشل الاتصال بخدمة إرسال تليجرام.', 'error');
    } finally {
      setSendingTg(false);
    }
  };

  const exportWhatsappPng = async () => {
    try {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const canvas = document.createElement('canvas');
      const W = 1080;
      const rowH = 72;
      const extraRows =
        (doc.discountUsd > 0 ? 1 : 0) +
        (doc.taxPercent > 0 ? 1 : 0) +
        (doc.transportUsd > 0 ? 1 : 0) +
        (paidTotalUsd > 0 ? 2 : 0);
      const H = Math.max(1180, 680 + doc.items.length * rowH + extraRows * 32 + 270);
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, '#0B3B8C');
      grad.addColorStop(1, '#059669');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 16);

      const logoImg = await loadImg(STUDIO_ASSETS.logoOfficial);
      if (logoImg) {
        const ar = Math.min(116 / logoImg.naturalWidth, 116 / logoImg.naturalHeight);
        const lw = logoImg.naturalWidth * ar;
        const lh = logoImg.naturalHeight * ar;
        ctx.drawImage(logoImg, W - 56 - lw, 42 + (116 - lh) / 2, lw, lh);
      }

      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0B1B34';
      ctx.font = '800 36px Cairo, sans-serif';
      ctx.fillText(db.settings.companyNameAr, W - 192, 86);
      ctx.fillStyle = '#475569';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText(db.settings.companyNameEn, W - 192, 116);
      ctx.fillStyle = '#059669';
      ctx.font = '800 20px "IBM Plex Mono", monospace';
      ctx.fillText(`Tel / WhatsApp: ${db.settings.phone}`, W - 192, 148);

      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0B3B8C';
      ctx.font = '800 28px Cairo, sans-serif';
      ctx.fillText(DOC_TYPE_LABELS[doc.docType].en, 56, 82);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 21px "IBM Plex Mono", monospace';
      ctx.fillText(`#${doc.quoteNumber}`, 56, 114);
      ctx.fillStyle = '#64748B';
      ctx.font = '600 16px "IBM Plex Mono", monospace';
      ctx.fillText(`${doc.issueDate}  →  ${doc.expiryDate}`, 56, 144);

      let y = 186;
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(56, y, W - 112, 78, 14);
      ctx.fill();
      ctx.stroke();

      const partnerLogos = OFFICIAL_BRAND_LOGOS.slice(1);
      const cellW = (W - 140) / partnerLogos.length;
      for (let i = 0; i < partnerLogos.length; i++) {
        const pImg = await loadImg(partnerLogos[i].url);
        if (pImg) {
          const ar = Math.min((cellW - 24) / pImg.naturalWidth, 52 / pImg.naturalHeight);
          const pw = pImg.naturalWidth * ar;
          const ph = pImg.naturalHeight * ar;
          ctx.drawImage(pImg, 70 + i * cellW + (cellW - pw) / 2, y + (78 - ph) / 2, pw, ph);
        }
      }

      y += 98;
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.roundRect(56, y, W - 112, 92, 14);
      ctx.fill();
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 23px Cairo, sans-serif';
      ctx.fillText(`العميل: ${doc.customerName}${doc.customerCompany ? ` (${doc.customerCompany})` : ''}`, W - 82, y + 38);
      ctx.fillStyle = '#334155';
      ctx.font = '600 18px Cairo, sans-serif';
      ctx.fillText(`الهاتف: ${doc.customerPhone}   |   العنوان: ${doc.customerAddress}   |   الدفع: ${doc.paymentMethod || 'نقداً'}`, W - 82, y + 72);

      y += 114;
      ctx.fillStyle = '#0B3B8C';
      ctx.beginPath();
      ctx.roundRect(56, y, W - 112, 52, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 19px Cairo, sans-serif';
      ctx.fillText('المنتج والمواصفات', W - 82, y + 33);
      ctx.fillText('الوكالة', W - 490, y + 33);
      ctx.fillText('الكمية', 310, y + 33);
      ctx.textAlign = 'left';
      ctx.fillText('الإجمالي', 82, y + 33);

      y += 56;
      doc.items.forEach((it, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        ctx.fillRect(56, y, W - 112, rowH);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(56, y + rowH);
        ctx.lineTo(W - 56, y + rowH);
        ctx.stroke();

        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0F172A';
        ctx.font = '700 20px Cairo, sans-serif';
        ctx.fillText(it.nameAr.slice(0, 30), W - 82, y + 30);
        ctx.fillStyle = '#64748B';
        ctx.font = '500 14px Cairo, sans-serif';
        ctx.fillText((it.specs || '').slice(0, 42), W - 82, y + 54);
        ctx.fillStyle = '#1D4ED8';
        ctx.font = '700 16px "IBM Plex Mono", monospace';
        ctx.fillText(it.brand || '-', W - 490, y + 40);
        ctx.fillStyle = '#0F172A';
        ctx.fillText(`${it.quantity} ${it.unit || ''}`.trim(), 310, y + 40);
        ctx.textAlign = 'left';
        ctx.font = '800 19px "IBM Plex Mono", monospace';
        ctx.fillText(fmtMoney(it.quantity * it.unitPriceUsd), 82, y + 40);
        y += rowH;
      });

      y += 26;
      // Breakdown box (left) + QR (right)
      if (doc.showQr && qrDataUrl) {
        const qrImg = await loadImg(qrDataUrl);
        if (qrImg) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(W - 224, y, 168, 168, 14);
          ctx.fill();
          ctx.stroke();
          ctx.drawImage(qrImg, W - 216, y + 8, 152, 152);
        }
      }

      const breakdownH = 148 + extraRows * 30;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(56, y, 520, breakdownH, 18);
      ctx.fill();

      let by = y + 36;
      ctx.direction = 'rtl';
      const drawSummaryLine = (label: string, val: string, color = '#CBD5E1') => {
        ctx.textAlign = 'right';
        ctx.fillStyle = color;
        ctx.font = '600 17px Cairo, sans-serif';
        ctx.fillText(label, 548, by);
        ctx.textAlign = 'left';
        ctx.font = '700 17px "IBM Plex Mono", monospace';
        ctx.fillText(val, 84, by);
        by += 30;
      };
      drawSummaryLine('المجموع الفرعي:', fmtMoney(subtotalUsd));
      if (doc.discountUsd > 0) drawSummaryLine('الخصم:', `-${fmtMoney(doc.discountUsd)}`, '#FDA4AF');
      if (doc.taxPercent > 0) drawSummaryLine(`الضريبة (${doc.taxPercent}%):`, fmtMoney(taxUsd));
      if (doc.transportUsd > 0) drawSummaryLine('أجور النقل:', fmtMoney(doc.transportUsd));

      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(84, by - 12);
      ctx.lineTo(548, by - 12);
      ctx.stroke();

      by += 18;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6EE7B7';
      ctx.font = '800 21px Cairo, sans-serif';
      ctx.fillText('الإجمالي النهائي:', 548, by);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "IBM Plex Mono", monospace';
      ctx.fillText(fmtMoney(totalUsd), 84, by + 2);

      if (paidTotalUsd > 0) {
        by += 28;
        drawSummaryLine('المدفوع:', fmtMoney(paidTotalUsd), '#34D399');
        drawSummaryLine('المتبقي:', fmtMoney(remainingUsd), remainingUsd <= 0 ? '#6EE7B7' : '#FCD34D');
      }

      by += 26;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 15px Cairo, sans-serif';
      ctx.fillText('توصيل مجاني داخل بغداد · فحص وتشغيل مضمون قبل التسليم', 548, by);

      if (doc.signatureDataUrl) {
        const sigImg = await loadImg(doc.signatureDataUrl);
        if (sigImg) {
          ctx.drawImage(sigImg, W - 440, y + 40, 190, 82);
          ctx.direction = 'rtl';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#475569';
          ctx.font = '700 14px Cairo, sans-serif';
          ctx.fillText('التوقيع الإلكتروني المعتمد', W - 345, y + 138);
        }
      }

      // Terms & branches footer
      y = Math.max(y + breakdownH, y + 180) + 28;
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = '600 16px Cairo, sans-serif';
      ctx.fillText(`الشروط: ${(doc.termsAr || '').slice(0, 110)}`, W - 56, y);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 14px Cairo, sans-serif';
      ctx.fillText(db.branches.map((b) => b.addressAr).join('  |  ').slice(0, 130), W - 56, y + 28);

      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.font = '600 14px "IBM Plex Mono", monospace';
      ctx.direction = 'ltr';
      ctx.fillText(
        `JANAT AL-HARITH CO · ${db.settings.phone}`,
        W / 2,
        H - 28
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.quoteNumber}_WhatsApp.png`;
      a.click();
      onNotify('تم تصدير صورة عرض السعر عالية الدقة لواتساب.', 'success');
    } catch {
      onNotify('تعذر إنشاء صورة PNG.', 'error');
    }
  };

  const isDarkTemplate = doc.template === 'ultra-dark';
  const inputCls =
    'w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs text-[var(--studio-text)] focus:border-[var(--accent-primary)] focus:outline-none transition';

  const editorTabs: { id: EditorTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'info', label: 'البيانات والزبون', icon: FileText },
    { id: 'items', label: 'المنتجات والتسعير', icon: Package, count: doc.items.length },
    { id: 'terms', label: 'الخصم والشروط', icon: Settings2 },
    { id: 'archive', label: 'الأرشيف', icon: Archive, count: db.quotations.length },
  ];

  const unpaidAlertCount = useMemo(
    () =>
      db.quotations.filter((q) => {
        const paid = (q.payments || []).reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
        const { totalUsd: qTotal } = computeTotals(q);
        return (q.docType === 'invoice' || q.status === 'approved') && q.status !== 'paid' && qTotal - paid > 0.5;
      }).length,
    [db.quotations]
  );

  const expiringWarrantiesCount = useMemo(() => {
    const now = Date.now();
    const soon = now + 30 * 86400000;
    return (db.warranties || []).filter((w) => {
      if (w.status !== 'active' || !w.expiryDate) return false;
      const t = Date.parse(w.expiryDate);
      return Number.isFinite(t) && t >= now && t <= soon;
    }).length;
  }, [db.warranties]);

  return (
    <div className="space-y-4 animate-view">
      {(unpaidAlertCount > 0 || expiringWarrantiesCount > 0) && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-200">
          <div className="flex flex-wrap items-center gap-3">
            {unpaidAlertCount > 0 && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>فواتير/طلبات بذمة متبقية: <strong className="font-mono-tech">{unpaidAlertCount}</strong></span>
              </span>
            )}
            {expiringWarrantiesCount > 0 && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>ضمانات تنتهي خلال 30 يوم: <strong className="font-mono-tech">{expiringWarrantiesCount}</strong></span>
              </span>
            )}
          </div>
          {unpaidAlertCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className="text-[10.5px] font-bold underline hover:opacity-80"
            >
              عرض الأرشيف
            </button>
          )}
        </div>
      )}
      {/* Calm Executive Top Bar */}
      <div className="no-print studio-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-black text-[var(--studio-text)]">
                {DOC_TYPE_LABELS[doc.docType].ar}
              </h2>
              <span className="font-mono-tech text-xs font-bold text-[var(--accent-primary)] whitespace-nowrap">
                {doc.quoteNumber}
              </span>
              <span className={`text-[11px] font-bold whitespace-nowrap ${STATUS_COLORS[doc.status]}`}>
                · {STATUS_LABELS[doc.status]}
              </span>
            </div>
            <p className="text-[11px] text-[var(--studio-muted)] font-mono-tech tabular-nums">
              {doc.customerName} · {doc.items.length} بند · الإجمالي: <strong className="text-emerald-500 dark:text-emerald-400">{fmtMoney(totalUsd)}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={saveDocument}
            className="btn-laser inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ</span>
          </button>
          <button
            type="button"
            onClick={() => setWaParserOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-2.5 py-2 text-xs font-bold text-violet-600 dark:text-violet-300 hover:bg-violet-500/25 whitespace-nowrap"
            title="لصق رسالة واتساب لتحويلها لعرض سعر تلقائياً"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>رسالة ← عرض</span>
          </button>
          <button
            type="button"
            onClick={() => setDoc((d) => ({ ...d, docLang: d.docLang === 'en' ? 'ar' : 'en' }))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-2 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:border-cyan-500/40 whitespace-nowrap"
            title="تبديل لغة الورقة عربي / إنجليزي"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{isEn ? 'AR' : 'EN'}</span>
          </button>
          {doc.docType !== 'invoice' && (
            <button
              type="button"
              onClick={convertToInvoice}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
              title="تحويل العرض إلى فاتورة مبيعات بضغطة واحدة"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>تحويل لفاتورة</span>
            </button>
          )}
          <button
            type="button"
            onClick={convertToDeliveryReceipt}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-xs font-bold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
            title="إنشاء وصل تسليم مواد"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>وصل تسليم</span>
          </button>
          <button
            type="button"
            onClick={handleCreateFullSalesCycle}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-2 text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
            title="إنشاء تذكرة ورشة + موعد توصيل + شهادة ضمان سنة واحدة بضغطة واحدة"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>ورشة + توصيل + ضمان</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-blue-500/40 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>طباعة / PDF</span>
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/40 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => void exportWhatsappPng()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:border-teal-500/40 whitespace-nowrap"
          >
            <ImageDown className="h-3.5 w-3.5" />
            <span>PNG</span>
          </button>
          <a
            href={waShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>واتساب</span>
          </a>
          <button
            type="button"
            onClick={() => void handleShareInteractiveLink()}
            disabled={sharingLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50 whitespace-nowrap"
            title="إنشاء رابط عرض سعر تفاعلي يوافق عليه الزبون من تلفونه"
          >
            {sharingLink ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{doc.shareToken ? 'تحديث رابط الزبون' : 'رابط للزبون'}</span>
          </button>
          <button
            type="button"
            onClick={() => void sendQuoteTelegram()}
            disabled={sendingTg}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 whitespace-nowrap"
          >
            {sendingTg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>تليجرام</span>
          </button>
        </div>
      </div>

      {waParserOpen && (
        <div className="no-print studio-panel rounded-2xl border border-violet-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-violet-300">لصق رسالة واتساب ← عرض سعر جاهز</h3>
              <p className="text-[11px] text-[var(--studio-muted)]">الصق رسالة الزبون (مثال: «السلام عليكم أريد مضختين غاطسة 2 حصان ومضخة حريق للبصرة 07701234567») وسأطابقها مع مخزنك فوراً.</p>
            </div>
            <button type="button" onClick={() => setWaParserOpen(false)} className="text-xs text-[var(--studio-muted)] hover:text-rose-400">إغلاق ×</button>
          </div>
          <textarea
            value={waRawText}
            onChange={(e) => setWaRawText(e.target.value)}
            rows={3}
            placeholder="الصق رسالة الزبون هنا..."
            className={inputCls}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const normalized = waRawText
                  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                  .trim();
                if (!normalized) {
                  onNotify('الصق رسالة الزبون أولاً.', 'error');
                  return;
                }
                const phoneMatch = normalized.match(/(07\d{9}|\+?964\s?7\d{9})/);
                const cities = ['بغداد', 'البصرة', 'الموصل', 'أربيل', 'النجف', 'كربلاء', 'بابل', 'ديالى', 'الأنبار', 'واسط', 'ميسان', 'ذي قار', 'كركوك', 'السليمانية', 'صلاح الدين'];
                const foundCity = cities.find((c) => normalized.includes(c));
                const lines = normalized.split(/[\n،,+]+|(?:\sو\s)/).map((s) => s.trim()).filter(Boolean);
                const parsedItems: QuotationProItem[] = [];
                for (const line of lines) {
                  const low = line.toLowerCase();
                  let qty = 1;
                  if (/(مضختين|قطعتين|عدد\s*2|اثنين|اثنتين|جهازين|ماطورين)/.test(low)) qty = 2;
                  else if (/(ثلاث|ثلاثة|عدد\s*3)/.test(low)) qty = 3;
                  else {
                    const m = low.match(/\b(\d{1,3})\b/);
                    if (m && !line.includes('07')) qty = Math.max(1, Number(m[1]) || 1);
                  }
                  const matchedProd = db.productLibrary.find((p) => {
                    const words = `${p.nameAr} ${p.nameEn} ${p.category} ${p.brand}`
                      .toLowerCase()
                      .split(/\s+/)
                      .filter((w) => w.length >= 3);
                    const hits = words.filter((w) => low.includes(w));
                    return hits.length >= 2 || (p.category && low.includes(p.category.split(' ')[1] || p.category));
                  });
                  if (matchedProd) {
                    parsedItems.push({
                      id: `wa-${Date.now()}-${parsedItems.length}`,
                      nameAr: matchedProd.nameAr,
                      nameEn: matchedProd.nameEn,
                      brand: matchedProd.brand,
                      specs: matchedProd.specs,
                      imageUrl: matchedProd.imageUrl,
                      quantity: qty,
                      unitPriceUsd:
                        typeof matchedProd.unitPriceUsd === 'number' && matchedProd.unitPriceUsd > 0
                          ? matchedProd.unitPriceUsd
                          : 100,
                    });
                  }
                }
                if (parsedItems.length === 0) {
                  parsedItems.push({
                    id: `wa-${Date.now()}-0`,
                    nameAr: normalized.slice(0, 80),
                    nameEn: 'Requested Item',
                    specs: normalized.slice(0, 140),
                    quantity: 1,
                    unitPriceUsd: 0,
                  });
                }
                setDoc((prev) => ({
                  ...prev,
                  customerPhone: phoneMatch ? phoneMatch[1].replace(/\s+/g, '') : prev.customerPhone,
                  customerAddress: foundCity || prev.customerAddress,
                  notesAr: normalized.slice(0, 260),
                  items: parsedItems,
                }));
                setWaParserOpen(false);
                setWaRawText('');
                setActiveTab('items');
                onNotify(`تم تجهيز عرض السعر (${parsedItems.length} بند) من رسالة الواتساب!`, 'success');
              }}
              className="rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-black text-white"
            >
              تحويل وتعبئة عرض السعر فوراً
            </button>
          </div>
        </div>
      )}

      {lastShareUrl && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-[11px]">
          <span className="truncate font-mono-tech text-cyan-700 dark:text-cyan-200 max-w-[68%]" dir="ltr">
            {lastShareUrl}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(lastShareUrl);
                onNotify('تم نسخ الرابط التفاعلي.', 'success');
              }}
              className="rounded-lg bg-cyan-600 px-2.5 py-1 font-bold text-white hover:bg-cyan-500"
            >
              نسخ
            </button>
            <a
              href={`https://wa.me/${(doc.customerPhone || db.settings.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(
                `السلام عليكم أستاذ ${doc.customerName}، تفضل رابط عرض السعر التفاعلي رقم ${doc.quoteNumber} من ${db.settings.companyNameAr} (تگدر تضغط موافق مباشرة):\n${lastShareUrl}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-500"
            >
              إرسال واتساب
            </a>
          </div>
        </div>
      )}

      {/* Main Split Workspace: 4-Tab Editor + Pure Live Corporate A4 Preview */}
      <div className="grid gap-5 xl:grid-cols-12 items-start">
        {/* Editor Pane */}
        <div className="no-print studio-panel rounded-2xl overflow-hidden xl:col-span-5">
          {/* 4-Tab Switcher */}
          <div className="grid grid-cols-4 border-b border-[var(--studio-border)] bg-[var(--studio-bg)]/50">
            {editorTabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 px-2 py-2.5 text-[10.5px] font-bold transition whitespace-nowrap border-b-2 ${
                    isActive
                      ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--studio-elevated)]/60'
                      : 'border-transparent text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t.label}
                    {typeof t.count === 'number' ? ` (${t.count})` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-4 max-h-[780px] overflow-y-auto space-y-4">
            {/* TAB 1: INFO & CUSTOMER */}
            {activeTab === 'info' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5 pb-3 border-b border-[var(--studio-border)]">
                  <button
                    type="button"
                    onClick={() => createNewDoc('quotation')}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--studio-text)] hover:border-blue-500/40 whitespace-nowrap"
                  >
                    + عرض سعر جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => createNewDoc('invoice')}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 text-[11px] font-bold text-emerald-500 hover:border-emerald-500/40 whitespace-nowrap"
                  >
                    + فاتورة
                  </button>
                  <button
                    type="button"
                    onClick={() => createNewDoc('proforma')}
                    className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 text-[11px] font-bold text-sky-500 hover:border-sky-500/40 whitespace-nowrap"
                  >
                    + أولية
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateDoc(doc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--studio-muted)] hover:text-[var(--studio-text)] whitespace-nowrap"
                  >
                    <CopyPlus className="h-3 w-3" /> نسخ
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>نوع المستند</span>
                    <select
                      value={doc.docType}
                      onChange={(e) => setDoc((d) => ({ ...d, docType: e.target.value as QuotationProDoc['docType'] }))}
                      className={inputCls}
                    >
                      <option value="quotation">عرض سعر رسمي</option>
                      <option value="invoice">فاتورة مبيعات</option>
                      <option value="proforma">فاتورة أولية</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>حالة المستند</span>
                    <select
                      value={doc.status}
                      onChange={(e) => setDoc((d) => ({ ...d, status: e.target.value as QuotationProDoc['status'] }))}
                      className={inputCls}
                    >
                      <option value="draft">مسودة</option>
                      <option value="sent">مُرسل</option>
                      <option value="approved">مؤكد</option>
                      <option value="paid">مدفوع</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>رقم المستند</span>
                    <input
                      value={doc.quoteNumber}
                      onChange={(e) => setDoc((d) => ({ ...d, quoteNumber: e.target.value }))}
                      className={`${inputCls} font-mono-tech`}
                    />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>قالب الطباعة</span>
                    <select
                      value={doc.template}
                      onChange={(e) => setDoc((d) => ({ ...d, template: e.target.value as QuotationProDoc['template'] }))}
                      className={inputCls}
                    >
                      <option value="corporate-blue">أزرق رسمي (A4)</option>
                      <option value="classic-print">كلاسيك أبيض</option>
                      <option value="ultra-dark">داكن فاخر</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>تاريخ الإصدار</span>
                    <input
                      type="date"
                      value={doc.issueDate}
                      onChange={(e) => setDoc((d) => ({ ...d, issueDate: e.target.value }))}
                      className={`${inputCls} font-mono-tech`}
                    />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>صالح لغاية</span>
                    <input
                      type="date"
                      value={doc.expiryDate}
                      onChange={(e) => setDoc((d) => ({ ...d, expiryDate: e.target.value }))}
                      className={`${inputCls} font-mono-tech`}
                    />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>العملة</span>
                    <select
                      value={doc.currency}
                      onChange={(e) => setDoc((d) => ({ ...d, currency: e.target.value as 'USD' | 'IQD' }))}
                      className={inputCls}
                    >
                      <option value="USD">دولار USD ($)</option>
                      <option value="IQD">دينار عراقي IQD</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>سعر الصرف (د.ع / $)</span>
                    <input
                      type="number"
                      min={100}
                      step={10}
                      value={doc.exchangeRate}
                      onChange={(e) => setDoc((d) => ({ ...d, exchangeRate: Math.max(100, Number(e.target.value) || 1500) }))}
                      className={`${inputCls} font-mono-tech tabular-nums`}
                    />
                  </label>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 px-2.5 py-2 text-[10.5px]">
                    <div className="flex items-center gap-1">
                      <span className="text-[var(--studio-muted)] font-semibold">صرف سريع:</span>
                      {[1500, 1510, 1520, 1530].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setDoc((d) => ({ ...d, exchangeRate: rate }))}
                          className={`rounded-md px-1.5 py-0.5 font-mono-tech font-bold border transition ${
                            doc.exchangeRate === rate
                              ? 'border-[var(--laser-2)] bg-[var(--laser-1)] text-white'
                              : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                          }`}
                        >
                          {rate}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono-tech tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                      ربح تقديري ({calcMarginPct}%): ${(totalUsd * (calcMarginPct / 100)).toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--studio-border)] space-y-3">
                  <div className="text-[11px] font-black text-[var(--studio-text)]">بيانات العميل</div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="col-span-2 space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                      <span>اسم الزبون / الجهة</span>
                      <input
                        value={doc.customerName}
                        onChange={(e) => setDoc((d) => ({ ...d, customerName: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                      <span>الشركة (اختياري)</span>
                      <input
                        value={doc.customerCompany || ''}
                        onChange={(e) => setDoc((d) => ({ ...d, customerCompany: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                      <span>رقم الهاتف</span>
                      <input
                        value={doc.customerPhone}
                        onChange={(e) => setDoc((d) => ({ ...d, customerPhone: e.target.value }))}
                        className={`${inputCls} font-mono-tech`}
                      />
                    </label>
                    <label className="col-span-2 space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                      <span>العنوان</span>
                      <input
                        value={doc.customerAddress}
                        onChange={(e) => setDoc((d) => ({ ...d, customerAddress: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="col-span-2 space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                      <span>طريقة الدفع</span>
                      <input
                        value={doc.paymentMethod || ''}
                        onChange={(e) => setDoc((d) => ({ ...d, paymentMethod: e.target.value }))}
                        placeholder="نقداً عند التسليم / تحويل مصرفي"
                        className={inputCls}
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PRODUCTS & PRICING */}
            {activeTab === 'items' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={addItem}
                    className="btn-laser inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة بند</span>
                  </button>
                  {db.productLibrary.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const p = db.productLibrary.find((item) => item.id === e.target.value);
                        if (p) addFromLibrary(p);
                        e.target.value = '';
                      }}
                      className="flex-1 min-w-[160px] rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400"
                    >
                      <option value="">+ سحب من المكتبة الذكية...</option>
                      {db.productLibrary.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameAr} — {p.brand}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Collapsible Quick Profit Margin Calculator */}
                <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 p-3">
                  <button
                    type="button"
                    onClick={() => setShowCalc((s) => !s)}
                    className="w-full flex items-center justify-between text-[11px] font-bold text-cyan-600 dark:text-cyan-400"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Calculator className="h-3.5 w-3.5" /> حاسبة هامش الربح (USD ↔ IQD)
                    </span>
                    <span>{showCalc ? 'إخفاء' : 'فتح'}</span>
                  </button>
                  {showCalc && (
                    <div className="mt-3 grid grid-cols-3 gap-2 items-end">
                      <label className="space-y-1 text-[10px] text-[var(--studio-muted)]">
                        <span>التكلفة ($)</span>
                        <input
                          type="number"
                          min={0}
                          value={calcCostUsd}
                          onChange={(e) => setCalcCostUsd(Number(e.target.value) || 0)}
                          className={`${inputCls} font-mono-tech py-1.5`}
                        />
                      </label>
                      <label className="space-y-1 text-[10px] text-[var(--studio-muted)]">
                        <span>الربح (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          value={calcMarginPct}
                          onChange={(e) => setCalcMarginPct(Number(e.target.value) || 0)}
                          className={`${inputCls} font-mono-tech py-1.5`}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const price = Number((calcCostUsd * (1 + calcMarginPct / 100)).toFixed(2));
                          setDoc((d) => ({
                            ...d,
                            items: [
                              ...d.items,
                              {
                                id: `qi-calc-${Date.now()}`,
                                nameAr: 'منتج مسعّر جديد',
                                nameEn: 'Priced Item',
                                specs: `تكلفة $${calcCostUsd} + هامش ${calcMarginPct}%`,
                                unit: 'قطعة',
                                quantity: 1,
                                unitPriceUsd: price,
                              },
                            ],
                          }));
                          onNotify(`تمت إضافة بند بسعر $${price}.`, 'success');
                        }}
                        className="rounded-xl bg-emerald-600 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-emerald-500 whitespace-nowrap"
                      >
                        +${(calcCostUsd * (1 + calcMarginPct / 100)).toFixed(0)}
                      </button>
                      <div className="col-span-3 text-[10.5px] font-mono-tech text-[var(--studio-muted)] flex justify-between pt-1">
                        <span>سعر البيع: <strong className="text-emerald-500">${(calcCostUsd * (1 + calcMarginPct / 100)).toFixed(2)}</strong></span>
                        <span>≈ {Math.round(calcCostUsd * (1 + calcMarginPct / 100) * doc.exchangeRate).toLocaleString('en-US')} د.ع</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Clean Item Row Cards */}
                <div className="space-y-2.5">
                  {doc.items.map((it, idx) => (
                    <div
                      key={it.id}
                      className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)]/50 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[10.5px] font-bold text-[var(--studio-muted)]">
                          بند #{idx + 1} · <span className="text-emerald-500">{fmtMoney(it.quantity * it.unitPriceUsd)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          disabled={doc.items.length <= 1}
                          className="text-[var(--studio-muted)] hover:text-rose-500 disabled:opacity-30"
                          title="حذف البند"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={it.nameAr}
                        onChange={(e) => updateItem(it.id, { nameAr: e.target.value })}
                        placeholder="اسم المنتج بالعربي"
                        className={`${inputCls} font-semibold`}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={it.brand || ''}
                          onChange={(e) => updateItem(it.id, { brand: e.target.value })}
                          className={inputCls}
                        >
                          <option value="">الوكالة / البراند</option>
                          {PARTNER_BRANDS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                        <input
                          value={it.unit || 'قطعة'}
                          onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                          placeholder="الوحدة (قطعة)"
                          className={inputCls}
                        />
                      </div>
                      <input
                        value={it.specs}
                        onChange={(e) => updateItem(it.id, { specs: e.target.value })}
                        placeholder="المواصفات الفنية / الضمان"
                        className={inputCls}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-0.5 text-[10px] text-[var(--studio-muted)]">
                          <span>الكمية</span>
                          <input
                            type="number"
                            min={1}
                            value={it.quantity}
                            onChange={(e) => updateItem(it.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                            className={`${inputCls} font-mono-tech tabular-nums`}
                          />
                        </label>
                        <label className="space-y-0.5 text-[10px] text-[var(--studio-muted)]">
                          <span>سعر الوحدة ($)</span>
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={it.unitPriceUsd}
                            onChange={(e) => updateItem(it.id, { unitPriceUsd: Math.max(0, Number(e.target.value) || 0) })}
                            className={`${inputCls} font-mono-tech tabular-nums`}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: DISCOUNT, TAX & TERMS */}
            {activeTab === 'terms' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>الخصم ($)</span>
                    <input
                      type="number"
                      min={0}
                      value={doc.discountUsd}
                      onChange={(e) => setDoc((d) => ({ ...d, discountUsd: Math.max(0, Number(e.target.value) || 0) }))}
                      className={`${inputCls} font-mono-tech tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>النقل ($)</span>
                    <input
                      type="number"
                      min={0}
                      value={doc.transportUsd}
                      onChange={(e) => setDoc((d) => ({ ...d, transportUsd: Math.max(0, Number(e.target.value) || 0) }))}
                      className={`${inputCls} font-mono-tech tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                    <span>الضريبة (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={doc.taxPercent}
                      onChange={(e) => setDoc((d) => ({ ...d, taxPercent: Math.max(0, Number(e.target.value) || 0) }))}
                      className={`${inputCls} font-mono-tech tabular-nums`}
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                  <span>شروط وملاحظات العرض (تظهر أسفل الورقة)</span>
                  <textarea
                    rows={4}
                    value={doc.termsAr}
                    onChange={(e) => setDoc((d) => ({ ...d, termsAr: e.target.value }))}
                    className={`${inputCls} resize-y leading-relaxed`}
                  />
                </label>

                <label className="block space-y-1 text-[11px] font-semibold text-[var(--studio-muted)]">
                  <span>اسم الموقّع / الجهة المعتمدة</span>
                  <input
                    value={doc.signatoryName}
                    onChange={(e) => setDoc((d) => ({ ...d, signatoryName: e.target.value }))}
                    className={inputCls}
                  />
                </label>

                <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)] text-xs text-[var(--studio-text)]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.showBannerHeader}
                      onChange={(e) => setDoc((d) => ({ ...d, showBannerHeader: e.target.checked }))}
                      className="accent-blue-500 h-4 w-4"
                    />
                    <span>إظهار بانر جنة الحارث أعلى الـ PDF</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.showStamp}
                      onChange={(e) => setDoc((d) => ({ ...d, showStamp: e.target.checked }))}
                      className="accent-blue-500 h-4 w-4"
                    />
                    <span>إظهار الختم الرسمي</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.showQr}
                      onChange={(e) => setDoc((d) => ({ ...d, showQr: e.target.checked }))}
                      className="accent-emerald-500 h-4 w-4"
                    />
                    <span>إظهار رمز QR Code للتحقق</span>
                  </label>
                </div>

                {/* E-Signature Pad */}
                <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--studio-text)]">
                      <PenTool className="h-3.5 w-3.5 text-blue-500" />
                      التوقيع الإلكتروني الحي (بالماوس أو اللمس)
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={clearSignaturePad}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] px-2 py-1 text-[10px] font-semibold text-[var(--studio-muted)] hover:text-rose-500"
                      >
                        <Eraser className="h-3 w-3" /> مسح
                      </button>
                      <button
                        type="button"
                        onClick={saveSignaturePad}
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-500"
                      >
                        اعتماد التوقيع
                      </button>
                    </div>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={420}
                    height={120}
                    onPointerDown={handleSigDown}
                    onPointerMove={handleSigMove}
                    onPointerUp={handleSigUp}
                    onPointerLeave={handleSigUp}
                    className="w-full h-24 rounded-xl border border-dashed border-blue-500/40 bg-white touch-none cursor-crosshair"
                  />
                  {doc.signatureDataUrl && (
                    <div className="text-[10.5px] text-emerald-500 font-semibold">
                      تم حفظ التوقيع الإلكتروني ويظهر الآن أسفل الفاتورة.
                    </div>
                  )}
                </div>

                {/* Partial Payments & Installments Ledger */}
                <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="flex items-center gap-1.5 text-[var(--studio-text)]">
                      <Wallet className="h-3.5 w-3.5 text-emerald-500" />
                      سجل الدفعات والأقساط
                    </span>
                    <span className="font-mono-tech text-emerald-500 tabular-nums">{paidPercent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--studio-bg)]">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10.5px] font-mono-tech tabular-nums">
                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-1.5">
                      المدفوع: <strong className="text-emerald-500">{fmtMoney(paidTotalUsd)}</strong>
                    </div>
                    <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5">
                      المتبقي: <strong className="text-amber-500">{fmtMoney(remainingUsd)}</strong>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="المبلغ ($)"
                      className={`${inputCls} font-mono-tech tabular-nums`}
                    />
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className={`${inputCls} font-mono-tech`}
                    />
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={inputCls}>
                      <option value="نقداً">نقداً</option>
                      <option value="زين كاش">زين كاش</option>
                      <option value="ماستركارد / فيزا">ماستركارد / فيزا</option>
                      <option value="حوالة بنكية">حوالة بنكية</option>
                    </select>
                    <input
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="ملاحظة (اختياري)"
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addPayment}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> تسجيل دفعة جديدة
                  </button>
                  {paymentsList.length > 0 && (
                    <div className="space-y-1.5">
                      {paymentsList.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)]/60 px-2.5 py-1.5 text-[10.5px]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono-tech font-bold text-emerald-500 tabular-nums">
                              ${p.amountUsd.toFixed(2)}
                            </span>
                            <span className="mx-1.5 opacity-60">·</span>
                            <span>{p.method}</span>
                            {p.note && <span className="text-[var(--studio-muted)]"> — {p.note}</span>}
                            <div className="font-mono-tech text-[9.5px] text-[var(--studio-muted)]">{p.date}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePayment(p.id)}
                            className="text-[var(--studio-muted)] hover:text-rose-500 shrink-0"
                            title="حذف الدفعة"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: ARCHIVE & FOLLOW-UP */}
            {activeTab === 'archive' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-[11px]">
                  <span className="font-bold text-cyan-700 dark:text-cyan-300">
                    متابعة موافقات الروابط التفاعلية ({db.quotations.filter((q) => q.shareToken).length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const firstCust = doc.customerName || db.quotations[0]?.customerName || '';
                        if (!firstCust) {
                          onNotify('لا يوجد زبائن محفوظون لعرض كشف الحساب.', 'info');
                          return;
                        }
                        setStatementCustomer(firstCust);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1 text-[10.5px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white transition"
                      title="كشف حساب زبون قابل للطباعة والإرسال عبر واتساب"
                    >
                      <FileText className="h-3 w-3" />
                      <span>كشف حساب</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportFullArchiveExcel}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
                      title="تصدير الفواتير والمنتجات والضمانات والتوصيل والورشة بملف Excel واحد"
                    >
                      <FileSpreadsheet className="h-3 w-3" />
                      <span>Excel شامل</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncingApprovals}
                      onClick={() => void handleSyncCloudApprovals()}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${syncingApprovals ? 'animate-spin' : ''}`} />
                      <span>تحديث</span>
                    </button>
                  </div>
                </div>

                {/* Real Monthly Revenue & Margin Estimator */}
                {(() => {
                  const thisMonth = new Date().toISOString().slice(0, 7);
                  const monthDocs = db.quotations.filter(
                    (q) => (q.issueDate || q.createdAt || '').startsWith(thisMonth) && (q.docType === 'invoice' || q.status === 'paid' || q.status === 'approved')
                  );
                  const monthRevenue = monthDocs.reduce((a, q) => a + computeTotals(hydrateDoc(q, db.settings.exchangeRate)).totalUsd, 0);
                  const monthCollected = monthDocs.reduce((a, q) => a + (q.payments || []).reduce((s, p) => s + (Number(p.amountUsd) || 0), 0), 0);
                  const estProfit = monthRevenue * (Math.max(0, Math.min(80, calcMarginPct)) / 100);
                  const expiringSoon = (db.warranties || []).filter((w) => {
                    if (w.status !== 'active' || !w.expiryDate) return false;
                    const t = Date.parse(w.expiryDate);
                    return Number.isFinite(t) && t >= Date.now() && t <= Date.now() + 30 * 86400000;
                  });
                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                        <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-2.5">
                          <div className="text-[var(--studio-muted)]">مبيعات الشهر ({monthDocs.length})</div>
                          <div className="mt-0.5 font-mono-tech text-xs font-black text-emerald-500 tabular-nums">${monthRevenue.toFixed(0)}</div>
                        </div>
                        <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-2.5">
                          <div className="text-[var(--studio-muted)]">المحصّل فعلياً</div>
                          <div className="mt-0.5 font-mono-tech text-xs font-black text-cyan-500 tabular-nums">${monthCollected.toFixed(0)}</div>
                        </div>
                        <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 p-2.5">
                          <div className="text-[var(--studio-muted)]">ربح تقديري ({calcMarginPct}%)</div>
                          <div className="mt-0.5 font-mono-tech text-xs font-black text-amber-400 tabular-nums">${estProfit.toFixed(0)}</div>
                        </div>
                      </div>
                      {expiringSoon.length > 0 && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-1.5 text-[10.5px]">
                          <div className="font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>ضمانات تنتهي قريباً ({expiringSoon.length})</span>
                          </div>
                          {expiringSoon.slice(0, 4).map((w) => {
                            const waPhone = (w.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
                            const msg = encodeURIComponent(
                              `السلام عليكم أستاذ ${w.customerName}، نود تذكيركم بأن ضمان (${w.productName}) شهادة رقم ${w.certNo} سينتهي بتاريخ ${w.expiryDate}. يسعدنا فحصه وتجديد الصيانة في شركة ${db.settings.companyNameAr}.`
                            );
                            return (
                              <div key={w.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--studio-bg)]/60 px-2 py-1">
                                <span className="truncate font-semibold">{w.customerName} · {w.expiryDate}</span>
                                <a
                                  href={`https://wa.me/${waPhone}?text=${msg}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 rounded bg-emerald-600 px-2 py-0.5 text-[9.5px] font-bold text-white hover:bg-emerald-500"
                                >
                                  تذكير واتساب
                                </a>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {(() => {
                  const unpaidDocs = db.quotations
                    .map((q) => {
                      const tot = computeTotals(hydrateDoc(q, db.settings.exchangeRate)).totalUsd;
                      const paid = (q.payments || []).reduce((a, p) => a + (Number(p.amountUsd) || 0), 0);
                      const rem = Math.max(0, tot - paid);
                      return { q, tot, paid, rem };
                    })
                    .filter((x) => x.rem > 0.5 && (x.q.docType === 'invoice' || x.paid > 0 || x.q.status === 'approved'));
                  if (unpaidDocs.length === 0) return null;
                  const totalDebt = unpaidDocs.reduce((a, x) => a + x.rem, 0);
                  return (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 space-y-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2 font-bold text-rose-600 dark:text-rose-300">
                        <span className="flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5 shrink-0" />
                          الذمم والأقساط المتبقية ({unpaidDocs.length})
                        </span>
                        <span className="font-mono-tech">${totalDebt.toFixed(2)}</span>
                      </div>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {unpaidDocs.slice(0, 6).map(({ q, rem }) => {
                          const waPhone = (q.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
                          const msg = encodeURIComponent(
                            `السلام عليكم أستاذ ${q.customerName}، تذكير لطيف بخصوص الرصيد المتبقي للمستند رقم ${q.quoteNumber} بمبلغ $${rem.toFixed(2)} (${Math.round(rem * q.exchangeRate).toLocaleString('en-US')} د.ع) لدى ${db.settings.companyNameAr}.`
                          );
                          return (
                            <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--studio-bg)]/60 px-2 py-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDoc(hydrateDoc(q, db.settings.exchangeRate));
                                  setActiveTab('terms');
                                }}
                                className="truncate text-start hover:underline"
                              >
                                <span className="font-bold text-[var(--studio-text)]">{q.customerName}</span>
                                <span className="ms-1.5 font-mono-tech text-rose-400">${rem.toFixed(0)}</span>
                              </button>
                              <a
                                href={`https://wa.me/${waPhone}?text=${msg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-500"
                              >
                                تذكير واتساب
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {overdueQuotes.length > 0 && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>متابعة: {overdueQuotes.length} عرض مرّ عليه 3 أيام أو أكثر</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {overdueQuotes.slice(0, 3).map((oq) => {
                        const waPhone = (oq.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
                        const msg = encodeURIComponent(
                          `السلام عليكم أستاذ ${oq.customerName}، نتواصل وياك بخصوص عرض السعر رقم ${oq.quoteNumber} من ${db.settings.companyNameAr}. إذا عندك أي استفسار أو تحتاج تعديل بالكميات حاضرين لخدمتك.`
                        );
                        return (
                          <a
                            key={oq.id}
                            href={`https://wa.me/${waPhone}?text=${msg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-500"
                          >
                            متابعة {oq.customerName.slice(0, 14)}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="relative">
                  <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-[var(--studio-muted)]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث برقم المستند أو اسم الزبون..."
                    className={`${inputCls} pr-9`}
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  {(['all', 'draft', 'sent', 'approved', 'paid'] as StatusFilter[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'bg-[var(--studio-bg)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                      }`}
                    >
                      {st === 'all' ? 'الكل' : STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {filteredSaved.length === 0 ? (
                    <p className="py-8 text-center text-[11px] text-[var(--studio-muted)]">
                      لا توجد مستندات مطابقة. اضغط «حفظ» لإضافة المستند الحالي للأرشيف.
                    </p>
                  ) : (
                    filteredSaved.map((q) => {
                      const qTotals = computeTotals(hydrateDoc(q, db.settings.exchangeRate));
                      const active = q.id === doc.id;
                      return (
                        <div
                          key={q.id}
                          onClick={() => setDoc(hydrateDoc(q, db.settings.exchangeRate))}
                          className={`cursor-pointer rounded-xl border p-3 text-xs transition ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--studio-border)] bg-[var(--studio-elevated)]/40 hover:border-blue-500/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech font-bold text-[var(--accent-primary)]">{q.quoteNumber}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  duplicateDoc(hydrateDoc(q, db.settings.exchangeRate));
                                }}
                                className="text-[var(--studio-muted)] hover:text-blue-400"
                                title="نسخ"
                              >
                                <CopyPlus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteSavedDoc(q.id);
                                }}
                                className="text-[var(--studio-muted)] hover:text-rose-500"
                                title="حذف"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 truncate font-semibold text-[var(--studio-text)]">{q.customerName}</div>
                          <div className="mt-1 flex items-center justify-between text-[10.5px] text-[var(--studio-muted)]">
                            <span>
                              {DOC_TYPE_LABELS[q.docType || 'quotation'].ar} ·{' '}
                              <span className={STATUS_COLORS[q.status || 'draft']}>{STATUS_LABELS[q.status || 'draft']}</span>
                            </span>
                            <span className="font-mono-tech font-bold text-emerald-500 tabular-nums">
                              ${qTotals.totalUsd.toFixed(0)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pure Corporate Live A4 Preview (Zero input clutter!) */}
        <div className="xl:col-span-7">
          <div
            dir={isEn ? 'ltr' : 'rtl'}
            className={`print-sheet rounded-2xl border p-6 sm:p-8 shadow-xl ${
              isDarkTemplate
                ? 'border-blue-500/30 bg-[#0B1222] text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            {doc.showBannerHeader && (
              <div className="mb-5 overflow-hidden rounded-xl border border-slate-200/70 bg-white">
                <img src={db.settings.bannerUrl} alt="بانر شركة جنة الحارث" className="w-full h-auto max-h-44 object-contain" />
              </div>
            )}

            {doc.deliveryNote && (
              <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                {isEn ? 'DELIVERY RECEIPT' : 'وصل تسليم مواد'} — {doc.deliveryNote}
              </div>
            )}

            {/* Header */}
            <div
              className={`flex flex-wrap items-start justify-between gap-4 border-b-2 pb-4 ${
                doc.template === 'classic-print' ? 'border-slate-900' : 'border-blue-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={db.settings.logoUrl}
                  alt="شعار جنة الحارث"
                  className="h-14 w-14 rounded-xl object-cover border border-slate-300/40 bg-white"
                />
                <div>
                  <h1 className="text-lg font-extrabold leading-tight">
                    {isEn ? db.settings.companyNameEn : db.settings.companyNameAr}
                  </h1>
                  <div className="text-[11px] opacity-70">
                    {isEn ? db.settings.companyNameAr : db.settings.companyNameEn}
                  </div>
                  <div className="mt-0.5 text-xs font-mono-tech font-bold text-emerald-600 tabular-nums">
                    Tel / WhatsApp: {db.settings.phone}
                  </div>
                </div>
              </div>
              <div className={isEn ? 'text-right' : 'text-left'} dir="ltr">
                <div className="text-base font-black text-blue-700 tracking-wide">
                  {doc.deliveryNote ? 'DELIVERY NOTE' : DOC_TYPE_LABELS[doc.docType].en}
                </div>
                <div className="text-xs font-semibold opacity-80">
                  {doc.deliveryNote ? 'وصل تسليم مواد' : DOC_TYPE_LABELS[doc.docType].ar}
                </div>
                <div className="font-mono-tech text-xs mt-1 tabular-nums">
                  No: <strong>{doc.quoteNumber}</strong>
                </div>
                {doc.linkedParentQuoteId && (
                  <div className="font-mono-tech text-[10px] opacity-70">Ref: {doc.linkedParentQuoteId}</div>
                )}
                <div className="font-mono-tech text-[11px] opacity-70 tabular-nums">
                  {doc.issueDate} → {doc.expiryDate}
                </div>
              </div>
            </div>

            {/* 6-Logo Official Partner Strip */}
            <div className="my-3.5 flex flex-wrap items-center justify-around gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              {OFFICIAL_BRAND_LOGOS.slice(1).map((logo) => (
                <img key={logo.id} src={logo.url} alt={logo.name} className="h-7 max-w-[88px] object-contain" />
              ))}
            </div>

            {/* Customer Box */}
            <div
              className={`my-4 grid gap-2 rounded-xl p-3.5 sm:grid-cols-2 text-xs ${
                isDarkTemplate ? 'bg-white/5 border border-white/10' : 'bg-slate-50 border border-slate-200/70'
              }`}
            >
              <div>
                <span className="opacity-65">{isEn ? 'Customer: ' : 'العميل / الجهة: '}</span>
                <strong>{doc.customerName}</strong>
                {doc.customerCompany && <span className="opacity-80"> ({doc.customerCompany})</span>}
              </div>
              <div>
                <span className="opacity-65">{isEn ? 'Phone: ' : 'الهاتف: '}</span>
                <strong className="font-mono-tech tabular-nums">{doc.customerPhone}</strong>
              </div>
              <div>
                <span className="opacity-65">{isEn ? 'Address: ' : 'العنوان: '}</span>
                <span>{doc.customerAddress}</span>
              </div>
              <div>
                <span className="opacity-65">{isEn ? 'Payment: ' : 'الدفع: '}</span>
                <span>
                  {doc.paymentMethod || (isEn ? 'Cash on Delivery' : 'نقداً عند التسليم')} ·{' '}
                  {isEn ? 'Free delivery in Baghdad' : 'توصيل مجاني داخل بغداد'}
                </span>
              </div>
            </div>

            {/* Pure Read-Only Executive Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-300/30">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className={isDarkTemplate ? 'bg-blue-700/40 text-white' : 'bg-slate-900 text-white'}>
                    <th className="p-2.5 text-center w-8">#</th>
                    <th className={`p-2.5 ${isEn ? 'text-left' : 'text-right'}`}>
                      {isEn ? 'Product & Specifications' : 'المنتج والمواصفات'}
                    </th>
                    <th className={`p-2.5 w-28 ${isEn ? 'text-left' : 'text-right'}`}>
                      {isEn ? 'Brand' : 'الوكالة'}
                    </th>
                    <th className="p-2.5 text-center w-20">{isEn ? 'Qty' : 'الكمية'}</th>
                    <th className="p-2.5 text-center w-24">{isEn ? 'Unit Price' : 'سعر الوحدة'}</th>
                    <th className={`p-2.5 w-28 ${isEn ? 'text-right' : 'text-left'}`}>
                      {isEn ? 'Total' : 'الإجمالي'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {doc.items.map((it, idx) => (
                    <tr
                      key={it.id}
                      className={`border-t print-break-inside-avoid ${
                        isDarkTemplate
                          ? idx % 2 === 1
                            ? 'border-white/10 bg-white/[0.03]'
                            : 'border-white/10'
                          : idx % 2 === 1
                            ? 'border-slate-200 bg-slate-50/70'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <td className="p-2.5 text-center font-mono-tech opacity-60 tabular-nums">{idx + 1}</td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-2.5">
                          {it.imageUrl && (
                            <img
                              src={it.imageUrl}
                              alt={it.nameAr}
                              className="h-9 w-9 rounded-lg object-cover shrink-0 bg-white border border-slate-200/70"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold leading-snug">{it.nameAr}</div>
                            {it.specs && <div className="text-[10.5px] opacity-70 leading-snug mt-0.5">{it.specs}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="p-2.5 font-mono-tech text-[10.5px] font-bold text-blue-600 dark:text-blue-400">
                        {it.brand || '—'}
                      </td>
                      <td className="p-2.5 text-center font-mono-tech tabular-nums whitespace-nowrap">
                        {it.quantity} <span className="text-[10px] opacity-65">{it.unit || 'قطعة'}</span>
                      </td>
                      <td className="p-2.5 text-center font-mono-tech tabular-nums">{fmtMoney(it.unitPriceUsd)}</td>
                      <td className="p-2.5 text-left font-mono-tech font-bold tabular-nums">
                        {fmtMoney(it.quantity * it.unitPriceUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Terms */}
            <div className="mt-5 grid gap-5 sm:grid-cols-12 items-start print-break-inside-avoid">
              <div className="sm:col-span-7 space-y-2 text-[11px] leading-relaxed">
                <div className="font-bold">{isEn ? 'Terms & Conditions:' : 'شروط وملاحظات العرض:'}</div>
                <p className="opacity-80 whitespace-pre-line">{isEn ? doc.termsEn || doc.termsAr : doc.termsAr}</p>
                <div className="pt-2 space-y-0.5 text-[10.5px] opacity-75">
                  {db.branches.map((b) => (
                    <div key={b.id}>• {isEn ? b.addressEn || b.addressAr : b.addressAr}</div>
                  ))}
                </div>
              </div>

              <div
                className={`sm:col-span-5 space-y-1.5 rounded-xl p-4 text-xs border ${
                  isDarkTemplate ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex justify-between">
                  <span className="opacity-75">{isEn ? 'Subtotal:' : 'المجموع الفرعي:'}</span>
                  <span className="font-mono-tech tabular-nums">{fmtMoney(subtotalUsd)}</span>
                </div>
                {doc.discountUsd > 0 && (
                  <div className="flex justify-between">
                    <span className="opacity-75">{isEn ? 'Discount:' : 'الخصم:'}</span>
                    <span className="font-mono-tech text-rose-500 tabular-nums">-{fmtMoney(doc.discountUsd)}</span>
                  </div>
                )}
                {doc.taxPercent > 0 && (
                  <div className="flex justify-between">
                    <span className="opacity-75">
                      {isEn ? `Tax (${doc.taxPercent}%):` : `الضريبة (${doc.taxPercent}%):`}
                    </span>
                    <span className="font-mono-tech tabular-nums">{fmtMoney(taxUsd)}</span>
                  </div>
                )}
                {doc.transportUsd > 0 && (
                  <div className="flex justify-between">
                    <span className="opacity-75">{isEn ? 'Transport:' : 'أجور النقل:'}</span>
                    <span className="font-mono-tech tabular-nums">{fmtMoney(doc.transportUsd)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-400/30 pt-2 mt-1 text-sm font-black text-emerald-600">
                  <span>{isEn ? 'Grand Total:' : 'الإجمالي النهائي:'}</span>
                  <span className="font-mono-tech tabular-nums">{fmtMoney(totalUsd)}</span>
                </div>
                {paidTotalUsd > 0 && (
                  <>
                    <div className="flex justify-between text-[11px] font-semibold text-emerald-600">
                      <span>{isEn ? 'Paid:' : 'المدفوع:'}</span>
                      <span className="font-mono-tech tabular-nums">{fmtMoney(paidTotalUsd)}</span>
                    </div>
                    <div className="flex justify-between text-[11px] font-bold text-amber-600">
                      <span>{isEn ? 'Balance Due:' : 'المتبقي:'}</span>
                      <span className="font-mono-tech tabular-nums">{fmtMoney(remainingUsd)}</span>
                    </div>
                  </>
                )}
                <div className={`text-[10.5px] opacity-65 font-mono-tech tabular-nums ${isEn ? 'text-right' : 'text-left'}`}>
                  ≈{' '}
                  {doc.currency === 'USD'
                    ? `${Math.round(totalUsd * doc.exchangeRate).toLocaleString('en-US')} IQD`
                    : `$${totalUsd.toFixed(2)}`}
                </div>
              </div>
            </div>

            {/* Stamp + Signature + QR */}
            <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-slate-400/20 pt-4 print-break-inside-avoid">
              <div className="flex flex-wrap items-end gap-5">
                <div className="space-y-1 text-xs">
                  <div className="font-bold">{doc.signatoryName}</div>
                  <div className="opacity-65">{isEn ? 'Authorized Signature & Stamp' : 'التوقيع والختم الرسمي'}</div>
                  {doc.showStamp && (
                    <div className="mt-2 inline-flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-dashed border-blue-700 text-[9px] font-bold text-blue-700 -rotate-12">
                      <span>جنة الحارث</span>
                      <span className="font-mono-tech">{db.settings.phone}</span>
                      <span>معتمد</span>
                    </div>
                  )}
                </div>
                {doc.signatureDataUrl && (
                  <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                    <img src={doc.signatureDataUrl} alt="Electronic Signature" className="h-14 w-36 object-contain" />
                    <span className="text-[9.5px] font-bold text-slate-500">
                      {isEn ? 'E-Signature Verified' : 'التوقيع الإلكتروني'}
                    </span>
                  </div>
                )}
              </div>

              {doc.showQr && qrDataUrl && (
                <div className="flex flex-col items-center gap-1 rounded-xl bg-white p-2 text-slate-900 border border-slate-200">
                  <img src={qrDataUrl} alt="QR Code" className="h-22 w-22" />
                  <span className="font-mono-tech text-[9px] font-bold">{doc.quoteNumber}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Clean Printable Customer Account Statement Modal (No Developer Footer) */}
      {statementCustomer !== null && (() => {
        const customerNames = Array.from(new Set(db.quotations.map((q) => (q.customerName || '').trim()).filter(Boolean)));
        const custDocs = db.quotations.filter((q) => (q.customerName || '').trim() === statementCustomer);
        const custTotal = custDocs.reduce((a, q) => a + computeTotals(hydrateDoc(q, db.settings.exchangeRate)).totalUsd, 0);
        const custPaid = custDocs.reduce((a, q) => a + (q.payments || []).reduce((s, p) => s + (Number(p.amountUsd) || 0), 0), 0);
        const custRem = Math.max(0, custTotal - custPaid);
        const custPhone = (custDocs.find((q) => q.customerPhone)?.customerPhone || db.settings.whatsapp).replace(/\D/g, '');
        const waMsg = encodeURIComponent(
          `كشف حساب — ${db.settings.companyNameAr}\nالزبون: ${statementCustomer}\nعدد المستندات: ${custDocs.length}\nالإجمالي: $${custTotal.toFixed(2)}\nالمدفوع: $${custPaid.toFixed(2)}\nالمتبقي: $${custRem.toFixed(2)}\nالهاتف: ${db.settings.phone}`
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="print-sheet max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl space-y-4">
              <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900">كشف حساب زبون:</span>
                  <select
                    value={statementCustomer}
                    onChange={(e) => setStatementCustomer(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                  >
                    {customerNames.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={`https://wa.me/${custPhone}?text=${waMsg}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    إرسال واتساب
                  </a>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    طباعة A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatementCustomer(null)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    إغلاق
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-b-2 border-blue-900 pb-3">
                <div>
                  <h2 className="text-lg font-black text-blue-950">كشف حساب — {statementCustomer}</h2>
                  <p className="text-xs text-slate-600">{db.settings.companyNameAr} · التاريخ: {new Date().toISOString().slice(0, 10)}</p>
                </div>
                <img src={STUDIO_ASSETS.logoOfficial} alt="Logo" className="h-12 w-12 object-contain" />
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-slate-500">إجمالي المستندات ({custDocs.length})</div>
                  <div className="mt-1 font-mono-tech text-base font-black text-slate-900">${custTotal.toFixed(2)}</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-emerald-700">المدفوع فعلياً</div>
                  <div className="mt-1 font-mono-tech text-base font-black text-emerald-700">${custPaid.toFixed(2)}</div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <div className="text-rose-700">الرصيد المتبقي</div>
                  <div className="mt-1 font-mono-tech text-base font-black text-rose-700">${custRem.toFixed(2)}</div>
                </div>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-blue-950 text-white">
                    <th className="p-2 text-right">الرقم</th>
                    <th className="p-2 text-center">النوع</th>
                    <th className="p-2 text-center">التاريخ</th>
                    <th className="p-2 text-center">الإجمالي ($)</th>
                    <th className="p-2 text-center">المدفوع ($)</th>
                    <th className="p-2 text-left">المتبقي ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {custDocs.map((q) => {
                    const tot = computeTotals(hydrateDoc(q, db.settings.exchangeRate)).totalUsd;
                    const paid = (q.payments || []).reduce((s, p) => s + (Number(p.amountUsd) || 0), 0);
                    const rem = Math.max(0, tot - paid);
                    return (
                      <tr key={q.id}>
                        <td className="p-2 font-mono-tech font-bold">{q.quoteNumber}</td>
                        <td className="p-2 text-center">{DOC_TYPE_LABELS[q.docType].ar}</td>
                        <td className="p-2 text-center font-mono-tech">{q.issueDate}</td>
                        <td className="p-2 text-center font-mono-tech">${tot.toFixed(2)}</td>
                        <td className="p-2 text-center font-mono-tech text-emerald-700">${paid.toFixed(2)}</td>
                        <td className="p-2 text-left font-mono-tech font-bold text-rose-700">${rem.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-3 text-center text-[10.5px] text-slate-500">
                {db.settings.companyNameAr} · هاتف وواتساب: {db.settings.phone} · الفروع: سيد سلطان علي · الكرغولية
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
