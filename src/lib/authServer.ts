import crypto from 'node:crypto';

/**
 * Sunucu taraflı sabit zamanlı (timing-safe) şifre doğrulama.
 * Öncelik sırası:
 *  1) APP_PASSWORD_HASH (scrypt:<saltHex>:<keyHex>)
 *  2) APP_PASSWORD (SHA-256 + timingSafeEqual)
 *  3) Hiçbiri tanımlı değilse fail-closed (false)
 */
export function verifyAppPassword(input: string): boolean {
  if (typeof input !== 'string' || input.length === 0) return false;

  const storedHash = process.env.APP_PASSWORD_HASH?.trim();
  if (storedHash) {
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const [, saltHex, expectedHex] = parts;
    if (!saltHex || !expectedHex) return false;

    try {
      const salt = Buffer.from(saltHex, 'hex');
      const expected = Buffer.from(expectedHex, 'hex');
      if (salt.length < 8 || expected.length !== 64) return false;

      const derived = crypto.scryptSync(input, salt, 64);
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  const plainPassword = process.env.APP_PASSWORD?.trim();
  if (plainPassword) {
    const inputDigest = crypto.createHash('sha256').update(input, 'utf8').digest();
    const expectedDigest = crypto.createHash('sha256').update(plainPassword, 'utf8').digest();
    return crypto.timingSafeEqual(inputDigest, expectedDigest);
  }

  return false;
}
