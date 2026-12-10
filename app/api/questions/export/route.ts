import { connection, NextResponse } from "next/server";
import { listAllQuestions } from "@/lib/questions-repo";

export async function GET() {
  await connection();
  try {
    const questions = await listAllQuestions();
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
