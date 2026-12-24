import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://barbergo:change_me_in_production@localhost:5432/barbergo?schema=public'),
  SESSION_SECRET: z
    .string()
    .min(16)
    .default('dev-only-session-secret-change-in-production'),
  SESSION_COOKIE_NAME: z.string().default('barbergo_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(15),
  RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_INGEST_MAX: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_INGEST_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_API_MAX: z.coerce.number().int().min(1).default(120),
  RATE_LIMIT_API_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  MAX_INGEST_BODY_BYTES: z.coerce.number().int().min(1024).default(262_144),
  DEFAULT_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<string, string>>): EnvConfig {
  const parsed = envSchema.parse({
    ...process.env,
    ...overrides,
  });

  if (
    parsed.NODE_ENV === 'production' &&
    parsed.SESSION_SECRET.includes('dev-only')
  ) {
    throw new Error('SESSION_SECRET must be set to a strong random secret in production');
  }

  return parsed;
}
