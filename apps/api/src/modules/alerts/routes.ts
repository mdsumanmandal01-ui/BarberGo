import { createAlertRuleSchema, updateAlertRuleSchema } from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, requireProjectAccess } from '../../middleware/auth.js';
import { NotFoundError, ValidationError } from '../../utils/errors.js';
import { assertSafeWebhookUrl } from '../../utils/ssrf.js';

export function registerAlertRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  app.get<{ Params: { projectId: string } }>(
    '/projects/:projectId/alerts',
    { preHandler: [requireSession, requireProjectAccess('viewer')] },
    async (request) => {
      const rules = await app.prisma.alertRule.findMany({
        where: { projectId: request.params.projectId },
        orderBy: { createdAt: 'desc' },
      });
      return { items: rules };
    },
  );

  app.post<{ Params: { projectId: string } }>(
    '/projects/:projectId/alerts',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request, reply) => {
      const input = createAlertRuleSchema.parse(request.body);
      if (input.channel === 'webhook' || input.channel === 'slack') {
        try {
          await assertSafeWebhookUrl(input.target);
        } catch (err) {
          throw new ValidationError((err as Error).message);
        }
      }
      const created = await app.prisma.alertRule.create({
        data: {
          projectId: request.params.projectId,
          name: input.name,
          eventType: input.eventType,
          thresholdCount: input.thresholdCount,
          windowMinutes: input.windowMinutes,
          channel: input.channel,
          target: input.target,
          enabled: input.enabled,
        },
      });
      return reply.status(201).send({ alert: created });
    },
  );

  app.patch<{ Params: { projectId: string; alertId: string } }>(
    '/projects/:projectId/alerts/:alertId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const input = updateAlertRuleSchema.parse(request.body);
      const existing = await app.prisma.alertRule.findFirst({
        where: {
          id: request.params.alertId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Alert rule not found');
      }

      const nextChannel = input.channel ?? existing.channel;
      const nextTarget = input.target ?? existing.target;
      if (nextChannel === 'webhook' || nextChannel === 'slack') {
        try {
          await assertSafeWebhookUrl(nextTarget);
        } catch (err) {
          throw new ValidationError((err as Error).message);
        }
      }

      const updated = await app.prisma.alertRule.update({
        where: { id: existing.id },
        data: input,
      });
      return { alert: updated };
    },
  );

  app.delete<{ Params: { projectId: string; alertId: string } }>(
    '/projects/:projectId/alerts/:alertId',
    { preHandler: [requireSession, requireProjectAccess('admin')] },
    async (request) => {
      const existing = await app.prisma.alertRule.findFirst({
        where: {
          id: request.params.alertId,
          projectId: request.params.projectId,
        },
      });
      if (!existing) {
        throw new NotFoundError('Alert rule not found');
      }

      await app.prisma.alertRule.delete({ where: { id: existing.id } });
      return { success: true };
    },
  );
}
