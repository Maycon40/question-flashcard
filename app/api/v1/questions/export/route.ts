import { connection, NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";
import { listAllQuestions } from "@/lib/questions-repo";

export async function GET(request: Request) {
  await connection();
  const auth = await requireFeature(request, "export:questions");
  if (auth.response) return auth.response;
  try {
    const questions = await listAllQuestions(auth.user?.id);
    const exportPayload = questions.map((q) => ({
      question: q.question,
      options: q.options,
      answer: q.answer,
      comment: q.comment,
      topics: q.topics,
    }));

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="questoes.json"',
      },
    });
  } catch (error) {
    console.error("Erro ao exportar questões:", error);
    return NextResponse.json(
      { error: "Não foi possível exportar as questões." },
      { status: 500 },
    );
  }
}
