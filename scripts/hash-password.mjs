import crypto from 'node:crypto';

const password = process.argv[2];

if (!password) {
  console.error('Kullanım: node scripts/hash-password.mjs "<sifreniz>"');
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const derivedKey = crypto.scryptSync(password, salt, 64);
const hash = `scrypt:${salt.toString('hex')}:${derivedKey.toString('hex')}`;
const sessionSecret = crypto.randomBytes(32).toString('hex');

console.log(`APP_PASSWORD_HASH=${hash}`);
console.log(`AUTH_SESSION_SECRET=${sessionSecret}`);
