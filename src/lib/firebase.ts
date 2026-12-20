import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CustomerRecord,
  ProductMediaItem,
  QuotationProDoc,
  StudioDatabase,
  StudioSettings,
} from '../types/studio';

const app = initializeApp(firebaseConfig);
export const firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const firebaseAuth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth.currentUser?.uid,
      email: firebaseAuth.currentUser?.email,
      emailVerified: firebaseAuth.currentUser?.emailVerified,
      isAnonymous: firebaseAuth.currentUser?.isAnonymous,
      tenantId: firebaseAuth.currentUser?.tenantId,
      providerInfo:
        firebaseAuth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check (non-blocking)
async function testConnection() {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeToAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(firebaseAuth, cb);
}

export async function signInWithGoogleCloud(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(firebaseAuth, provider);
  const user = cred.user;
  const userPath = `users/${user.uid}`;
  const userRef = doc(firestoreDb, 'users', user.uid);
  const safeEmail = (user.email || 'unknown@local').slice(0, 200);
  const safeDisplayName = (user.displayName || '').slice(0, 120);
  try {
    const snap = await getDocFromServer(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
  return user;
}

export async function signOutCloud() {
  await signOut(firebaseAuth);
}

function safeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

function calcTotalUsd(q: QuotationProDoc): number {
  const sub = q.items.reduce((a, it) => a + it.quantity * it.unitPriceUsd, 0);
  const after = Math.max(0, sub - (q.discountUsd || 0));
  const tax = (after * (q.taxPercent || 0)) / 100;
  return Math.max(0, after + tax + (q.transportUsd || 0));
}

function stripHeavyFields(q: QuotationProDoc): Record<string, unknown> {
  return {
    id: q.id,
    docType: q.docType,
    status: q.status,
    quoteNumber: q.quoteNumber,
    issueDate: q.issueDate,
    expiryDate: q.expiryDate,
    customerName: q.customerName,
    customerCompany: q.customerCompany || '',
    customerPhone: q.customerPhone,
    customerAddress: q.customerAddress,
    paymentMethod: q.paymentMethod || '',
    currency: q.currency,
    exchangeRate: q.exchangeRate,
    template: q.template,
    docLang: q.docLang || 'ar',
    discountUsd: q.discountUsd || 0,
    transportUsd: q.transportUsd || 0,
    taxPercent: q.taxPercent || 0,
    paidAmountUsd: q.paidAmountUsd || 0,
    payments: (q.payments || []).slice(0, 40),
    linkedParentQuoteId: q.linkedParentQuoteId || '',
    deliveryNote: q.deliveryNote || '',
    notesAr: (q.notesAr || '').slice(0, 1000),
    termsAr: (q.termsAr || '').slice(0, 1500),
    termsEn: (q.termsEn || '').slice(0, 1500),
    signatoryName: (q.signatoryName || '').slice(0, 200),
    showStamp: Boolean(q.showStamp),
    showQr: Boolean(q.showQr),
    showBannerHeader: q.showBannerHeader ?? true,
    items: (q.items || []).slice(0, 60).map((it) => ({
      ...it,
      // Avoid pushing raw base64 blobs into Firestore documents (1MB cap)
      imageUrl: it.imageUrl && it.imageUrl.startsWith('data:') ? '' : it.imageUrl || '',
    })),
    createdAt: q.createdAt,
    updatedAt: q.updatedAt || q.createdAt,
  };
}

export async function pushWorkspaceToCloud(db: StudioDatabase): Promise<{
  quotations: number;
  customers: number;
  products: number;
}> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');

  const qPath = `workspaces/${uid}/quotations`;
  const cPath = `workspaces/${uid}/customers`;
  const pPath = `workspaces/${uid}/products`;

  const quotes = db.quotations.slice(0, 40);
  const customers = db.customers.slice(0, 80);
  const products = db.productLibrary.slice(0, 80);

  let existingQuoteIds = new Set<string>();
  let existingCustomerIds = new Set<string>();
  let existingProductIds = new Set<string>();

  try {
    const [qSnap, cSnap, pSnap] = await Promise.all([
      getDocs(query(collection(firestoreDb, qPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(firestoreDb, cPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(firestoreDb, pPath), where('ownerId', '==', uid), limit(100))),
    ]);
    existingQuoteIds = new Set(qSnap.docs.map((d) => d.id));
    existingCustomerIds = new Set(cSnap.docs.map((d) => d.id));
    existingProductIds = new Set(pSnap.docs.map((d) => d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `workspaces/${uid}`);
  }

  const batch = writeBatch(firestoreDb);

  for (const q of quotes) {
    const qid = safeDocId(q.id);
    const ref = doc(firestoreDb, qPath, qid);
    const docType = q.docType === 'invoice' || q.docType === 'proforma' ? q.docType : 'quotation';
    const status =
      q.status === 'sent' || q.status === 'approved' || q.status === 'paid' ? q.status : 'draft';
    const updatable = {
      quoteNumber: (q.quoteNumber || qid).slice(0, 64),
      docType,
      status,
      customerName: (q.customerName || 'عميل').slice(0, 200),
      customerPhone: (q.customerPhone || '').slice(0, 40),
      currency: q.currency === 'IQD' ? 'IQD' : 'USD',
      totalUsd: Math.min(100000000, Math.max(0, Number(calcTotalUsd(q).toFixed(2)))),
      paidAmountUsd: Math.min(100000000, Math.max(0, Number((q.paidAmountUsd || 0).toFixed(2)))),
      issueDate: (q.issueDate || '').slice(0, 32),
      expiryDate: (q.expiryDate || '').slice(0, 32),
      payload: stripHeavyFields(q),
      updatedAt: serverTimestamp(),
    };
    if (existingQuoteIds.has(qid)) {
      batch.update(ref, updatable);
    } else {
      batch.set(ref, {
        ownerId: uid,
        ...updatable,
        createdAt: serverTimestamp(),
      });
    }
  }

  for (const c of customers) {
    const cid = safeDocId(c.id);
    const ref = doc(firestoreDb, cPath, cid);
    const updatable = {
      name: (c.name || 'عميل').slice(0, 160),
      company: (c.company || '').slice(0, 160),
      phone: (c.phone || '').slice(0, 40),
      address: (c.address || 'بغداد').slice(0, 300),
      notes: (c.notes || '').slice(0, 1000),
      updatedAt: serverTimestamp(),
    };
    if (existingCustomerIds.has(cid)) {
      batch.update(ref, updatable);
    } else {
      batch.set(ref, {
        ownerId: uid,
        ...updatable,
        createdAt: serverTimestamp(),
      });
    }
  }

  for (const p of products) {
    const pid = safeDocId(p.id);
    const ref = doc(firestoreDb, pPath, pid);
    const updatable = {
      nameAr: (p.nameAr || 'منتج').slice(0, 200),
      nameEn: (p.nameEn || '').slice(0, 200),
      brand: (p.brand || 'JANATI PUMP').slice(0, 100),
      category: (p.category || 'مضخات').slice(0, 100),
      specs: (p.specs || '').slice(0, 1000),
      imageUrl: p.imageUrl && !p.imageUrl.startsWith('data:') ? p.imageUrl.slice(0, 1000) : '',
      updatedAt: serverTimestamp(),
    };
    if (existingProductIds.has(pid)) {
      batch.update(ref, updatable);
    } else {
      batch.set(ref, {
        ownerId: uid,
        ...updatable,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return { quotations: quotes.length, customers: customers.length, products: products.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${uid}`);
  }
}

export async function pullWorkspaceFromCloud(): Promise<{
  quotations: QuotationProDoc[];
  customers: CustomerRecord[];
  products: ProductMediaItem[];
}> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');

  const qPath = `workspaces/${uid}/quotations`;
  const cPath = `workspaces/${uid}/customers`;
  const pPath = `workspaces/${uid}/products`;

  try {
    const [qSnap, cSnap, pSnap] = await Promise.all([
      getDocs(query(collection(firestoreDb, qPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(firestoreDb, cPath), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(firestoreDb, pPath), where('ownerId', '==', uid), limit(100))),
    ]);

    const quotations: QuotationProDoc[] = qSnap.docs
      .map((d) => (d.data().payload as QuotationProDoc | undefined))
      .filter((x): x is QuotationProDoc => Boolean(x && x.id));

    const customers: CustomerRecord[] = cSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        company: data.company ? String(data.company) : undefined,
        phone: String(data.phone || ''),
        address: String(data.address || ''),
        notes: data.notes ? String(data.notes) : undefined,
        createdAt: new Date().toISOString(),
      };
    });

    const products: ProductMediaItem[] = pSnap.docs.map((d) => {
      const data = d.data();
      const nameAr = String(data.nameAr || '');
      return {
        id: d.id,
        nameAr,
        nameEn: String(data.nameEn || nameAr),
        brand: String(data.brand || ''),
        category: String(data.category || ''),
        specs: String(data.specs || ''),
        suggestedAdHook: `${nameAr} متوفر لدى شركة جنة الحارث`,
        englishVideoPrompt: `Studio product shot of ${String(data.brand || 'industrial pump')}`,
        suggestedSubtitle: `${nameAr} — توصيل مجاني داخل بغداد`,
        imageUrl: String(data.imageUrl || ''),
        createdAt: new Date().toISOString(),
      };
    });

    return { quotations, customers, products };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `workspaces/${uid}`);
  }
}

export interface SharedQuoteSnapshot {
  token: string;
  ownerId: string;
  quoteId: string;
  quoteNumber: string;
  docType: 'quotation' | 'invoice' | 'proforma';
  status: 'draft' | 'sent' | 'approved' | 'paid';
  customerName: string;
  customerCompany: string;
  currency: 'USD' | 'IQD';
  exchangeRate: number;
  discountUsd: number;
  transportUsd: number;
  taxPercent: number;
  totalUsd: number;
  issueDate: string;
  expiryDate: string;
  termsAr: string;
  notesAr: string;
  companyName: string;
  companyPhone: string;
  companyWhatsapp: string;
  items: {
    id: string;
    nameAr: string;
    nameEn: string;
    brand?: string;
    specs: string;
    unit?: string;
    imageUrl?: string;
    quantity: number;
    unitPriceUsd: number;
  }[];
  approvedAtIso?: string;
}

function generateShareToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `qt-${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  }
  return `qt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function publishSharedQuote(
  q: QuotationProDoc,
  settings: StudioSettings
): Promise<{ token: string; url: string }> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) {
    throw new Error('سجّل الدخول بحساب Google من زر السحابة أولاً لإنشاء رابط تفاعلي للزبون.');
  }

  const token = q.shareToken && /^[a-zA-Z0-9_-]{8,120}$/.test(q.shareToken) ? q.shareToken : generateShareToken();
  const path = `shared_quotes/${token}`;
  const ref = doc(firestoreDb, 'shared_quotes', token);

  const docType = q.docType === 'invoice' || q.docType === 'proforma' ? q.docType : 'quotation';
  const status = q.status === 'approved' || q.status === 'paid' ? q.status : 'sent';
  const safeItems = (q.items || []).slice(0, 60).map((it) => ({
    id: String(it.id || '').slice(0, 64),
    nameAr: String(it.nameAr || '').slice(0, 200),
    nameEn: String(it.nameEn || '').slice(0, 200),
    brand: String(it.brand || '').slice(0, 80),
    specs: String(it.specs || '').slice(0, 600),
    unit: String(it.unit || 'قطعة').slice(0, 40),
    imageUrl: it.imageUrl && !it.imageUrl.startsWith('data:') ? it.imageUrl.slice(0, 800) : '',
    quantity: Math.max(0, Number(it.quantity) || 0),
    unitPriceUsd: Math.max(0, Number(it.unitPriceUsd) || 0),
  }));

  const updatable = {
    quoteNumber: (q.quoteNumber || q.id).slice(0, 64),
    docType,
    status,
    customerName: (q.customerName || 'العميل المحترم').slice(0, 200),
    customerCompany: (q.customerCompany || '').slice(0, 200),
    currency: q.currency === 'IQD' ? 'IQD' : 'USD',
    exchangeRate: Math.min(100000, Math.max(0, Number(q.exchangeRate) || 1500)),
    discountUsd: Math.min(100000000, Math.max(0, Number(q.discountUsd) || 0)),
    transportUsd: Math.min(100000000, Math.max(0, Number(q.transportUsd) || 0)),
    taxPercent: Math.min(100, Math.max(0, Number(q.taxPercent) || 0)),
    totalUsd: Math.min(100000000, Math.max(0, Number(calcTotalUsd(q).toFixed(2)))),
    issueDate: (q.issueDate || '').slice(0, 32),
    expiryDate: (q.expiryDate || '').slice(0, 32),
    termsAr: (q.termsAr || '').slice(0, 1500),
    notesAr: (q.notesAr || '').slice(0, 1000),
    companyName: (settings.companyNameAr || 'شركة جنة الحارث').slice(0, 160),
    companyPhone: (settings.phone || '').slice(0, 40),
    companyWhatsapp: (settings.whatsapp || '').slice(0, 40),
    items: safeItems,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, updatable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        quoteId: safeDocId(q.id),
        ...updatable,
        createdAt: serverTimestamp(),
      });
    }
    const url = `${window.location.origin}${window.location.pathname}?quote=${encodeURIComponent(token)}`;
    return { token, url };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchSharedQuote(token: string): Promise<SharedQuoteSnapshot | null> {
  if (!token || !/^[a-zA-Z0-9_-]{8,120}$/.test(token)) return null;
  const path = `shared_quotes/${token}`;
  try {
    const snap = await getDoc(doc(firestoreDb, 'shared_quotes', token));
    if (!snap.exists()) return null;
    const d = snap.data();
    const approvedAtRaw = d.approvedAt as { toDate?: () => Date } | undefined;
    return {
      token,
      ownerId: String(d.ownerId || ''),
      quoteId: String(d.quoteId || ''),
      quoteNumber: String(d.quoteNumber || ''),
      docType: d.docType === 'invoice' || d.docType === 'proforma' ? d.docType : 'quotation',
      status:
        d.status === 'sent' || d.status === 'approved' || d.status === 'paid' ? d.status : 'draft',
      customerName: String(d.customerName || ''),
      customerCompany: String(d.customerCompany || ''),
      currency: d.currency === 'IQD' ? 'IQD' : 'USD',
      exchangeRate: Number(d.exchangeRate) || 1500,
      discountUsd: Number(d.discountUsd) || 0,
      transportUsd: Number(d.transportUsd) || 0,
      taxPercent: Number(d.taxPercent) || 0,
      totalUsd: Number(d.totalUsd) || 0,
      issueDate: String(d.issueDate || ''),
      expiryDate: String(d.expiryDate || ''),
      termsAr: String(d.termsAr || ''),
      notesAr: String(d.notesAr || ''),
      companyName: String(d.companyName || 'شركة جنة الحارث'),
      companyPhone: String(d.companyPhone || ''),
      companyWhatsapp: String(d.companyWhatsapp || ''),
      items: Array.isArray(d.items) ? (d.items as SharedQuoteSnapshot['items']) : [],
      approvedAtIso: approvedAtRaw?.toDate ? approvedAtRaw.toDate().toISOString() : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function approveSharedQuote(token: string): Promise<void> {
  if (!token || !/^[a-zA-Z0-9_-]{8,120}$/.test(token)) {
    throw new Error('رابط العرض غير صالح.');
  }
  const path = `shared_quotes/${token}`;
  try {
    await updateDoc(doc(firestoreDb, 'shared_quotes', token), {
      status: 'approved',
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncSharedQuoteStatuses(
  quotations: QuotationProDoc[]
): Promise<Record<string, { status: 'approved' | 'sent' | 'paid' | 'draft'; approvedAtIso?: string }>> {
  const shared = quotations.filter((q) => q.shareToken).slice(0, 25);
  const updates: Record<string, { status: 'approved' | 'sent' | 'paid' | 'draft'; approvedAtIso?: string }> = {};
  await Promise.all(
    shared.map(async (q) => {
      try {
        const snap = await fetchSharedQuote(q.shareToken!);
        if (snap) {
          updates[q.id] = { status: snap.status, approvedAtIso: snap.approvedAtIso };
        }
      } catch {
        // Skip unreadable token silently
      }
    })
  );
  return updates;
}

export interface PublicCatalogSnapshot {
  ownerId: string;
  companyName: string;
  companyPhone: string;
  companyWhatsapp: string;
  exchangeRate: number;
  items: {
    id: string;
    nameAr: string;
    nameEn: string;
    brand: string;
    category: string;
    specs: string;
    unitPriceUsd?: number;
    stockQty?: number;
    imageUrl?: string;
  }[];
}

export async function publishPublicCatalog(
  db: StudioDatabase
): Promise<{ url: string; count: number }> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) {
    throw new Error('سجّل الدخول بحساب Google من زر السحابة أولاً لنشر رابط الكتالوج.');
  }

  const available = db.productLibrary
    .filter((p) => typeof p.stockQty !== 'number' || p.stockQty > 0)
    .slice(0, 120)
    .map((p) => ({
      id: safeDocId(p.id),
      nameAr: String(p.nameAr || '').slice(0, 160),
      nameEn: String(p.nameEn || '').slice(0, 160),
      brand: String(p.brand || '').slice(0, 80),
      category: String(p.category || '').slice(0, 80),
      specs: String(p.specs || '').slice(0, 500),
      unitPriceUsd: typeof p.unitPriceUsd === 'number' && p.unitPriceUsd > 0 ? p.unitPriceUsd : 0,
      stockQty: typeof p.stockQty === 'number' ? p.stockQty : -1,
      imageUrl: p.imageUrl && !p.imageUrl.startsWith('data:') ? p.imageUrl.slice(0, 600) : '',
    }));

  const path = `public_catalog/${uid}`;
  const ref = doc(firestoreDb, 'public_catalog', uid);
  const updatable = {
    companyName: (db.settings.companyNameAr || 'شركة جنة الحارث').slice(0, 160),
    companyPhone: (db.settings.phone || '').slice(0, 40),
    companyWhatsapp: (db.settings.whatsapp || '').slice(0, 40),
    exchangeRate: Math.min(100000, Math.max(0, Number(db.settings.exchangeRate) || 1500)),
    items: available,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, updatable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...updatable,
        createdAt: serverTimestamp(),
      });
    }
    const url = `${window.location.origin}${window.location.pathname}?catalog=${encodeURIComponent(uid)}`;
    return { url, count: available.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchPublicCatalog(ownerId: string): Promise<PublicCatalogSnapshot | null> {
  if (!ownerId || !/^[a-zA-Z0-9_-]{4,128}$/.test(ownerId)) return null;
  const path = `public_catalog/${ownerId}`;
  try {
    const snap = await getDoc(doc(firestoreDb, 'public_catalog', ownerId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || ownerId),
      companyName: String(d.companyName || 'شركة جنة الحارث'),
      companyPhone: String(d.companyPhone || ''),
      companyWhatsapp: String(d.companyWhatsapp || ''),
      exchangeRate: Number(d.exchangeRate) || 1500,
      items: Array.isArray(d.items) ? (d.items as PublicCatalogSnapshot['items']) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}
