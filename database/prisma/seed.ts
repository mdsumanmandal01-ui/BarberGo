import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://barbergo@127.0.0.1:5432/barbergo?schema=public',
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

async function main() {
  console.log('Seeding local development data for BarberGo...');

  const account = await prisma.account.upsert({
    where: { id: 'seed_account_dev' },
    update: {},
    create: {
      id: 'seed_account_dev',
      name: 'Acme Engineering (Local Seed)',
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'owner@barbergo.local' },
    update: {},
    create: {
      id: 'seed_user_owner',
      accountId: account.id,
      email: 'owner@barbergo.local',
      name: 'Local Seed Owner',
      passwordHash: hashPassword('BarberGoDev!2026'),
    },
  });

  const project = await prisma.project.upsert({
    where: { slug: 'checkout-service-dev' },
    update: {},
    create: {
      id: 'seed_project_checkout',
      accountId: account.id,
      name: 'Checkout Service (Sample)',
      slug: 'checkout-service-dev',
      environment: 'staging',
      retentionDays: 90,
    },
  });

  await prisma.projectMembership.upsert({
    where: {
      projectId_userId: {
        projectId: project.id,
        userId: demoUser.id,
      },
    },
    update: {},
    create: {
      projectId: project.id,
      userId: demoUser.id,
      role: 'owner',
    },
  });

  const sampleRawKey = 'bg_live_seed_dev_key_do_not_use_in_production_123456';
  await prisma.apiKey.upsert({
    where: { keyHash: hashApiKey(sampleRawKey) },
    update: {},
    create: {
      id: 'seed_api_key_1',
      projectId: project.id,
      createdByUserId: demoUser.id,
      name: 'Local Seed SDK Key',
      keyPrefix: sampleRawKey.slice(0, 16),
      keyHash: hashApiKey(sampleRawKey),
    },
  });

  const existingCrashCount = await prisma.crashReport.count({
    where: { projectId: project.id },
  });

  if (existingCrashCount === 0) {
    await prisma.crashReport.createMany({
      data: [
        {
          projectId: project.id,
          errorType: 'TypeError',
          message: "Cannot read properties of undefined (reading 'paymentIntentId')",
          stackTrace:
            "TypeError: Cannot read properties of undefined (reading 'paymentIntentId')\n    at processCheckout (src/checkout.ts:84:21)\n    at async handleOrder (src/routes/orders.ts:42:12)",
          severity: 'fatal',
          status: 'open',
          release: '2.4.1',
          environment: 'staging',
          platform: 'node',
          runtime: 'node-22',
          fingerprint: 'seed-fp-payment-intent',
          occurrenceCount: 14,
          context: { route: '/api/orders', region: 'us-east-1', seeded: true },
        },
        {
          projectId: project.id,
          errorType: 'TimeoutError',
          message: 'Upstream inventory service exceeded 3000ms deadline',
          stackTrace:
            'TimeoutError: Upstream inventory service exceeded 3000ms deadline\n    at fetchInventory (src/inventory.ts:31:11)',
          severity: 'error',
          status: 'investigating',
          release: '2.4.1',
          environment: 'staging',
          platform: 'node',
          runtime: 'node-22',
          fingerprint: 'seed-fp-inventory-timeout',
          occurrenceCount: 5,
          context: { dependency: 'inventory-grpc', seeded: true },
        },
      ],
    });
  }

  const existingLogCount = await prisma.applicationLog.count({
    where: { projectId: project.id },
  });

  if (existingLogCount === 0) {
    await prisma.applicationLog.createMany({
      data: [
        {
          projectId: project.id,
          level: 'info',
          message: 'Checkout worker pool initialized with 4 workers',
          service: 'checkout-api',
          environment: 'staging',
          traceId: 'trace-seed-001',
          context: { workers: 4, seeded: true },
        },
        {
          projectId: project.id,
          level: 'warn',
          message: 'Redis cache miss rate elevated above 25%',
          service: 'checkout-api',
          environment: 'staging',
          traceId: 'trace-seed-002',
          context: { missRate: 0.28, seeded: true },
        },
        {
          projectId: project.id,
          level: 'error',
          message: 'Failed to publish order confirmation event',
          service: 'event-dispatcher',
          environment: 'staging',
          traceId: 'trace-seed-003',
          context: { topic: 'orders.confirmed', seeded: true },
        },
      ],
    });
  }

  const existingLoginCount = await prisma.loginAuditEvent.count({
    where: { projectId: project.id },
  });

  if (existingLoginCount === 0) {
    await prisma.loginAuditEvent.createMany({
      data: [
        {
          projectId: project.id,
          outcome: 'success',
          actorIdentifier: 'alice@example.com',
          authMethod: 'password+totp',
          ipAddress: '192.0.2.10',
          userAgent: 'Mozilla/5.0',
          country: 'US',
          environment: 'staging',
          metadata: { seeded: true },
        },
        {
          projectId: project.id,
          outcome: 'failure',
          actorIdentifier: 'bob@example.com',
          authMethod: 'password',
          ipAddress: '198.51.100.42',
          userAgent: 'curl/8.5.0',
          failureReason: 'invalid_credentials',
          environment: 'staging',
          metadata: { seeded: true },
        },
        {
          projectId: project.id,
          outcome: 'locked_out',
          actorIdentifier: 'bob@example.com',
          authMethod: 'password',
          ipAddress: '198.51.100.42',
          failureReason: 'max_attempts_exceeded',
          environment: 'staging',
          metadata: { seeded: true },
        },
      ],
    });
  }

  const existingAlertCount = await prisma.alertRule.count({
    where: { projectId: project.id },
  });

  if (existingAlertCount === 0) {
    await prisma.alertRule.create({
      data: {
        projectId: project.id,
        name: 'Fatal Crash Spike Alert (Sample)',
        eventType: 'crash_spike',
        thresholdCount: 10,
        windowMinutes: 15,
        channel: 'webhook',
        target: 'https://hooks.example.com/services/sample-only',
        enabled: true,
      },
    });
  }

  console.log('Seed complete. Demo login: owner@barbergo.local / BarberGoDev!2026');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
