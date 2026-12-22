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
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          question TEXT NOT NULL,
          options JSONB NOT NULL DEFAULT '[]'::jsonb,
          answer TEXT NOT NULL,
          comment TEXT NOT NULL DEFAULT '',
          topics JSONB NOT NULL DEFAULT '[]'::jsonb,
          subject TEXT NOT NULL DEFAULT 'Geral',
          question_type TEXT NOT NULL DEFAULT 'review',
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
        ALTER TABLE questions
        ADD COLUMN IF NOT EXISTS times_seen INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS streak INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS last_result TEXT NULL,
        ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NULL,
        ADD COLUMN IF NOT EXISTS next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT 'Geral',
        ADD COLUMN IF NOT EXISTS question_type TEXT NOT NULL DEFAULT 'review';
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_questions_type_subject
        ON questions (question_type, subject);
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_questions_review_priority
        ON questions (next_review_at, last_result, last_seen_at);
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS question_attempts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          subject TEXT NOT NULL DEFAULT 'Geral',
          user_answer TEXT NOT NULL,
          is_correct BOOLEAN NOT NULL,
          answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        ALTER TABLE question_attempts
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT 'Geral';
      `);
      await pool.query(`
        ALTER TABLE question_attempts
        ALTER COLUMN question_id DROP NOT NULL;
      `);
      await pool.query(`
        DO $$
        DECLARE
          fk_name text;
        BEGIN
          SELECT tc.constraint_name INTO fk_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
          JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
            AND tc.table_schema = rc.constraint_schema
          WHERE tc.table_name = 'question_attempts'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'question_id'
            AND rc.delete_rule <> 'SET NULL';

          IF fk_name IS NOT NULL THEN
            EXECUTE format('ALTER TABLE question_attempts DROP CONSTRAINT %I', fk_name);
            ALTER TABLE question_attempts
              ADD CONSTRAINT question_attempts_question_id_fkey
              FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `);
      await pool.query(`
        UPDATE question_attempts qa
        SET user_id = q.user_id
        FROM questions q
        WHERE qa.question_id = q.id AND qa.user_id IS NULL;
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_question_attempts_user_id
        ON question_attempts (user_id, answered_at DESC);
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_question_attempts_user_subject
        ON question_attempts (user_id, subject);
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_question_attempts_answered_at
        ON question_attempts (answered_at DESC);
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_question_attempts_is_correct
        ON question_attempts (is_correct, answered_at DESC);
      `);
    })();
  }
  return globalForPg.schemaPromise;
}
