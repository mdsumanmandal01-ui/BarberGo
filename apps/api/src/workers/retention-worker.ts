import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { runGlobalRetentionPurge } from '../queues/retention-queue.js';

export function startRetentionWorker(
  prisma: PrismaClient,
  logger: FastifyBaseLogger,
  intervalMs = 60 * 60 * 1000,
): () => void {
  const timer = setInterval(async () => {
    try {
      const summary = await runGlobalRetentionPurge(prisma);
      logger.info({ summary }, 'Completed scheduled retention purge');
    } catch (err) {
      logger.error({ err }, 'Scheduled retention purge failed');
    }
  }, intervalMs);

  timer.unref();

  return () => {
    clearInterval(timer);
  };
}
