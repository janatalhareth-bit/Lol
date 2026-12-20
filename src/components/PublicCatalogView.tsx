import { useEffect, useMemo, useState } from 'react';
import { Loader2, MessageCircle, Search, ShoppingBag } from 'lucide-react';
import { fetchPublicCatalog, type PublicCatalogSnapshot } from '../lib/firebase';
import { STUDIO_ASSETS } from '../data/studioDefaults';

interface Props {
  ownerId: string;
}

export function PublicCatalogView({ ownerId }: Props) {
  const [catalog, setCatalog] = useState<PublicCatalogSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');

  useEffect(() => {
    let alive = true;
    fetchPublicCatalog(ownerId)
      .then((res) => {
        if (!alive) return;
        if (!res) setError('لم يتم نشر هذا الكتالوج بعد.');
        else setCatalog(res);
      })
      .catch(() => {
        if (alive) setError('تعذر تحميل الكتالوج حالياً.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ownerId]);

  const categories = useMemo(() => {
    if (!catalog) return [];
    return Array.from(new Set(catalog.items.map((it) => it.category).filter(Boolean)));
  }, [catalog]);

  const filtered = useMemo(() => {
    if (!catalog) return [];
    const q = search.trim().toLowerCase();
    return catalog.items.filter((it) => {
      if (cat !== 'all' && it.category !== cat) return false;
      if (!q) return true;
      return (
        it.nameAr.toLowerCase().includes(q) ||
        it.nameEn.toLowerCase().includes(q) ||
        it.brand.toLowerCase().includes(q) ||
        it.specs.toLowerCase().includes(q)
      );
    });
  }, [catalog, search, cat]);

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#070C16] text-slate-100 flex items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (error || !catalog) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#070C16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-slate-900 p-6 text-center space-y-2">
          <div className="font-black text-rose-400">الكتالوج غير متوفر</div>
          <p className="text-xs text-slate-300">{error}</p>
        </div>
      </div>
    );
  }

  const waDigits = (catalog.companyWhatsapp || catalog.companyPhone).replace(/\D/g, '');

  return (
    <div dir="rtl" className="min-h-screen bg-[#070C16] text-slate-100 pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#070C16]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={STUDIO_ASSETS.logoOfficial} alt={catalog.companyName} className="h-10 w-10 rounded-xl bg-white p-1 object-contain" />
            <div>
              <h1 className="text-base font-black">{catalog.companyName}</h1>
              <p className="text-[11px] text-cyan-400 flex items-center gap-1">
                <ShoppingBag className="h-3 w-3" /> كتالوج المنتجات المتوفرة ({catalog.items.length})
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن مضخة أو ماطور..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 ps-8 pe-3 text-xs text-slate-100"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-5 space-y-4">
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCat('all')}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                cat === 'all' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-700'
              }`}
            >
              الكل
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  cat === c ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-700'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((it) => {
            const msg = encodeURIComponent(
              `السلام عليكم ${catalog.companyName}، أريد الاستفسار والطلب لمنتج: ${it.nameAr} (${it.brand}).`
            );
            return (
              <div key={it.id} className="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden flex flex-col">
                {it.imageUrl && (
                  <div className="h-40 bg-white/95 p-3 flex items-center justify-center">
                    <img src={it.imageUrl} alt={it.nameAr} className="max-h-full max-w-full object-contain" />
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col space-y-2">
                  <div className="text-[10.5px] font-bold text-cyan-400">{it.brand} · {it.category}</div>
                  <h2 className="text-sm font-black">{it.nameAr}</h2>
                  {it.specs && <p className="text-xs text-slate-400 line-clamp-2">{it.specs}</p>}
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                    <div className="font-mono-tech text-sm font-black text-emerald-400">
                      {it.unitPriceUsd && it.unitPriceUsd > 0 ? `$${it.unitPriceUsd}` : 'تواصل للسعر'}
                    </div>
                    {waDigits && (
                      <a
                        href={`https://wa.me/${waDigits}?text=${msg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> اطلب بالواتساب
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
