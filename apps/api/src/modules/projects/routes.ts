import {
  createProjectSchema,
  retentionPurgeSchema,
  updateProjectSchema,
} from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { purgeProjectExpiredData } from '../../queues/retention-queue.js';
import { slugifyProjectName } from '../../utils/crypto.js';
import { ConflictError, NotFoundError } from '../../utils/errors.js';

export function registerProjectRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get('/projects', { preHandler: [requireSession] }, async (request) => {
    const memberships = await app.prisma.projectMembership.findMany({
      where: { userId: request.authUser!.userId },
      include: { project: true },
      orderBy: { createdAt: 'asc' },
    });

    return {
      items: memberships.map((m) => ({
        id: m.project.id,
        name: m.project.name,
        slug: m.project.slug,
        environment: m.project.environment,
        retentionDays: m.project.retentionDays,
        role: m.role,
        createdAt: m.project.createdAt.toISOString(),
        updatedAt: m.project.updatedAt.toISOString(),
      })),
    };
  });

  app.post('/projects', { preHandler: [requireSession] }, async (request, reply) => {
    const input = createProjectSchema.parse(request.body);
    const slug = input.slug ?? slugifyProjectName(input.name);

    const existing = await app.prisma.project.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictError('A project with this slug already exists');
    }

    const project = await app.prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          accountId: request.authUser!.accountId,
          name: input.name,
          slug,
          environment: input.environment,
          retentionDays: input.retentionDays,
        },
      });

      await tx.projectMembership.create({
        data: {
          projectId: created.id,
          userId: request.authUser!.userId,
          role: 'owner',
        },
      });

      return created;
    });

    return reply.status(201).send({
      project: {
        id: project.id,
        name: project.name,
        slug: project.slug,
        environment: project.environment,
        retentionDays: project.retentionDays,
        role: 'owner',
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      },
    });
  });

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const project = await app.prisma.project.findUnique({
        where: { id: request.params.projectId },
      });
      if (!project) {
        throw new NotFoundError('Project not found');
      }
      return {
        project: {
          ...project,
          role: request.projectRole,
          createdAt: project.createdAt.toISOString(),
          updatedAt: project.updatedAt.toISOString(),
        },
      };
    },
  );

  app.patch<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const input = updateProjectSchema.parse(request.body);
      const updated = await app.prisma.project.update({
        where: { id: request.params.projectId },
        data: input,
      });
      return {
        project: {
          ...updated,
          role: request.projectRole,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      };
    },
  );

  app.delete<{ Params: { projectId: string } }>(
    '/projects/:projectId',
    { preHandler: [requireSession, requireProjectAccess('owner')] },
    async (request) => {
      await app.prisma.project.delete({
        where: { id: request.params.projectId },
      });
      return { success: true };
    },
  );

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/overview',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const { projectId } = request.params;
      const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const [
        openCrashes,
        fatalCrashes,
        totalLogs24h,
        errorLogs24h,
        loginSuccess24h,
        loginFailure24h,
        recentCrashes,
        recentLogins,
      ] = await Promise.all([
        app.prisma.crashReport.count({
          where: { projectId, status: { in: ['open', 'investigating'] } },
        }),
        app.prisma.crashReport.count({
          where: { projectId, severity: 'fatal', status: { not: 'resolved' } },
        }),
        app.prisma.applicationLog.count({
          where: { projectId, timestamp: { gte: last24h } },
        }),
        app.prisma.applicationLog.count({
          where: { projectId, level: { in: ['error', 'fatal'] }, timestamp: { gte: last24h } },
        }),
        app.prisma.loginAuditEvent.count({
          where: { projectId, outcome: 'success', occurredAt: { gte: last24h } },
        }),
        app.prisma.loginAuditEvent.count({
          where: {
            projectId,
            outcome: { in: ['failure', 'mfa_failure', 'locked_out'] },
            occurredAt: { gte: last24h },
          },
        }),
        app.prisma.crashReport.findMany({
          where: { projectId },
          orderBy: { lastSeenAt: 'desc' },
          take: 5,
        }),
        app.prisma.loginAuditEvent.findMany({
          where: { projectId },
          orderBy: { occurredAt: 'desc' },
          take: 5,
        }),
      ]);

      return {
        summary: {
          openCrashes,
          fatalCrashes,
          totalLogs24h,
          errorLogs24h,
          loginSuccess24h,
          loginFailure24h,
        },
        recentCrashes,
        recentLogins,
      };
    },
  );

  app.post<{ Params: { projectId: string } }>(
    '/projects/:projectId/purge',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const input = retentionPurgeSchema.parse(request.body ?? {});
      const project = await app.prisma.project.findUnique({
        where: { id: request.params.projectId },
      });
      if (!project) {
        throw new NotFoundError('Project not found');
      }

      const days = input.olderThanDays ?? project.retentionDays;
      const result = await purgeProjectExpiredData(app.prisma, project.id, days);
      return { purged: result, olderThanDays: days };
    },
  );
}
