import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import { validateQuestionInput } from "@/lib/questions";
import { deleteQuestion, updateQuestion } from "@/lib/questions-repo";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireFeature(request, "update:question");
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const parsed = validateQuestionInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const updated = await updateQuestion(numericId, parsed.data, auth.user?.id);
    if (!updated) {
      return NextResponse.json(
        { error: "Questão não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ question: updated });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "JSON inválido na requisição." },
        { status: 400 },
      );
    }
    console.error("Erro ao atualizar questão:", error);
    return NextResponse.json(
      { error: "Não foi possível atualizar a questão." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireFeature(request, "delete:question");
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const deleted = await deleteQuestion(numericId, auth.user?.id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Questão não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao remover questão:", error);
    return NextResponse.json(
      { error: "Não foi possível remover a questão." },
      { status: 500 },
    );
  }
}
