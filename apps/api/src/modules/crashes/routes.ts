import { crashQuerySchema, updateCrashStatusSchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';

export function registerCrashRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/crashes',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const query = crashQuerySchema.parse(request.query);
      const { projectId } = request.params;

      const where = {
        projectId,
        ...(query.severity ? { severity: query.severity } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.environment ? { environment: query.environment } : {}),
        ...(query.search
          ? {
              OR: [
                { errorType: { contains: query.search, mode: 'insensitive' as const } },
                { message: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };

      const skip = (query.page - 1) * query.pageSize;

      const [items, total] = await Promise.all([
        app.prisma.crashReport.findMany({
          where,
          orderBy: { lastSeenAt: 'desc' },
          skip,
          take: query.pageSize,
        }),
        app.prisma.crashReport.count({ where }),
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

  app.get<{ Params: { projectId: string; crashId: string } }>(
    '/projects/:projectId/crashes/:crashId',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const crash = await app.prisma.crashReport.findFirst({
        where: {
          id: request.params.crashId,
          projectId: request.params.projectId,
        },
      });
      if (!crash) {
        throw new NotFoundError('Crash report not found');
      }
      return { crash };
    },
  );

  app.patch<{ Params: { projectId: string; crashId: string } }>(
    '/projects/:projectId/crashes/:crashId',
    { preHandler: [requireSession, requireProjectAccess('member')] },
    async (request) => {
      const input = updateCrashStatusSchema.parse(request.body);
      const existing = await app.prisma.crashReport.findFirst({
        where: {
          id: request.params.crashId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Crash report not found');
      }

      const updated = await app.prisma.crashReport.update({
        where: { id: existing.id },
        data: { status: input.status },
      });
      return { crash: updated };
    },
  );

  app.delete<{ Params: { projectId: string; crashId: string } }>(
    '/projects/:projectId/crashes/:crashId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.crashReport.findFirst({
        where: {
          id: request.params.crashId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Crash report not found');
      }

      await app.prisma.crashReport.delete({ where: { id: existing.id } });
      return { success: true };
    },
  );
}
