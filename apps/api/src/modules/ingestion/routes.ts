import {
  crashIngestSchema,
  logIngestSchema,
  loginEventIngestSchema,
} from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { requireApiKey } from '../../middleware/auth.js';
import { evaluateAlertRules } from '../../services/alert-evaluator.js';
import { computeCrashFingerprint } from '../../utils/crypto.js';
import { ValidationError } from '../../utils/errors.js';
import {
  assertNoRawCredentialsInLoginEvent,
  sanitizeRecord,
} from '../../utils/sanitize.js';

export function registerIngestionRoutes(app: FastifyInstance, env: EnvConfig): void {
  const ingestRateLimit = {
    max: env.RATE_LIMIT_INGEST_MAX,
    timeWindow: env.RATE_LIMIT_INGEST_WINDOW_MS,
  };

  app.post(
    '/ingest/crashes',
    {
      bodyLimit: env.MAX_INGEST_BODY_BYTES,
      preHandler: [requireApiKey],
      config: { rateLimit: ingestRateLimit },
    },
    async (request, reply) => {
      const input = crashIngestSchema.parse(request.body);
      const { projectId } = request.apiKeyProject!;

      const fingerprint =
        input.fingerprint ??
        computeCrashFingerprint(input.errorType, input.message, input.stackTrace);

      const sanitizedContext = sanitizeRecord(input.context);
      const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();

      const existing = await app.prisma.crashReport.findFirst({
        where: {
          projectId,
          fingerprint,
          status: { in: ['open', 'investigating'] },
        },
      });

      let crashId: string;
      let isNew = false;

      if (existing) {
        const updated = await app.prisma.crashReport.update({
          where: { id: existing.id },
          data: {
            occurrenceCount: { increment: 1 },
            lastSeenAt: occurredAt,
            stackTrace: input.stackTrace ?? existing.stackTrace,
            context: sanitizedContext as object,
          },
        });
        crashId = updated.id;
      } else {
        isNew = true;
        const created = await app.prisma.crashReport.create({
          data: {
            projectId,
            errorType: input.errorType,
            message: input.message,
            stackTrace: input.stackTrace,
            severity: input.severity,
            status: 'open',
            release: input.release,
            environment: input.environment,
            platform: input.platform,
            runtime: input.runtime,
            fingerprint,
            context: sanitizedContext as object,
            occurredAt,
            lastSeenAt: occurredAt,
          },
        });
        crashId = created.id;
      }

      if (isNew) {
        await evaluateAlertRules(app.prisma, projectId, 'new_crash').catch(() => {});
      }
      await evaluateAlertRules(app.prisma, projectId, 'crash_spike').catch(() => {});

      return reply.status(202).send({
        accepted: true,
        crashId,
        fingerprint,
      });
    },
  );

  app.post(
    '/ingest/logs',
    {
      bodyLimit: env.MAX_INGEST_BODY_BYTES,
      preHandler: [requireApiKey],
      config: { rateLimit: ingestRateLimit },
    },
    async (request, reply) => {
      const input = logIngestSchema.parse(request.body);
      const { projectId } = request.apiKeyProject!;

      const created = await app.prisma.applicationLog.create({
        data: {
          projectId,
          level: input.level,
          message: input.message,
          service: input.service,
          environment: input.environment,
          traceId: input.traceId,
          requestId: input.requestId,
          context: sanitizeRecord(input.context) as object,
          timestamp: input.timestamp ? new Date(input.timestamp) : new Date(),
        },
      });

      if (input.level === 'fatal') {
        await evaluateAlertRules(app.prisma, projectId, 'fatal_log').catch(() => {});
      }

      return reply.status(202).send({
        accepted: true,
        logId: created.id,
      });
    },
  );

  app.post(
    '/ingest/login-events',
    {
      bodyLimit: env.MAX_INGEST_BODY_BYTES,
      preHandler: [requireApiKey],
      config: { rateLimit: ingestRateLimit },
    },
    async (request, reply) => {
      if (request.body && typeof request.body === 'object') {
        try {
          assertNoRawCredentialsInLoginEvent(request.body as Record<string, unknown>);
        } catch (err) {
          throw new ValidationError((err as Error).message);
        }
      }

      const input = loginEventIngestSchema.parse(request.body);
      const { projectId } = request.apiKeyProject!;

      const created = await app.prisma.loginAuditEvent.create({
        data: {
          projectId,
          outcome: input.outcome,
          actorIdentifier: input.actorIdentifier,
          authMethod: input.authMethod,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
          country: input.country,
          failureReason: input.failureReason,
          environment: input.environment,
          metadata: sanitizeRecord(input.metadata) as object,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
      });

      if (['failure', 'mfa_failure', 'locked_out'].includes(input.outcome)) {
        await evaluateAlertRules(app.prisma, projectId, 'login_failure_spike').catch(() => {});
      }

      return reply.status(202).send({
        accepted: true,
        eventId: created.id,
      });
    },
  );
}
