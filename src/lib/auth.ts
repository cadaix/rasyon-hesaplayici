export const SESSION_COOKIE_NAME = 'rasyonpro_session';

const SHORT_SESSION_SEC = 12 * 60 * 60; // 12 saat
const REMEMBER_SESSION_SEC = 7 * 24 * 60 * 60; // 7 gün

interface SessionPayload {
  v: 1;
  iat: number;
  exp: number;
  nonce: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const buf = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function isAuthConfigured(): boolean {
  return Boolean(process.env.APP_PASSWORD_HASH?.trim() || process.env.APP_PASSWORD?.trim());
}

function getRawSigningSecret(): string | null {
  const explicit = process.env.AUTH_SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const fallback = process.env.APP_PASSWORD_HASH?.trim() || process.env.APP_PASSWORD?.trim();
  return fallback || null;
}

async function importHmacKey(): Promise<CryptoKey | null> {
  const rawSecret = getRawSigningSecret();
  if (!rawSecret) return null;

  const keyMaterial = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`rasyonpro:session:v1:${rawSecret}`)
  );

  return crypto.subtle.importKey(
    'raw',
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export function getSessionMaxAge(rememberMe: boolean): number {
  return rememberMe ? REMEMBER_SESSION_SEC : SHORT_SESSION_SEC;
}

export async function createSessionToken(rememberMe: boolean): Promise<string> {
  const key = await importHmacKey();
  if (!key) {
    throw new Error('Oturum anahtarı yapılandırılmamış.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);

  const payload: SessionPayload = {
    v: 1,
    iat: nowSec,
    exp: nowSec + getSessionMaxAge(rememberMe),
    nonce: bytesToBase64Url(nonceBytes),
  };

  const encodedPayload = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(encodedPayload));
  const encodedSig = bytesToBase64Url(new Uint8Array(signature));

  return `${encodedPayload}.${encodedSig}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token || !isAuthConfigured()) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return false;

  const key = await importHmacKey();
  if (!key) return false;

  const sigBytes = base64UrlToBytes(encodedSig);
  if (!sigBytes) return false;

  const validSig = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    encoder.encode(encodedPayload)
  );
  if (!validSig) return false;

  const payloadBytes = base64UrlToBytes(encodedPayload);
  if (!payloadBytes) return false;

  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as Partial<SessionPayload>;
    if (payload.v !== 1) return false;
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    return payload.exp > nowSec;
  } catch {
    return false;
  }
}

/**
 * Open-redirect koruması: yalnızca tek '/' ile başlayan dahili yolları kabul eder.
 */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/';
  }
  if (trimmed === '/giris' || trimmed.startsWith('/giris?')) {
    return '/';
  }
  return trimmed;
}
