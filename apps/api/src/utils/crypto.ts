import crypto from 'node:crypto';
import { API_KEY_PREFIX } from '@barbergo/shared';

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function generateApiKey(): { rawKey: string; keyPrefix: string; keyHash: string } {
  const randomPart = crypto.randomBytes(24).toString('base64url');
  const rawKey = `${API_KEY_PREFIX}${randomPart}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function computeCrashFingerprint(
  errorType: string,
  message: string,
  stackTrace?: string,
): string {
  const firstFrame = stackTrace
    ?.split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('at ')) ?? '';
  const normalizedMessage = message.replace(/\b[0-9a-f]{8,}\b/gi, '<id>').slice(0, 200);
  return crypto
    .createHash('sha256')
    .update(`${errorType}|${normalizedMessage}|${firstFrame}`)
    .digest('hex')
    .slice(0, 32);
}

export function slugifyProjectName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'project'}-${suffix}`;
}
