import { NextResponse } from "next/server";
import { parseQuestionsPayload, sortDailySimulado } from "@/lib/questions";
import {
  createQuestions,
  deleteAllQuestions,
  listAllQuestions,
} from "@/lib/questions-repo";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");
    const allQuestions = await listAllQuestions();
    const pendingQuestions = sortDailySimulado(allQuestions);

    return NextResponse.json({
      questions: mode === "simulado" ? pendingQuestions : allQuestions,
      stats: {
        total: allQuestions.length,
        pending: pendingQuestions.length,
      },
    });
  } catch (error) {
    console.error("Erro ao listar questões:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar as questões do banco de dados." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = parseQuestionsPayload(body);

    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { inserted, skippedCount } = await createQuestions(parsed.data);
    return NextResponse.json(
      {
        insertedCount: inserted.length,
        skippedCount,
        questions: inserted,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "JSON inválido na requisição." },
        { status: 400 },
      );
    }
    console.error("Erro ao cadastrar questões:", error);
    return NextResponse.json(
      { error: "Não foi possível salvar as questões no banco de dados." },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    const deletedCount = await deleteAllQuestions();
    return NextResponse.json({ deletedCount });
  } catch (error) {
    console.error("Erro ao remover todas as questões:", error);
    return NextResponse.json(
      { error: "Não foi possível remover as questões." },
      { status: 500 },
    );
  }
}
