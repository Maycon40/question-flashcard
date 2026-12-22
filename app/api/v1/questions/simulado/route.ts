import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import {
  generateSimuladoQuestions,
  type SimuladoSource,
} from "@/lib/questions";
import { listAllQuestions } from "@/lib/questions-repo";

const VALID_SOURCES: SimuladoSource[] = ["simulado", "review", "both"];

export async function POST(request: Request) {
  const auth = await requireFeature(request, "read:questions");
  if (auth.response) return auth.response;

  try {
    const body: unknown = await request.json().catch(() => ({}));
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Payload inválido para gerar simulado." },
        { status: 400 },
      );
    }

    const obj = body as Record<string, unknown>;
    const rawCount = obj.count ?? 10;
    const count =
      typeof rawCount === "number" && Number.isFinite(rawCount)
        ? Math.floor(rawCount)
        : 0;
    if (count < 1 || count > 200) {
      return NextResponse.json(
        { error: 'O campo "count" deve ser um número entre 1 e 200.' },
        { status: 400 },
      );
    }

    const rawSource = obj.source ?? "both";
    if (
      typeof rawSource !== "string" ||
      !VALID_SOURCES.includes(rawSource as SimuladoSource)
    ) {
      return NextResponse.json(
        { error: 'O campo "source" deve ser "simulado", "review" ou "both".' },
        { status: 400 },
      );
    }
    const source = rawSource as SimuladoSource;

    const subjects = Array.isArray(obj.subjects)
      ? obj.subjects
          .map((s) => (typeof s === "string" ? s.trim() : ""))
          .filter(Boolean)
      : undefined;

    const onlyUnseen = obj.onlyUnseen === true;

    const allQuestions = await listAllQuestions(auth.user?.id);
    const questions = generateSimuladoQuestions(allQuestions, {
      count,
      source,
      subjects,
      onlyUnseen,
    });

    return NextResponse.json({
      questions,
      totalGenerated: questions.length,
    });
  } catch (error) {
    console.error("Erro ao gerar simulado:", error);
    return NextResponse.json(
      { error: "Não foi possível gerar o simulado." },
      { status: 500 },
    );
  }
}
