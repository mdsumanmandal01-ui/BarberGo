import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

function cuid() {
  return `test_${crypto.randomBytes(8).toString('hex')}`;
}

export function createInMemoryPrisma(): PrismaClient {
  const accounts: any[] = [];
  const users: any[] = [];
  const sessions: any[] = [];
  const projects: any[] = [];
  const memberships: any[] = [];
  const apiKeys: any[] = [];
  const crashes: any[] = [];
  const logs: any[] = [];
  const loginEvents: any[] = [];
  const alertRules: any[] = [];

  function matchesWhere(row: any, where: any): boolean {
    if (!where) return true;
    for (const [key, cond] of Object.entries(where)) {
      if (cond === undefined) continue;
      if (key === 'OR' && Array.isArray(cond)) {
        if (!cond.some((sub) => matchesWhere(row, sub))) return false;
        continue;
      }
      if (key === 'projectId_userId' && typeof cond === 'object' && cond !== null) {
        const c = cond as any;
        if (row.projectId !== c.projectId || row.userId !== c.userId) return false;
        continue;
      }
      const val = row[key];
      if (cond === null) {
        if (val !== null && val !== undefined) return false;
      } else if (typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
        const c = cond as any;
        if ('in' in c && !c.in.includes(val)) return false;
        if ('not' in c && val === c.not) return false;
        if ('gte' in c && !(new Date(val).getTime() >= new Date(c.gte).getTime())) return false;
        if ('lt' in c && !(new Date(val).getTime() < new Date(c.lt).getTime())) return false;
        if ('contains' in c) {
          const hay = String(val ?? '').toLowerCase();
          const needle = String(c.contains).toLowerCase();
          if (!hay.includes(needle)) return false;
        }
      } else if (val !== cond) {
        return false;
      }
    }
    return true;
  }

  function applyUpdate(row: any, data: any) {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && 'increment' in (v as any)) {
        row[k] = (row[k] ?? 0) + (v as any).increment;
      } else if (v !== undefined) {
        row[k] = v;
      }
    }
    row.updatedAt = new Date();
  }

  const client: any = {
    account: {
      create: async ({ data }: any) => {
        const row = { id: data.id ?? cuid(), createdAt: new Date(), updatedAt: new Date(), ...data };
        accounts.push(row);
        return row;
      },
    },
    user: {
      findUnique: async ({ where, include }: any) => {
        const row = users.find((u) => matchesWhere(u, where)) ?? null;
        if (!row) return null;
        if (include?.account) {
          return { ...row, account: accounts.find((a) => a.id === row.accountId) };
        }
        return row;
      },
      create: async ({ data }: any) => {
        const row = { id: data.id ?? cuid(), createdAt: new Date(), updatedAt: new Date(), ...data };
        users.push(row);
        return row;
      },
      update: async ({ where, data, include }: any) => {
        const row = users.find((u) => matchesWhere(u, where));
        if (!row) throw new Error('User not found');
        applyUpdate(row, data);
        if (include?.account) {
          return { ...row, account: accounts.find((a) => a.id === row.accountId) };
        }
        return row;
      },
    },
    session: {
      findUnique: async ({ where, include }: any) => {
        const row = sessions.find((s) => matchesWhere(s, where)) ?? null;
        if (!row) return null;
        if (include?.user) {
          const user = users.find((u) => u.id === row.userId);
          const account = user ? accounts.find((a) => a.id === user.accountId) : null;
          return { ...row, user: { ...user, account } };
        }
        return row;
      },
      create: async ({ data }: any) => {
        const row = { id: cuid(), createdAt: new Date(), ...data };
        sessions.push(row);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = sessions.findIndex((s) => matchesWhere(s, where));
        if (idx >= 0) return sessions.splice(idx, 1)[0];
        return null;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = sessions.length - 1; i >= 0; i--) {
          if (matchesWhere(sessions[i], where)) {
            sessions.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    project: {
      findUnique: async ({ where }: any) => projects.find((p) => matchesWhere(p, where)) ?? null,
      findMany: async () => [...projects],
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          retentionDays: 90,
          environment: 'production',
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        projects.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = projects.find((p) => matchesWhere(p, where));
        if (!row) throw new Error('Project not found');
        applyUpdate(row, data);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = projects.findIndex((p) => matchesWhere(p, where));
        if (idx >= 0) return projects.splice(idx, 1)[0];
        return null;
      },
    },
    projectMembership: {
      findUnique: async ({ where }: any) =>
        memberships.find((m) => matchesWhere(m, where)) ?? null,
      findMany: async ({ where, include }: any) => {
        return memberships
          .filter((m) => matchesWhere(m, where))
          .map((m) => ({
            ...m,
            ...(include?.project
              ? { project: projects.find((p) => p.id === m.projectId) }
              : {}),
            ...(include?.user ? { user: users.find((u) => u.id === m.userId) } : {}),
          }));
      },
      create: async ({ data }: any) => {
        const row = { id: cuid(), createdAt: new Date(), updatedAt: new Date(), ...data };
        memberships.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = memberships.find((m) => matchesWhere(m, where));
        if (!row) throw new Error('Membership not found');
        applyUpdate(row, data);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = memberships.findIndex((m) => matchesWhere(m, where));
        if (idx >= 0) return memberships.splice(idx, 1)[0];
        return null;
      },
    },
    apiKey: {
      findUnique: async ({ where, include }: any) => {
        const row = apiKeys.find((k) => matchesWhere(k, where)) ?? null;
        if (!row) return null;
        if (include?.project) {
          return { ...row, project: projects.find((p) => p.id === row.projectId) };
        }
        return row;
      },
      findFirst: async ({ where }: any) => apiKeys.find((k) => matchesWhere(k, where)) ?? null,
      findMany: async ({ where }: any) => apiKeys.filter((k) => matchesWhere(k, where)),
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          lastUsedAt: null,
          expiresAt: null,
          revokedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        apiKeys.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = apiKeys.find((k) => matchesWhere(k, where));
        if (!row) throw new Error('ApiKey not found');
        applyUpdate(row, data);
        return row;
      },
    },
    crashReport: {
      findFirst: async ({ where }: any) => crashes.find((c) => matchesWhere(c, where)) ?? null,
      findMany: async ({ where, skip = 0, take = 50 }: any) =>
        crashes.filter((c) => matchesWhere(c, where)).slice(skip, skip + take),
      count: async ({ where }: any) => crashes.filter((c) => matchesWhere(c, where)).length,
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          occurrenceCount: 1,
          status: 'open',
          severity: 'error',
          context: {},
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        crashes.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = crashes.find((c) => matchesWhere(c, where));
        if (!row) throw new Error('Crash not found');
        applyUpdate(row, data);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = crashes.findIndex((c) => matchesWhere(c, where));
        if (idx >= 0) return crashes.splice(idx, 1)[0];
        return null;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = crashes.length - 1; i >= 0; i--) {
          if (matchesWhere(crashes[i], where)) {
            crashes.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    applicationLog: {
      findFirst: async ({ where }: any) => logs.find((l) => matchesWhere(l, where)) ?? null,
      findMany: async ({ where, skip = 0, take = 50 }: any) =>
        logs.filter((l) => matchesWhere(l, where)).slice(skip, skip + take),
      count: async ({ where }: any) => logs.filter((l) => matchesWhere(l, where)).length,
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          context: {},
          timestamp: new Date(),
          createdAt: new Date(),
          ...data,
        };
        logs.push(row);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = logs.findIndex((l) => matchesWhere(l, where));
        if (idx >= 0) return logs.splice(idx, 1)[0];
        return null;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = logs.length - 1; i >= 0; i--) {
          if (matchesWhere(logs[i], where)) {
            logs.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    loginAuditEvent: {
      findFirst: async ({ where }: any) =>
        loginEvents.find((e) => matchesWhere(e, where)) ?? null,
      findMany: async ({ where, skip = 0, take = 50 }: any) =>
        loginEvents.filter((e) => matchesWhere(e, where)).slice(skip, skip + take),
      count: async ({ where }: any) => loginEvents.filter((e) => matchesWhere(e, where)).length,
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          metadata: {},
          occurredAt: new Date(),
          createdAt: new Date(),
          ...data,
        };
        loginEvents.push(row);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = loginEvents.findIndex((e) => matchesWhere(e, where));
        if (idx >= 0) return loginEvents.splice(idx, 1)[0];
        return null;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = loginEvents.length - 1; i >= 0; i--) {
          if (matchesWhere(loginEvents[i], where)) {
            loginEvents.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    alertRule: {
      findFirst: async ({ where }: any) =>
        alertRules.find((r) => matchesWhere(r, where)) ?? null,
      findMany: async ({ where }: any) => alertRules.filter((r) => matchesWhere(r, where)),
      create: async ({ data }: any) => {
        const row = {
          id: cuid(),
          enabled: true,
          lastTriggeredAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        alertRules.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = alertRules.find((r) => matchesWhere(r, where));
        if (!row) throw new Error('AlertRule not found');
        applyUpdate(row, data);
        return row;
      },
      delete: async ({ where }: any) => {
        const idx = alertRules.findIndex((r) => matchesWhere(r, where));
        if (idx >= 0) return alertRules.splice(idx, 1)[0];
        return null;
      },
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(client),
    $disconnect: async () => {},
  };

  return client as PrismaClient;
}
