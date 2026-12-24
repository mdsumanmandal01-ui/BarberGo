import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

let sharedPrisma: PrismaClient | null = null;
let sharedPool: Pool | null = null;

export function getPrismaClient(): PrismaClient {
  if (!sharedPrisma) {
    const connectionString =
      process.env.DATABASE_URL ??
      'postgresql://barbergo@127.0.0.1:5432/barbergo?schema=public';
    sharedPool = new Pool({ connectionString });
    const adapter = new PrismaPg(sharedPool);
    sharedPrisma = new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return sharedPrisma;
}

export async function disconnectPrisma(): Promise<void> {
  if (sharedPrisma) {
    await sharedPrisma.$disconnect();
    sharedPrisma = null;
  }
  if (sharedPool) {
    await sharedPool.end();
    sharedPool = null;
  }
}
