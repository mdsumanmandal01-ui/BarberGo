export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'fatal'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const CRASH_SEVERITIES = ['warning', 'error', 'fatal'] as const;
export type CrashSeverity = (typeof CRASH_SEVERITIES)[number];

export const CRASH_STATUSES = ['open', 'investigating', 'resolved', 'ignored'] as const;
export type CrashStatus = (typeof CRASH_STATUSES)[number];

export const LOGIN_OUTCOMES = [
  'success',
  'failure',
  'mfa_challenge',
  'mfa_failure',
  'locked_out',
  'logout',
  'token_revoked',
] as const;
export type LoginOutcome = (typeof LOGIN_OUTCOMES)[number];

export const PROJECT_ROLES = ['owner', 'admin', 'member', 'viewer'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const ALERT_CHANNELS = ['email', 'webhook', 'slack'] as const;
export type AlertChannel = (typeof ALERT_CHANNELS)[number];

export const ALERT_EVENT_TYPES = [
  'crash_spike',
  'new_crash',
  'fatal_log',
  'login_failure_spike',
] as const;
export type AlertEventType = (typeof ALERT_EVENT_TYPES)[number];

export const API_KEY_PREFIX = 'bg_live_';

export const SENSITIVE_FIELD_PATTERNS: readonly RegExp[] = [
  /pass(word|wd|phrase)?/i,
  /secret/i,
  /token/i,
  /api[-_]?key/i,
  /auth(orization)?/i,
  /cookie/i,
  /session/i,
  /otp/i,
  /pin/i,
  /cvv|cvc/i,
  /ssn/i,
  /credit[-_]?card/i,
  /private[-_]?key/i,
];

export const REDACTED_VALUE = '[REDACTED]';

export const LIMITS = {
  MAX_STACK_TRACE_LENGTH: 32_768,
  MAX_MESSAGE_LENGTH: 4_096,
  MAX_CONTEXT_JSON_BYTES: 32_768,
  MAX_PAGE_SIZE: 100,
  DEFAULT_PAGE_SIZE: 25,
  MIN_RETENTION_DAYS: 1,
  MAX_RETENTION_DAYS: 3650,
} as const;
