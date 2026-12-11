import { join } from "node:path";
import { NextResponse } from "next/server";
import { runner as migrationRunner } from "node-pg-migrate";
import { requireFeature } from "@/lib/auth-repo";
import { getPool } from "@/lib/db";

async function runMigrations(dryRun: boolean) {
  const pool = getPool();
  const client = await pool.connect();

  try {
    return await migrationRunner({
      dbClient: client,
      dir: join(process.cwd(), "migrations"),
      direction: "up",
      migrationsTable: "pgmigrations",
      dryRun,
      verbose: false,
    });
  } finally {
    client.release();
  }
}

export async function GET(request: Request) {
  const auth = await requireFeature(request, "read:migration");
  if (auth.response) return auth.response;

  try {
    const pendingMigrations = await runMigrations(true);
    return NextResponse.json({ migrations: pendingMigrations });
  } catch (error) {
    console.error("Erro ao consultar migrations:", error);
    return NextResponse.json(
      { error: "Não foi possível consultar as migrations." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireFeature(request, "create:migration");
  if (auth.response) return auth.response;

  try {
    const migrated = await runMigrations(false);
    const status = migrated.length > 0 ? 201 : 200;
    return NextResponse.json({ migrations: migrated }, { status });
  } catch (error) {
    console.error("Erro ao executar migrations:", error);
    return NextResponse.json(
      { error: "Não foi possível executar as migrations." },
      { status: 500 },
    );
  }
}
