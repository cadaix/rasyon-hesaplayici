import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Kimlik doğrulama uç noktaları açık bırakılır (kendi içinde rate limit ve CSRF kontrolü vardır)
  if (pathname === '/api/auth/login' || pathname === '/api/auth/logout') {
    return applySecurityHeaders(NextResponse.next());
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authenticated = await verifySessionToken(token);

  // Giriş sayfası
  if (pathname === '/giris') {
    if (authenticated) {
      return applySecurityHeaders(NextResponse.redirect(new URL('/', request.url)));
    }
    const res = applySecurityHeaders(NextResponse.next());
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  // Korumalı API rotaları (ör. /api/feed-prices)
  if (pathname.startsWith('/api/')) {
    if (!authenticated) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'Yetkisiz erişim.' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } }
        )
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // Korumalı sayfalar (/, /yemler, /rehber vb.)
  if (!authenticated) {
    const loginUrl = new URL('/giris', request.url);
    const fullTarget = `${pathname}${search}`;
    if (fullTarget && fullTarget !== '/') {
      loginUrl.searchParams.set('next', fullTarget);
    }
    const redirectRes = NextResponse.redirect(loginUrl);
    redirectRes.headers.set('Cache-Control', 'no-store');
    return applySecurityHeaders(redirectRes);
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
