import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { ensureSchema, getPool } from "@/lib/db";
import {
  type AuthUser,
  type Feature,
  DEFAULT_USER_FEATURES,
  can,
  forbiddenResponse,
  unauthorizedResponse,
} from "@/lib/authorization";

export const SESSION_COOKIE_NAME = "session_id";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias
const SESSION_RENEWAL_THRESHOLD_MS = SESSION_DURATION_MS / 2; // Renova se restar menos de 3,5 dias

const globalForAuth = globalThis as unknown as {
  authSchemaPromise?: Promise<void>;
};

export async function ensureAuthSchema(): Promise<void> {
  if (!globalForAuth.authSchemaPromise) {
    globalForAuth.authSchemaPromise = (async () => {
      await ensureSchema();
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          username VARCHAR(60) NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          features TEXT[] NOT NULL DEFAULT '{}',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          token VARCHAR(96) NOT NULL UNIQUE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        ALTER TABLE questions
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
      `);
    })().catch((err) => {
      globalForAuth.authSchemaPromise = undefined;
      throw err;
    });
  }

  return globalForAuth.authSchemaPromise;
}

export class UsernameAlreadyExistsError extends Error {
  constructor(username: string) {
    super(`O nome de usuário "${username}" já está em uso.`);
    this.name = "UsernameAlreadyExistsError";
  }
}

export class InvalidCurrentPasswordError extends Error {
  constructor() {
    super("A senha atual está incorreta.");
    this.name = "InvalidCurrentPasswordError";
  }
}

export interface PublicUser {
  id: string;
  username: string;
  features: string[];
  createdAt: string;
}

export async function createUser(input: {
  username: string;
  password: string;
  features?: string[];
}): Promise<PublicUser> {
  await ensureAuthSchema();
  const pool = getPool();
  const passwordHash = await bcrypt.hash(input.password, 10);
  const features = input.features ?? [...DEFAULT_USER_FEATURES];

  try {
    const result = await pool.query<{
      id: string;
      username: string;
      features: string[];
      created_at: Date;
    }>(
      `
      INSERT INTO users (username, password_hash, features)
      VALUES ($1, $2, $3)
      RETURNING id, username, features, created_at
      `,
      [input.username, passwordHash, features],
    );

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      features: row.features,
      createdAt: row.created_at.toISOString(),
    };
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      throw new UsernameAlreadyExistsError(input.username);
    }
    throw error;
  }
}

export async function verifyUserCredentials(
  username: string,
  password: string,
): Promise<AuthUser | null> {
  await ensureAuthSchema();
  const pool = getPool();
  const result = await pool.query<{
    id: string;
    username: string;
    password_hash: string;
    features: string[];
  }>(
    `
    SELECT id, username, password_hash, features
    FROM users
    WHERE username = $1
    LIMIT 1
    `,
    [username],
  );

  const row = result.rows[0];
  if (!row) return null;

  const isValid = await bcrypt.compare(password, row.password_hash);
  if (!isValid) return null;

  return {
    id: row.id,
    username: row.username,
    features: row.features,
  };
}

export async function updateUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await ensureAuthSchema();
  const pool = getPool();
  const result = await pool.query<{ password_hash: string }>(
    `SELECT password_hash FROM users WHERE id = $1 LIMIT 1`,
    [userId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new Error("Usuário não encontrado.");
  }

  const isValid = await bcrypt.compare(currentPassword, row.password_hash);
  if (!isValid) {
    throw new InvalidCurrentPasswordError();
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await pool.query(
    `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [newHash, userId],
  );
}

export async function listAllUsers(): Promise<PublicUser[]> {
  await ensureAuthSchema();
  const pool = getPool();
  const result = await pool.query<{
    id: string;
    username: string;
    features: string[];
    created_at: Date;
  }>(
    `
    SELECT id, username, features, created_at
    FROM users
    ORDER BY id ASC
    `,
  );

  return result.rows.map((row) => ({
    id: row.id,
    username: row.username,
    features: row.features,
    createdAt: row.created_at.toISOString(),
  }));
}

export async function createSession(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  await ensureAuthSchema();
  const pool = getPool();
  const token = crypto.randomBytes(48).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await pool.query(
    `
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES ($1, $2, $3)
    `,
    [token, userId, expiresAt],
  );

  return { token, expiresAt };
}

export async function deleteSession(token: string): Promise<void> {
  await ensureAuthSchema();
  const pool = getPool();
  await pool.query(`DELETE FROM sessions WHERE token = $1`, [token]);
}

function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";");
  for (const cookie of cookies) {
    const [rawName, ...rawValueParts] = cookie.trim().split("=");
    if (rawName === SESSION_COOKIE_NAME) {
      const value = rawValueParts.join("=").trim();
      return value ? decodeURIComponent(value) : null;
    }
  }

  return null;
}

export async function getAuthenticatedUser(
  request: Request,
): Promise<AuthUser | null> {
  const token = extractSessionToken(request);
  if (!token) return null;

  await ensureAuthSchema();
  const pool = getPool();
  const result = await pool.query<{
    id: string;
    username: string;
    features: string[];
    expires_at: Date;
  }>(
    `
    SELECT u.id, u.username, u.features, s.expires_at
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token = $1 AND s.expires_at > NOW()
    LIMIT 1
    `,
    [token],
  );

  const row = result.rows[0];
  if (!row) return null;

  if (row.expires_at.getTime() - Date.now() < SESSION_RENEWAL_THRESHOLD_MS) {
    const newExpiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    void pool
      .query(`UPDATE sessions SET expires_at = $2 WHERE token = $1`, [
        token,
        newExpiresAt,
      ])
      .catch((err) => {
        console.error("Erro ao renovar sessão:", err);
      });
  }

  return {
    id: row.id,
    username: row.username,
    features: row.features,
  };
}

export async function requireFeature(
  request: Request,
  feature: Feature,
): Promise<
  | { user: AuthUser | null; response: null }
  | { user: null; response: ReturnType<typeof unauthorizedResponse> }
> {
  const user = await getAuthenticatedUser(request);
  if (!can(user, feature)) {
    return {
      user: null,
      response: user ? forbiddenResponse(feature) : unauthorizedResponse(),
    };
  }
  return { user, response: null };
}
