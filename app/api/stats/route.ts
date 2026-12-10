import { NextResponse } from "next/server";
import { getStatistics } from "@/lib/stats-repo";

export async function GET() {
  try {
    const stats = await getStatistics();
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Erro ao carregar estatísticas:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar as estatísticas." },
      { status: 500 },
    );
  }
}
