import 'server-only';
import pg from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as tables from './generated/schema.ts';
import * as relations from './generated/relations.ts';

const schema = { ...tables, ...relations };

export type Database = NodePgDatabase<typeof schema>;
export { tables };
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

const globalForDb = globalThis as unknown as { __tuwPool?: pg.Pool | undefined; __tuwDb?: Database | undefined };

export function connectionString(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.DATABASE_URL ?? env.DATABASE_URL_UNPOOLED;
  if (!url) throw new Error('DATABASE_URL is not set (see .env.example).');
  return url.replace('sslmode=require', 'sslmode=verify-full');
}

export function getPool(): pg.Pool {
  if (!globalForDb.__tuwPool) {
    const pool = new pg.Pool({
      connectionString: connectionString(),
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idleTimeoutMillis: Number(process.env.DATABASE_POOL_IDLE_MS ?? 300_000),
      keepAlive: true,
    });
    pool.on('error', (err) => console.warn('[db] idle client dropped:', err.message));
    globalForDb.__tuwPool = pool;
  }
  return globalForDb.__tuwPool;
}

export function getDb(): Database {
  globalForDb.__tuwDb ??= drizzle(getPool(), { schema });
  return globalForDb.__tuwDb;
}

export function withTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return getDb().transaction(fn);
}

export async function closeDb(): Promise<void> {
  await globalForDb.__tuwPool?.end();
  globalForDb.__tuwPool = undefined;
  globalForDb.__tuwDb = undefined;
}

export { schema };
export { sql } from 'drizzle-orm';

export async function checkDatabase(): Promise<{ ok: boolean; migrations: number; latencyMs: number }> {
  const started = Date.now();
  const pool = getPool();
  const exists = await pool.query<{ t: string | null }>(`SELECT to_regclass('schema_migrations')::text AS t`);
  let migrations = 0;
  if (exists.rows[0]?.t) {
    const { rows } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM schema_migrations`);
    migrations = rows[0]?.n ?? 0;
  }
  return { ok: true, migrations, latencyMs: Date.now() - started };
}
