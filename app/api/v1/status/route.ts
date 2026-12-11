import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export async function GET() {
  try {
    const pool = getPool();

    const [versionResult, maxConnectionsResult, openedConnectionsResult] =
      await Promise.all([
        pool.query<{ server_version: string }>("SHOW server_version;"),
        pool.query<{ max_connections: string }>("SHOW max_connections;"),
        pool.query<{ opened_connections: number }>(
          "SELECT count(*)::int AS opened_connections FROM pg_stat_activity WHERE datname = current_database();",
        ),
      ]);

    const version = versionResult.rows[0]?.server_version ?? "";
    const maxConnections = Number.parseInt(
      maxConnectionsResult.rows[0]?.max_connections ?? "0",
      10,
    );
    const openedConnections =
      openedConnectionsResult.rows[0]?.opened_connections ?? 0;

    return NextResponse.json({
      status: "ok",
      updated_at: new Date().toISOString(),
      dependencies: {
        database: {
          version,
          max_connections: maxConnections,
          opened_connections: openedConnections,
        },
      },
    });
  } catch (error) {
    console.error("Erro ao consultar status do banco de dados:", error);
    return NextResponse.json(
      { error: "Não foi possível consultar o status do banco de dados." },
      { status: 500 },
    );
  }
}
