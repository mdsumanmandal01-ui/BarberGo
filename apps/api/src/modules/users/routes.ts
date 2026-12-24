import { addProjectMemberSchema, updateProjectMemberSchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export function registerUserRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/members',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const members = await app.prisma.projectMembership.findMany({
        where: { projectId: request.params.projectId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      return {
        items: members.map((m) => ({
          id: m.id,
          userId: m.userId,
          email: m.user.email,
          name: m.user.name,
          role: m.role,
          createdAt: m.createdAt.toISOString(),
        })),
      };
    },
  );

  app.post<{ Params: { projectId: string } }>(
    '/projects/:projectId/members',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request, reply) => {
      const input = addProjectMemberSchema.parse(request.body);

      const user = await app.prisma.user.findUnique({
        where: { email: input.email },
      });
      if (!user || user.accountId !== request.authUser!.accountId) {
        throw new NotFoundError('No registered user found with that email in this account');
      }

      const existing = await app.prisma.projectMembership.findUnique({
        where: {
          projectId_userId: {
            projectId: request.params.projectId,
            userId: user.id,
          },
        },
      });
      if (existing) {
        throw new ConflictError('User is already a member of this project');
      }

      const membership = await app.prisma.projectMembership.create({
        data: {
          projectId: request.params.projectId,
          userId: user.id,
          role: input.role,
        },
      });

      return reply.status(201).send({
        member: {
          id: membership.id,
          userId: user.id,
          email: user.email,
          name: user.name,
          role: membership.role,
          createdAt: membership.createdAt.toISOString(),
        },
      });
    },
  );

  app.patch<{ Params: { projectId: string; userId: string } }>(
    '/projects/:projectId/members/:userId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const input = updateProjectMemberSchema.parse(request.body);

      const existing = await app.prisma.projectMembership.findUnique({
        where: {
          projectId_userId: {
            projectId: request.params.projectId,
            userId: request.params.userId,
          },
        },
      });
      if (!existing) {
        throw new NotFoundError('Project membership not found');
      }
      if (existing.role === 'owner') {
        throw new ForbiddenError('Cannot change role of the project owner');
      }

      const updated = await app.prisma.projectMembership.update({
        where: { id: existing.id },
        data: { role: input.role },
      });

      return { member: updated };
    },
  );

  app.delete<{ Params: { projectId: string; userId: string } }>(
    '/projects/:projectId/members/:userId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.projectMembership.findUnique({
        where: {
          projectId_userId: {
            projectId: request.params.projectId,
            userId: request.params.userId,
          },
        },
      });
      if (!existing) {
        throw new NotFoundError('Project membership not found');
      }
      if (existing.role === 'owner') {
        throw new ForbiddenError('Cannot remove the project owner');
      }

      await app.prisma.projectMembership.delete({ where: { id: existing.id } });
      return { success: true };
    },
  );
}
