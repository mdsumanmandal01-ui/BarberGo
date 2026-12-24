import type { PrismaClient } from '@prisma/client';
import Fastify, { type FastifyInstance } from 'fastify';
import { type EnvConfig, loadEnv } from './config/env.js';
import { getPrismaClient } from './database/prisma.js';
import { registerAlertRoutes } from './modules/alerts/routes.js';
import { registerApiKeyRoutes } from './modules/api-keys/routes.js';
import { registerAuthRoutes } from './modules/authentication/routes.js';
import { registerCrashRoutes } from './modules/crashes/routes.js';
import { registerIngestionRoutes } from './modules/ingestion/routes.js';
import { registerLogRoutes } from './modules/logs/routes.js';
import { registerLoginEventRoutes } from './modules/login-events/routes.js';
import { registerProjectRoutes } from './modules/projects/routes.js';
import { registerUserRoutes } from './modules/users/routes.js';
import { registerSecurityPlugins } from './plugins/security.js';
import { errorHandler } from './utils/errors.js';

export interface BuildAppOptions {
  env?: EnvConfig;
  prisma?: PrismaClient;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();
  const prisma = options.prisma ?? getPrismaClient();

  const app = Fastify({
    logger: options.logger ?? env.NODE_ENV !== 'test',
    bodyLimit: 1024 * 1024, // 1MB default for standard API routes; ingestion uses stricter limit
    trustProxy: true,
  });

  app.decorate('prisma', prisma);
  app.setErrorHandler(errorHandler);

  await registerSecurityPlugins(app, env);

  app.get('/health', async () => ({
    status: 'ok',
    service: 'barbergo-api',
    timestamp: new Date().toISOString(),
  }));

  await app.register(
    async (v1) => {
      registerAuthRoutes(v1, env);
      registerProjectRoutes(v1, env);
      registerApiKeyRoutes(v1, env);
      registerUserRoutes(v1, env);
      registerIngestionRoutes(v1, env);
      registerCrashRoutes(v1, env);
      registerLogRoutes(v1, env);
      registerLoginEventRoutes(v1, env);
      registerAlertRoutes(v1, env);
    },
    { prefix: '/api/v1' },
  );

  return app;
}
