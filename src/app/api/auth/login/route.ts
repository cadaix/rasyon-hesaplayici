import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  getSessionMaxAge,
  isAuthConfigured,
  sanitizeNextPath,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';
import { verifyAppPassword } from '@/lib/authServer';
import {
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  recordFailedAttempt,
} from '@/lib/rateLimit';

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // curl veya aynı-origin form/fetch
  const expectedHost =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host');
  if (!expectedHost) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: 'Geçersiz istek kaynağı.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: 'Giriş şifresi ortam değişkeni tanımlı değil.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    const mins = Math.max(1, Math.ceil(limit.retryAfterSec / 60));
    return NextResponse.json(
      {
        error: `Çok fazla hatalı deneme yapıldı. Lütfen yaklaşık ${mins} dakika sonra tekrar deneyin.`,
      },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(limit.retryAfterSec),
        },
      }
    );
  }

  let body: { password?: unknown; rememberMe?: unknown; next?: unknown };
  try {
    body = (await request.json()) as {
      password?: unknown;
      rememberMe?: unknown;
      next?: unknown;
    };
  } catch {
    return NextResponse.json(
      { error: 'Geçersiz istek verisi.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const rememberMe = Boolean(body.rememberMe);
  const nextPath = sanitizeNextPath(typeof body.next === 'string' ? body.next : '/');

  if (!password || !verifyAppPassword(password)) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const result = recordFailedAttempt(ip);

    if (result.locked) {
      const mins = Math.max(1, Math.ceil(result.retryAfterSec / 60));
      return NextResponse.json(
        {
          error: `Çok fazla hatalı deneme yapıldı. Hesap ${mins} dakika kilitlendi.`,
        },
        {
          status: 429,
          headers: {
            'Cache-Control': 'no-store',
            'Retry-After': String(result.retryAfterSec),
          },
        }
      );
    }

    return NextResponse.json(
      { error: `Şifre hatalı. Kalan deneme: ${result.remaining}` },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  clearRateLimit(ip);

  const token = await createSessionToken(rememberMe);
  const response = NextResponse.json(
    { ok: true, redirectTo: nextPath },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: getSessionMaxAge(rememberMe),
  });

  return response;
}
