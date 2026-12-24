import { REDACTED_VALUE, SENSITIVE_FIELD_PATTERNS } from '@barbergo/shared';

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key));
}

function redactStringSecrets(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, `Bearer ${REDACTED_VALUE}`)
    .replace(/bg_live_[A-Za-z0-9\-_]+/g, REDACTED_VALUE);
}

export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return '[TRUNCATED_DEPTH]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    const redacted = redactStringSecrets(value);
    return redacted.length > 2048 ? `${redacted.slice(0, 2048)}...[TRUNCATED]` : redacted;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 100);
    for (const [key, val] of entries) {
      if (isSensitiveKey(key)) {
        out[key] = REDACTED_VALUE;
      } else {
        out[key] = sanitizeValue(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function sanitizeRecord(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    return {};
  }
  const sanitized = sanitizeValue(input, 0);
  return typeof sanitized === 'object' && sanitized !== null && !Array.isArray(sanitized)
    ? (sanitized as Record<string, unknown>)
    : {};
}

export function assertNoRawCredentialsInLoginEvent(payload: Record<string, unknown>): void {
  const forbiddenKeys = ['password', 'passwd', 'otp', 'token', 'sessionToken', 'secret'];
  for (const key of Object.keys(payload)) {
    if (forbiddenKeys.includes(key)) {
      throw new Error(`Forbidden credential field "${key}" in login audit event`);
    }
  }
}
