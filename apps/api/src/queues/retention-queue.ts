import type { PrismaClient } from '@prisma/client';

export interface RetentionPurgeSummary {
  projectsProcessed: number;
  crashesDeleted: number;
  logsDeleted: number;
  loginEventsDeleted: number;
  sessionsDeleted: number;
}

export async function purgeProjectExpiredData(
  prisma: PrismaClient,
  projectId: string,
  retentionDays: number,
): Promise<{ crashesDeleted: number; logsDeleted: number; loginEventsDeleted: number }> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  const [crashes, logs, loginEvents] = await Promise.all([
    prisma.crashReport.deleteMany({
      where: { projectId, occurredAt: { lt: cutoff } },
    }),
    prisma.applicationLog.deleteMany({
      where: { projectId, timestamp: { lt: cutoff } },
    }),
    prisma.loginAuditEvent.deleteMany({
      where: { projectId, occurredAt: { lt: cutoff } },
    }),
  ]);

  return {
    crashesDeleted: crashes.count,
    logsDeleted: logs.count,
    loginEventsDeleted: loginEvents.count,
  };
}

export async function runGlobalRetentionPurge(
  prisma: PrismaClient,
): Promise<RetentionPurgeSummary> {
  const projects = await prisma.project.findMany({
    select: { id: true, retentionDays: true },
  });

  let crashesDeleted = 0;
  let logsDeleted = 0;
  let loginEventsDeleted = 0;

  for (const project of projects) {
    const result = await purgeProjectExpiredData(prisma, project.id, project.retentionDays);
    crashesDeleted += result.crashesDeleted;
    logsDeleted += result.logsDeleted;
    loginEventsDeleted += result.loginEventsDeleted;
  }

  const expiredSessions = await prisma.session.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });

  return {
    projectsProcessed: projects.length,
    crashesDeleted,
    logsDeleted,
    loginEventsDeleted,
    sessionsDeleted: expiredSessions.count,
  };
}
