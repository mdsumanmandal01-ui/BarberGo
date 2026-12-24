import { logQuerySchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';

export function registerLogRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/logs',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const query = logQuerySchema.parse(request.query);
      const { projectId } = request.params;

      const where = {
        projectId,
        ...(query.level ? { level: query.level } : {}),
        ...(query.environment ? { environment: query.environment } : {}),
        ...(query.service ? { service: query.service } : {}),
        ...(query.search
          ? {
              OR: [
                { message: { contains: query.search, mode: 'insensitive' as const } },
                { traceId: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };

      const skip = (query.page - 1) * query.pageSize;

      const [items, total] = await Promise.all([
        app.prisma.applicationLog.findMany({
          where,
          orderBy: { timestamp: 'desc' },
          skip,
          take: query.pageSize,
        }),
        app.prisma.applicationLog.count({ where }),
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

  app.delete<{ Params: { projectId: string; logId: string } }>(
    '/projects/:projectId/logs/:logId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.applicationLog.findFirst({
        where: {
          id: request.params.logId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Log entry not found');
      }

      await app.prisma.applicationLog.delete({ where: { id: existing.id } });
      return { success: true };
    },
  );
}
