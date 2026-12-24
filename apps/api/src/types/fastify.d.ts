import type { PrismaClient } from '@prisma/client';
import type { ProjectRole } from '@barbergo/shared';

export interface AuthUserContext {
  userId: string;
  email: string;
  name: string;
  accountId: string;
  accountName: string;
  sessionId: string;
}

export interface ApiKeyProjectContext {
  apiKeyId: string;
  projectId: string;
  environment: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }

  interface FastifyRequest {
    authUser?: AuthUserContext;
    projectRole?: ProjectRole;
    apiKeyProject?: ApiKeyProjectContext;
  }
}
