const WINDOW_MS = 15 * 60 * 1000; // 15 dakika
const MAX_ATTEMPTS = 5;

const attemptsByIp = new Map<string, number[]>();

function prune(timestamps: number[], now: number): number[] {
  const cutoff = now - WINDOW_MS;
  return timestamps.filter((ts) => ts > cutoff);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function checkRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  const active = prune(attemptsByIp.get(ip) ?? [], now);

  if (active.length === 0) {
    attemptsByIp.delete(ip);
    return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSec: 0 };
  }

  attemptsByIp.set(ip, active);

  if (active.length >= MAX_ATTEMPTS) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  return {
    allowed: true,
    remaining: MAX_ATTEMPTS - active.length,
    retryAfterSec: 0,
  };
}

export function recordFailedAttempt(ip: string): {
  remaining: number;
  locked: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const active = prune(attemptsByIp.get(ip) ?? [], now);
  active.push(now);
  attemptsByIp.set(ip, active);

  if (active.length >= MAX_ATTEMPTS) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return { remaining: 0, locked: true, retryAfterSec };
  }

  return {
    remaining: MAX_ATTEMPTS - active.length,
    locked: false,
    retryAfterSec: 0,
  };
}

export function clearRateLimit(ip: string): void {
  attemptsByIp.delete(ip);
}
