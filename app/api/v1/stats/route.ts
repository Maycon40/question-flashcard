import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import { getStatistics } from "@/lib/stats-repo";

export async function GET(request: Request) {
  const auth = await requireFeature(request, "read:stats");
  if (auth.response) return auth.response;
  if (!auth.user) {
    return NextResponse.json(
      { error: "Autenticação necessária." },
      { status: 401 },
    );
  }
  try {
    const stats = await getStatistics(auth.user.id);
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Erro ao carregar estatísticas:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar as estatísticas." },
      { status: 500 },
    );
  }
}
