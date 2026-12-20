import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessageCircle, Printer, ShieldCheck } from 'lucide-react';
import { approveSharedQuote, fetchSharedQuote, type SharedQuoteSnapshot } from '../lib/firebase';
import { STUDIO_ASSETS } from '../data/studioDefaults';

interface Props {
  token: string;
}

export function PublicQuoteView({ token }: Props) {
  const [quote, setQuote] = useState<SharedQuoteSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchSharedQuote(token)
      .then((res) => {
        if (!alive) return;
        if (!res) setError('لم يتم العثور على عرض السعر أو انتهت صلاحية الرابط.');
        else setQuote(res);
      })
      .catch(() => {
        if (alive) setError('تعذر تحميل عرض السعر حالياً. تأكد من اتصال الإنترنت.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const handleApprove = async () => {
    if (!quote || quote.status === 'approved' || quote.status === 'paid') return;
    setApproving(true);
    try {
      await approveSharedQuote(token);
      setQuote((prev) =>
        prev ? { ...prev, status: 'approved', approvedAtIso: new Date().toISOString() } : prev
      );
    } catch {
      setError('تعذر تسجيل الموافقة الآن. يرجى المحاولة مرة أخرى أو التواصل عبر واتساب.');
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#070C16] text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
          <p className="text-sm text-slate-300">جاري تحميل عرض السعر...</p>
        </div>
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#070C16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-slate-900/90 p-6 text-center space-y-3">
          <div className="text-lg font-black text-rose-400">عرض السعر غير متاح</div>
          <p className="text-sm text-slate-300 leading-relaxed">{error || 'الرابط غير صالح.'}</p>
        </div>
      </div>
    );
  }

  const subtotalUsd = quote.items.reduce((acc, it) => acc + it.quantity * it.unitPriceUsd, 0);
  const afterDisc = Math.max(0, subtotalUsd - quote.discountUsd);
  const taxUsd = (afterDisc * quote.taxPercent) / 100;
  const totalUsd = quote.totalUsd || Math.max(0, afterDisc + taxUsd + quote.transportUsd);
  const fmtMoney = (usd: number) =>
    quote.currency === 'IQD'
      ? `${Math.round(usd * quote.exchangeRate).toLocaleString('en-US')} د.ع`
      : `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const waDigits = (quote.companyWhatsapp || quote.companyPhone).replace(/[^0-9]/g, '');
  const waMsg = encodeURIComponent(
    `مرحباً ${quote.companyName}، بخصوص عرض السعر رقم ${quote.quoteNumber} للعميل ${quote.customerName}`
  );
  const isApproved = quote.status === 'approved' || quote.status === 'paid';

  return (
    <div dir="rtl" className="min-h-screen bg-[#070C16] py-6 px-3 sm:px-6 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-3xl border border-slate-700/80 bg-slate-900/95 p-5 sm:p-7 shadow-2xl space-y-6 print:border-0 print:bg-white print:text-slate-900">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/70 pb-4 print:border-slate-300">
            <div className="flex items-center gap-3">
              <img
                src={STUDIO_ASSETS.logoOfficial}
                alt={quote.companyName}
                className="h-12 w-12 rounded-xl border border-cyan-500/30 bg-white/95 object-contain p-1"
              />
              <div>
                <h1 className="text-lg font-black">{quote.companyName}</h1>
                <p className="text-xs text-slate-400 print:text-slate-600">
                  {quote.docType === 'invoice' ? 'فاتورة مبيعات' : quote.docType === 'proforma' ? 'وصل استلام / فاتورة أولية' : 'عرض سعر تفاعلي رسمي'}
                </p>
              </div>
            </div>
            <div className="text-start sm:text-end space-y-1">
              <div className="font-mono-tech text-sm font-black text-cyan-400 print:text-blue-700">{quote.quoteNumber}</div>
              <div className="text-[11px] text-slate-400 print:text-slate-600">
                الإصدار: {quote.issueDate || '-'} {quote.expiryDate ? `· الصلاحية: ${quote.expiryDate}` : ''}
              </div>
            </div>
          </div>

          {/* Customer & Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/70 bg-slate-800/60 p-4 print:border-slate-300 print:bg-slate-50">
            <div>
              <div className="text-[11px] text-slate-400 print:text-slate-600">موجّه إلى</div>
              <div className="text-sm font-black">{quote.customerName || 'العميل المحترم'}</div>
              {quote.customerCompany && <div className="text-xs text-slate-300 print:text-slate-700">{quote.customerCompany}</div>}
            </div>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                isApproved
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 print:text-emerald-700'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/40 print:text-amber-700'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{quote.status === 'paid' ? 'مدفوع ومعتمد' : quote.status === 'approved' ? 'تمت الموافقة' : 'بانتظار موافقتك'}</span>
            </div>
          </div>

          {/* Items table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 print:border-slate-300 print:text-slate-700">
                  <th className="py-2.5 text-start font-bold">المنتج والمواصفات</th>
                  <th className="py-2.5 text-center font-bold">الكمية</th>
                  <th className="py-2.5 text-end font-bold">السعر</th>
                  <th className="py-2.5 text-end font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 print:divide-slate-200">
                {quote.items.map((it) => (
                  <tr key={it.id || it.nameAr}>
                    <td className="py-3 pe-3">
                      <div className="font-bold text-slate-100 print:text-slate-900">{it.nameAr}</div>
                      {it.brand && <div className="text-[10px] text-cyan-400 print:text-blue-700">{it.brand}</div>}
                      {it.specs && <div className="text-[11px] text-slate-400 print:text-slate-600 mt-0.5">{it.specs}</div>}
                    </td>
                    <td className="py-3 text-center font-mono-tech">{it.quantity} {it.unit || ''}</td>
                    <td className="py-3 text-end font-mono-tech">{fmtMoney(it.unitPriceUsd)}</td>
                    <td className="py-3 text-end font-mono-tech font-bold">{fmtMoney(it.quantity * it.unitPriceUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-700/70 pt-4 print:border-slate-300">
            <div className="space-y-2 text-xs text-slate-300 print:text-slate-700">
              {quote.notesAr && (
                <div>
                  <div className="font-bold text-slate-100 print:text-slate-900 mb-0.5">ملاحظات:</div>
                  <p className="leading-relaxed">{quote.notesAr}</p>
                </div>
              )}
              {quote.termsAr && (
                <div>
                  <div className="font-bold text-slate-100 print:text-slate-900 mb-0.5">الشروط والضمان:</div>
                  <p className="leading-relaxed whitespace-pre-line">{quote.termsAr}</p>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-slate-700/70 bg-slate-800/50 p-4 space-y-2 text-xs print:bg-slate-50 print:border-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400 print:text-slate-600">المجموع الفرعي</span>
                <span className="font-mono-tech">{fmtMoney(subtotalUsd)}</span>
              </div>
              {quote.discountUsd > 0 && (
                <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                  <span>الخصم</span>
                  <span className="font-mono-tech">-{fmtMoney(quote.discountUsd)}</span>
                </div>
              )}
              {quote.transportUsd > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 print:text-slate-600">النقل والتوصيل</span>
                  <span className="font-mono-tech">{fmtMoney(quote.transportUsd)}</span>
                </div>
              )}
              {quote.taxPercent > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 print:text-slate-600">الضريبة ({quote.taxPercent}%)</span>
                  <span className="font-mono-tech">{fmtMoney(taxUsd)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-700 pt-2 text-base font-black text-cyan-300 print:border-slate-300 print:text-blue-700">
                <span>الإجمالي النهائي</span>
                <span className="font-mono-tech">{fmtMoney(totalUsd)}</span>
              </div>
              {quote.currency === 'USD' && (
                <div className="text-end text-[11px] text-slate-400 print:text-slate-600">
                  ما يعادل ≈ {Math.round(totalUsd * quote.exchangeRate).toLocaleString('en-US')} د.ع
                </div>
              )}
            </div>
          </div>

          {/* Customer actions */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 pt-4">
            <div className="flex flex-wrap gap-2">
              {!isApproved ? (
                <button
                  type="button"
                  onClick={() => void handleApprove()}
                  disabled={approving}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-black text-white shadow-lg disabled:opacity-60"
                >
                  {approving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  <span>موافق على عرض السعر</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>تم تسجيل موافقتك وإرسالها للشركة ✓</span>
                </div>
              )}

              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}?text=${waMsg}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-slate-800 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/10"
                >
                  <MessageCircle className="h-4 w-4" /> واتساب الشركة
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" /> طباعة / PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
