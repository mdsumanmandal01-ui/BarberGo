import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { disconnectPrisma, getPrismaClient } from './database/prisma.js';
import { startRetentionWorker } from './workers/retention-worker.js';

async function main() {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = await buildApp({ env, prisma });

  const stopRetention = startRetentionWorker(prisma, app.log);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down BarberGo API');
    stopRetention();
    await app.close();
    await disconnectPrisma();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: env.API_HOST, port: env.API_PORT });
  app.log.info(`BarberGo API listening on http://${env.API_HOST}:${env.API_PORT}`);
}

main().catch((err) => {
  console.error('Failed to start BarberGo API:', err);
  process.exit(1);
});
