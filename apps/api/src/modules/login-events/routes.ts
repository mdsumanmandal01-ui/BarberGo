import { loginEventQuerySchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';

export function registerLoginEventRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/login-events',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const query = loginEventQuerySchema.parse(request.query);
      const { projectId } = request.params;

      const where = {
        projectId,
        ...(query.outcome ? { outcome: query.outcome } : {}),
        ...(query.environment ? { environment: query.environment } : {}),
        ...(query.search
          ? {
              OR: [
                { actorIdentifier: { contains: query.search, mode: 'insensitive' as const } },
                { ipAddress: { contains: query.search, mode: 'insensitive' as const } },
                { failureReason: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };

      const skip = (query.page - 1) * query.pageSize;

      const [items, total] = await Promise.all([
        app.prisma.loginAuditEvent.findMany({
          where,
          orderBy: { occurredAt: 'desc' },
          skip,
          take: query.pageSize,
        }),
        app.prisma.loginAuditEvent.count({ where }),
      ]);

      return {
        items,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      };
    },
  );

  app.delete<{ Params: { projectId: string; eventId: string } }>(
    '/projects/:projectId/login-events/:eventId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.loginAuditEvent.findFirst({
        where: {
          id: request.params.eventId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Login audit event not found');
      }

      await app.prisma.loginAuditEvent.delete({ where: { id: existing.id } });
      return { success: true };
    },
  );
}
