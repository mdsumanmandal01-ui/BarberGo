import { REDACTED_VALUE, SENSITIVE_FIELD_PATTERNS } from '@barbergo/shared';

const FORBIDDEN_LOGIN_KEYS = new Set([
  'password',
  'passwd',
  'otp',
  'token',
  'sessionToken',
  'secret',
  'pin',
]);

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key));
}

export function sanitizePayloadValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[TRUNCATED_DEPTH]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    const redacted = value
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, `Bearer ${REDACTED_VALUE}`)
      .replace(/bg_live_[A-Za-z0-9\-_]+/g, REDACTED_VALUE);
    return redacted.length > 2048 ? `${redacted.slice(0, 2048)}...[TRUNCATED]` : redacted;
  }

  if (typeof value === 'number' || typeof value === 'boolean') return value;

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizePayloadValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>).slice(0, 100)) {
      if (isSensitiveKey(key)) {
        out[key] = REDACTED_VALUE;
      } else {
        out[key] = sanitizePayloadValue(val, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

export function sanitizeMetadata(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input || typeof input !== 'object') return {};
  const result = sanitizePayloadValue(input, 0);
  return typeof result === 'object' && result !== null && !Array.isArray(result)
    ? (result as Record<string, unknown>)
    : {};
}

export function stripForbiddenLoginFields(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!FORBIDDEN_LOGIN_KEYS.has(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}
