import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import { promoteQuestionToReview } from "@/lib/questions-repo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireFeature(request, "update:question");
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const updated = await promoteQuestionToReview(id, auth.user?.id);
    if (!updated) {
      return NextResponse.json(
        { error: "Questão não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ question: updated });
  } catch (error) {
    console.error("Erro ao mover questão para revisão espaçada:", error);
    return NextResponse.json(
      { error: "Não foi possível mover a questão para revisão espaçada." },
      { status: 500 },
    );
  }
}
