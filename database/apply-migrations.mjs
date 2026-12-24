import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

const migrationsDir = path.resolve('database/prisma/migrations');
const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://barbergo@127.0.0.1:5432/barbergo?schema=public';

async function main() {
  const pool = new Pool({ connectionString });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "_barbergo_migrations" (
        "name" TEXT PRIMARY KEY,
        "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const appliedRes = await pool.query('SELECT "name" FROM "_barbergo_migrations"');
    const applied = new Set(appliedRes.rows.map((r) => r.name));

    const entries = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const dirName of entries) {
      if (applied.has(dirName)) {
        console.log(`Skipping already applied migration: ${dirName}`);
        continue;
      }

      const sqlPath = path.join(migrationsDir, dirName, 'migration.sql');
      if (!fs.existsSync(sqlPath)) continue;

      const sql = fs.readFileSync(sqlPath, 'utf8');
      console.log(`Applying migration: ${dirName}`);
      await pool.query('BEGIN');
      try {
        await pool.query(sql);
        await pool.query('INSERT INTO "_barbergo_migrations" ("name") VALUES ($1)', [dirName]);
        await pool.query('COMMIT');
      } catch (err) {
        await pool.query('ROLLBACK');
        throw err;
      }
    }

    console.log('All SQL migrations are up to date.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
