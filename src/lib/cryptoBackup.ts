// AES-GCM 256-bit client-side encrypted backup using native Web Crypto API
import type { StudioDatabase } from '../types/studio';

interface EncryptedEnvelope {
  format: 'jannah-ultra-encrypted-v1';
  alg: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  cipherB64: string;
  exportedAt: string;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations = 120000): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function exportEncryptedBackup(db: StudioDatabase, password: string): Promise<void> {
  if (!password || password.length < 4) {
    throw new Error('أدخل كلمة مرور من 4 أحرف على الأقل.');
  }
  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  crypto.getRandomValues(salt);
  const ivBuf = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuf);
  crypto.getRandomValues(iv);
  const iterations = 120000;
  const key = await deriveKey(password, salt, iterations);

  const plaintext = new TextEncoder().encode(
    JSON.stringify({
      app: 'JANNAH AI CREATIVE STUDIO — ULTRA',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: db,
    })
  );

  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const envelope: EncryptedEnvelope = {
    format: 'jannah-ultra-encrypted-v1',
    alg: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltB64: bytesToB64(salt),
    ivB64: bytesToB64(iv),
    cipherB64: bytesToB64(new Uint8Array(cipherBuf)),
    exportedAt: new Date().toISOString(),
  };

  const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jannah-ultra-ENCRYPTED-${new Date().toISOString().slice(0, 10)}.jhb`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function decryptBackupFile(file: File, password: string): Promise<Partial<StudioDatabase>> {
  if (!password) throw new Error('أدخل كلمة المرور لفك التشفير.');
  const rawText = await file.text();
  let env: EncryptedEnvelope;
  try {
    env = JSON.parse(rawText) as EncryptedEnvelope;
  } catch {
    throw new Error('ملف النسخة المشفرة غير صالح.');
  }
  if (env.format !== 'jannah-ultra-encrypted-v1' || !env.saltB64 || !env.ivB64 || !env.cipherB64) {
    throw new Error('صيغة الملف ليست نسخة احتياطية مشفرة مدعومة.');
  }
  const key = await deriveKey(password, b64ToBytes(env.saltB64), env.iterations || 120000);
  try {
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(env.ivB64) }, key, b64ToBytes(env.cipherB64));
    const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as { data?: Partial<StudioDatabase> };
    if (!parsed.data) throw new Error('البيانات الداخلية فارغة.');
    return parsed.data;
  } catch {
    throw new Error('كلمة المرور غير صحيحة أو الملف تالف.');
  }
}
