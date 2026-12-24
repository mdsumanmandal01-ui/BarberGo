import type { AlertEventType } from '@barbergo/shared';
import type { PrismaClient } from '@prisma/client';
import { postPinnedJson } from '../utils/ssrf.js';

export interface AlertDispatchPayload {
  ruleId: string;
  ruleName: string;
  projectId: string;
  eventType: AlertEventType;
  count: number;
  thresholdCount: number;
  windowMinutes: number;
  triggeredAt: string;
}

export type AlertDispatcher = (
  channel: string,
  target: string,
  payload: AlertDispatchPayload,
) => Promise<void>;

async function postJsonWithTimeout(
  url: string,
  body: unknown,
  timeoutMs = 5000,
): Promise<void> {
  await postPinnedJson(url, body, { timeoutMs });
}

export const defaultAlertDispatcher: AlertDispatcher = async (
  channel,
  target,
  payload,
) => {
  if (channel === 'webhook') {
    await postJsonWithTimeout(target, {
      source: 'barbergo',
      alert: payload,
    });
    return;
  }

  if (channel === 'slack') {
    await postJsonWithTimeout(target, {
      text: `[BarberGo Alert] ${payload.ruleName}: ${payload.eventType} reached ${payload.count} events (threshold ${payload.thresholdCount} in ${payload.windowMinutes}m) for project ${payload.projectId}.`,
    });
    return;
  }

  // Email channel requires an external SMTP/provider integration; log structured notice.
  console.warn(
    `[BarberGo Alert] Email alert "${payload.ruleName}" triggered for ${target} (${payload.eventType}: ${payload.count}/${payload.thresholdCount})`,
  );
};

export async function evaluateAlertRules(
  prisma: PrismaClient,
  projectId: string,
  eventType: AlertEventType,
  dispatcher: AlertDispatcher = defaultAlertDispatcher,
): Promise<number> {
  const rules = await prisma.alertRule.findMany({
    where: {
      projectId,
      eventType,
      enabled: true,
    },
  });

  if (rules.length === 0) return 0;

  const now = new Date();
  let triggered = 0;

  for (const rule of rules) {
    const windowStart = new Date(now.getTime() - rule.windowMinutes * 60_000);

    // Avoid re-triggering within the same window
    if (rule.lastTriggeredAt && rule.lastTriggeredAt.getTime() > windowStart.getTime()) {
      continue;
    }

    let count = 0;
    if (eventType === 'new_crash' || eventType === 'crash_spike') {
      count = await prisma.crashReport.count({
        where: { projectId, lastSeenAt: { gte: windowStart } },
      });
    } else if (eventType === 'fatal_log') {
      count = await prisma.applicationLog.count({
        where: { projectId, level: 'fatal', timestamp: { gte: windowStart } },
      });
    } else if (eventType === 'login_failure_spike') {
      count = await prisma.loginAuditEvent.count({
        where: {
          projectId,
          outcome: { in: ['failure', 'mfa_failure', 'locked_out'] },
          occurredAt: { gte: windowStart },
        },
      });
    }

    if (count >= rule.thresholdCount) {
      await prisma.alertRule.update({
        where: { id: rule.id },
        data: { lastTriggeredAt: now },
      });

      triggered += 1;

      await dispatcher(rule.channel, rule.target, {
        ruleId: rule.id,
        ruleName: rule.name,
        projectId,
        eventType,
        count,
        thresholdCount: rule.thresholdCount,
        windowMinutes: rule.windowMinutes,
        triggeredAt: now.toISOString(),
      }).catch((err) => {
        console.error(`Failed to dispatch alert ${rule.id} (${rule.channel}):`, err);
      });
    }
  }

  return triggered;
}
