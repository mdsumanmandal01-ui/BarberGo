import { createApiKeySchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { generateApiKey } from '../../utils/crypto.js';
import { ConflictError, NotFoundError } from '../../utils/errors.js';

export function registerApiKeyRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/api-keys',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const keys = await app.prisma.apiKey.findMany({
        where: { projectId: request.params.projectId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          lastUsedAt: true,
          expiresAt: true,
          revokedAt: true,
          createdAt: true,
        },
      });
      return { items: keys };
    },
  );

  app.post<{ Params: { projectId: string } }>(
    '/projects/:projectId/api-keys',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request, reply) => {
      const input = createApiKeySchema.parse(request.body);
      const { rawKey, keyPrefix, keyHash } = generateApiKey();

      const expiresAt = input.expiresInDays
        ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
        : null;

      const created = await app.prisma.apiKey.create({
        data: {
          projectId: request.params.projectId,
          createdByUserId: request.authUser!.userId,
          name: input.name,
          keyPrefix,
          keyHash,
          expiresAt,
        },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      // Raw key is returned ONCE upon creation and never stored or returned again.
      return reply.status(201).send({
        apiKey: created,
        rawKey,
      });
    },
  );

  app.post<{ Params: { projectId: string; keyId: string } }>(
    '/projects/:projectId/api-keys/:keyId/rotate',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.apiKey.findFirst({
        where: {
          id: request.params.keyId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('API key not found');
      }
      if (existing.revokedAt !== null) {
        throw new ConflictError('Cannot rotate a revoked API key');
      }

      const { rawKey, keyPrefix, keyHash } = generateApiKey();

      const rotated = await app.prisma.$transaction(async (tx) => {
        await tx.apiKey.update({
          where: { id: existing.id },
          data: { revokedAt: new Date() },
        });

        return tx.apiKey.create({
          data: {
            projectId: request.params.projectId,
            createdByUserId: request.authUser!.userId,
            name: existing.name,
            keyPrefix,
            keyHash,
            expiresAt: existing.expiresAt,
          },
          select: {
            id: true,
            name: true,
            keyPrefix: true,
            expiresAt: true,
            createdAt: true,
          },
        });
      });

      return { apiKey: rotated, rawKey };
    },
  );

  app.post<{ Params: { projectId: string; keyId: string } }>(
    '/projects/:projectId/api-keys/:keyId/revoke',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.apiKey.findFirst({
        where: {
          id: request.params.keyId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('API key not found');
      }
      if (existing.revokedAt !== null) {
        throw new ConflictError('Cannot rotate a revoked API key');
      }

      await app.prisma.apiKey.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });

      return { success: true };
    },
  );
}
