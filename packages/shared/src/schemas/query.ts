import { z } from 'zod';
import {
  CRASH_SEVERITIES,
  CRASH_STATUSES,
  LIMITS,
  LOGIN_OUTCOMES,
  LOG_LEVELS,
} from '../constants/index.js';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(LIMITS.MAX_PAGE_SIZE)
    .default(LIMITS.DEFAULT_PAGE_SIZE),
});

export const crashQuerySchema = paginationQuerySchema.extend({
  severity: z.enum(CRASH_SEVERITIES).optional(),
  status: z.enum(CRASH_STATUSES).optional(),
  environment: z.string().trim().max(40).optional(),
  search: z.string().trim().max(200).optional(),
});

export const logQuerySchema = paginationQuerySchema.extend({
  level: z.enum(LOG_LEVELS).optional(),
  environment: z.string().trim().max(40).optional(),
  service: z.string().trim().max(100).optional(),
  search: z.string().trim().max(200).optional(),
});

export const loginEventQuerySchema = paginationQuerySchema.extend({
  outcome: z.enum(LOGIN_OUTCOMES).optional(),
  environment: z.string().trim().max(40).optional(),
  search: z.string().trim().max(200).optional(),
});

export const retentionPurgeSchema = z.object({
  olderThanDays: z.coerce
    .number()
    .int()
    .min(LIMITS.MIN_RETENTION_DAYS)
    .max(LIMITS.MAX_RETENTION_DAYS)
    .optional(),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type CrashQuery = z.infer<typeof crashQuerySchema>;
export type LogQuery = z.infer<typeof logQuerySchema>;
export type LoginEventQuery = z.infer<typeof loginEventQuerySchema>;
