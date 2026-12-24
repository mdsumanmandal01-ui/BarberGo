import { z } from 'zod';
import {
  ALERT_CHANNELS,
  ALERT_EVENT_TYPES,
  CRASH_STATUSES,
  LIMITS,
  PROJECT_ROLES,
} from '../constants/index.js';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens')
    .optional(),
  environment: z.string().trim().min(1).max(40).default('production'),
  retentionDays: z
    .number()
    .int()
    .min(LIMITS.MIN_RETENTION_DAYS)
    .max(LIMITS.MAX_RETENTION_DAYS)
    .default(90),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  environment: z.string().trim().min(1).max(40).optional(),
  retentionDays: z
    .number()
    .int()
    .min(LIMITS.MIN_RETENTION_DAYS)
    .max(LIMITS.MAX_RETENTION_DAYS)
    .optional(),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  expiresInDays: z.number().int().min(1).max(3650).optional(),
});

export const addProjectMemberSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  role: z.enum(PROJECT_ROLES).exclude(['owner']),
});

export const updateProjectMemberSchema = z.object({
  role: z.enum(PROJECT_ROLES).exclude(['owner']),
});

export const updateCrashStatusSchema = z.object({
  status: z.enum(CRASH_STATUSES),
});

export const createAlertRuleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  eventType: z.enum(ALERT_EVENT_TYPES),
  thresholdCount: z.number().int().min(1).max(100_000).default(1),
  windowMinutes: z.number().int().min(1).max(1440).default(15),
  channel: z.enum(ALERT_CHANNELS),
  target: z.string().trim().min(3).max(500),
  enabled: z.boolean().default(true),
});

export const updateAlertRuleSchema = createAlertRuleSchema.partial();

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberSchema>;
export type UpdateCrashStatusInput = z.infer<typeof updateCrashStatusSchema>;
export type CreateAlertRuleInput = z.infer<typeof createAlertRuleSchema>;
export type UpdateAlertRuleInput = z.infer<typeof updateAlertRuleSchema>;
