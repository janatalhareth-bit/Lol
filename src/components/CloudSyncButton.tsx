import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudDownload, CloudUpload, Loader2, LogIn, LogOut } from 'lucide-react';
import {
  pullWorkspaceFromCloud,
  pushWorkspaceToCloud,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeToAuth,
} from '../lib/firebase';
import type { StudioDatabase } from '../types/studio';

interface Props {
  db: StudioDatabase;
  onUpdateDb: (updater: (prev: StudioDatabase) => StudioDatabase) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function CloudSyncButton({ db, onUpdateDb, onNotify }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'auth' | 'push' | 'pull' | null>(null);

  useEffect(() => {
    const unsub = subscribeToAuth(setUser);
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setBusy('auth');
    try {
      const u = await signInWithGoogleCloud();
      onNotify(`تم تسجيل الدخول السحابي: ${u.displayName || u.email}`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handlePush = async () => {
    setBusy('push');
    try {
      const res = await pushWorkspaceToCloud(db);
      onNotify(
        `تم رفع النسخة للسحابة (${res.quotations} عرض/فاتورة · ${res.customers} عميل · ${res.products} منتج).`,
        'success'
      );
      setOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر رفع البيانات للسحابة.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handlePull = async () => {
    setBusy('pull');
    try {
      const data = await pullWorkspaceFromCloud();
      onUpdateDb((prev) => ({
        ...prev,
        quotations: data.quotations.length
          ? [
              ...data.quotations,
              ...prev.quotations.filter((lq) => !data.quotations.some((cq) => cq.id === lq.id)),
            ].slice(0, 60)
          : prev.quotations,
        customers: data.customers.length
          ? [
              ...data.customers,
              ...prev.customers.filter((lc) => !data.customers.some((cc) => cc.id === lc.id)),
            ].slice(0, 500)
          : prev.customers,
        productLibrary: data.products.length
          ? [
              ...data.products.map((p) => {
                const existing = prev.productLibrary.find((lp) => lp.id === p.id);
                return p.imageUrl ? p : existing ? { ...p, imageUrl: existing.imageUrl } : p;
              }),
              ...prev.productLibrary.filter((lp) => !data.products.some((cp) => cp.id === lp.id)),
            ].slice(0, 300)
          : prev.productLibrary,
      }));
      onNotify(
        `تم سحب المزامنة من السحابة (${data.quotations.length} عرض · ${data.customers.length} عميل · ${data.products.length} منتج).`,
        'success'
      );
      setOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر سحب البيانات من السحابة.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
          user
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
            : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-text)] hover:border-blue-500/40'
        }`}
        title="المزامنة السحابية الموحدة (Firebase)"
      >
        <Cloud className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">{user ? 'السحابة متصلة' : 'مزامنة سحابية'}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-10 z-50 w-64 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3 shadow-2xl space-y-2.5">
          {!user ? (
            <>
              <div className="text-xs font-bold text-[var(--studio-text)]">مزامنة سحابية موحدة (بدون أفرع)</div>
              <p className="text-[11px] leading-relaxed text-[var(--studio-muted)]">
                سجّل بحساب Google لرفع وسحب عروض الأسعار والعملاء والمنتجات بين كل أجهزتك بأمان.
              </p>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={busy === 'auth'}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy === 'auth' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                <span>دخول بحساب Google</span>
              </button>
            </>
          ) : (
            <>
              <div className="border-b border-[var(--studio-border)] pb-2">
                <div className="truncate text-xs font-bold text-[var(--studio-text)]">{user.displayName || 'مستخدم Google'}</div>
                <div className="truncate font-mono-tech text-[10px] text-[var(--studio-muted)]">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => void handlePush()}
                disabled={busy !== null}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {busy === 'push' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
                <span>رفع البيانات للسحابة</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePull()}
                disabled={busy !== null}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-elevated)] py-2 text-xs font-bold text-[var(--studio-text)] hover:border-blue-500/40 disabled:opacity-50"
              >
                {busy === 'pull' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudDownload className="h-3.5 w-3.5" />}
                <span>سحب من السحابة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void signOutCloud();
                  setOpen(false);
                  onNotify('تم تسجيل الخروج من السحابة.', 'info');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-semibold text-[var(--studio-muted)] hover:text-rose-500"
              >
                <LogOut className="h-3 w-3" /> خروج
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
