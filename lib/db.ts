import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
  schemaPromise?: Promise<void>;
};

export function getPool(): Pool {
  if (!globalForPg.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("Variável de ambiente DATABASE_URL não configurada.");
    }
    globalForPg.pgPool = new Pool({ connectionString });
  }
  return globalForPg.pgPool;
}

export async function ensureSchema(): Promise<void> {
  if (!globalForPg.schemaPromise) {
    globalForPg.schemaPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS questions (
          id SERIAL PRIMARY KEY,
          question TEXT NOT NULL,
          options JSONB NOT NULL DEFAULT '[]'::jsonb,
          answer TEXT NOT NULL,
          comment TEXT NOT NULL DEFAULT '',
          topics JSONB NOT NULL DEFAULT '[]'::jsonb,
          times_seen INTEGER NOT NULL DEFAULT 0,
          times_wrong INTEGER NOT NULL DEFAULT 0,
          times_correct INTEGER NOT NULL DEFAULT 0,
          streak INTEGER NOT NULL DEFAULT 0,
          last_result TEXT NULL,
          last_seen_at TIMESTAMPTZ NULL,
          next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_questions_review_priority
        ON questions (next_review_at, last_result, last_seen_at);
      `);
    })();
  }
  return globalForPg.schemaPromise;
}
