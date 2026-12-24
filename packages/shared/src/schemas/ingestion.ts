import { z } from 'zod';
import {
  CRASH_SEVERITIES,
  LIMITS,
  LOGIN_OUTCOMES,
  LOG_LEVELS,
} from '../constants/index.js';

const safeMetadataRecord = z
  .record(z.string().max(100), z.unknown())
  .optional()
  .default({});

export const crashIngestSchema = z.object({
  errorType: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(LIMITS.MAX_MESSAGE_LENGTH),
  stackTrace: z.string().max(LIMITS.MAX_STACK_TRACE_LENGTH).optional(),
  severity: z.enum(CRASH_SEVERITIES).default('error'),
  release: z.string().trim().max(100).optional(),
  environment: z.string().trim().max(40).default('production'),
  platform: z.string().trim().max(60).optional(),
  runtime: z.string().trim().max(80).optional(),
  fingerprint: z.string().trim().max(128).optional(),
  context: safeMetadataRecord,
  occurredAt: z.string().datetime().optional(),
});

export const logIngestSchema = z.object({
  level: z.enum(LOG_LEVELS).default('info'),
  message: z.string().trim().min(1).max(LIMITS.MAX_MESSAGE_LENGTH),
  service: z.string().trim().max(100).optional(),
  environment: z.string().trim().max(40).default('production'),
  traceId: z.string().trim().max(128).optional(),
  requestId: z.string().trim().max(128).optional(),
  context: safeMetadataRecord,
  timestamp: z.string().datetime().optional(),
});

export const loginEventIngestSchema = z.object({
  outcome: z.enum(LOGIN_OUTCOMES),
  actorIdentifier: z.string().trim().min(1).max(255),
  authMethod: z.string().trim().max(60).default('password'),
  ipAddress: z.string().trim().max(64).optional(),
  userAgent: z.string().trim().max(512).optional(),
  country: z.string().trim().max(64).optional(),
  failureReason: z.string().trim().max(255).optional(),
  environment: z.string().trim().max(40).default('production'),
  metadata: safeMetadataRecord,
  occurredAt: z.string().datetime().optional(),
});

export type CrashIngestInput = z.infer<typeof crashIngestSchema>;
export type LogIngestInput = z.infer<typeof logIngestSchema>;
export type LoginEventIngestInput = z.infer<typeof loginEventIngestSchema>;
