import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import { answerQuestion } from "@/lib/questions-repo";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireFeature(request, "create:answer");
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const userAnswer =
      body &&
      typeof body === "object" &&
      typeof (body as { userAnswer?: unknown }).userAnswer === "string"
        ? (body as { userAnswer: string }).userAnswer
        : "";

    if (!userAnswer.trim()) {
      return NextResponse.json(
        { error: "Informe uma resposta antes de enviar." },
        { status: 400 },
      );
    }

    const result = await answerQuestion(
      numericId,
      userAnswer,
      new Date(),
      auth.user?.id,
    );
    if (!result) {
      return NextResponse.json(
        { error: "Questão não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Erro ao registrar resposta:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar a resposta." },
      { status: 500 },
    );
  }
}
