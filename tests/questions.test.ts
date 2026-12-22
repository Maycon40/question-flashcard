import { describe, expect, it } from "vitest";
import {
  calculateNextReview,
  evaluateAnswer,
  filterDuplicateQuestions,
  generateSimuladoQuestions,
  isQuestionDue,
  parseQuestionsPayload,
  sortDailySimulado,
  validateQuestionInput,
  type QuestionRecord,
} from "../lib/questions";

describe("Validação e importação de questões", () => {
  it("valida uma questão única corretamente", () => {
    const res = validateQuestionInput({
      question: "  Qual a capital do Brasil?  ",
      options: ["São Paulo", "Brasília", "Rio de Janeiro"],
      answer: " Brasília ",
      comment: "Brasília foi inaugurada em 1960.",
      topics: ["Geografia", "Brasil"],
    });

    expect(res).toEqual({
      ok: true,
      data: {
        question: "Qual a capital do Brasil?",
        options: ["São Paulo", "Brasília", "Rio de Janeiro"],
        answer: "Brasília",
        comment: "Brasília foi inaugurada em 1960.",
        topics: ["Geografia", "Brasil"],
        subject: "Geral",
        questionType: "review",
      },
    });
  });

  it("rejeita questão sem pergunta ou sem resposta", () => {
    expect(validateQuestionInput({ answer: "A" }).ok).toBe(false);
    expect(validateQuestionInput({ question: "Pergunta?" }).ok).toBe(false);
  });

  it("aceita array JSON e wrapper { questions: [...] }", () => {
    const fromArray = parseQuestionsPayload([
      { question: "Q1?", answer: "R1" },
      { question: "Q2?", answer: "R2", topics: "T1, T2" },
    ]);
    expect(fromArray.ok).toBe(true);
    if (!fromArray.ok) throw new Error("Esperado sucesso na validação");
    expect(fromArray.data).toHaveLength(2);
    expect(fromArray.data[1].topics).toEqual(["T1", "T2"]);

    const fromWrapper = parseQuestionsPayload({
      questions: [{ question: "Q3?", answer: "R3" }],
    });
    expect(fromWrapper.ok).toBe(true);
  });

  it("ignora questões duplicadas já existentes ou repetidas no mesmo lote", () => {
    const existing = [{ question: "Qual a capital do Brasil?" }];
    const incoming = [
      {
        question: "  qual a capital   do brasil? ",
        options: [],
        answer: "Brasília",
        comment: "",
        topics: [],
        subject: "Geral",
        questionType: "review" as const,
      },
      {
        question: "Nova pergunta?",
        options: [],
        answer: "Sim",
        comment: "",
        topics: [],
        subject: "Geral",
        questionType: "review" as const,
      },
      {
        question: "nova pergunta?",
        options: [],
        answer: "Sim",
        comment: "",
        topics: [],
        subject: "Geral",
        questionType: "review" as const,
      },
    ];

    const res = filterDuplicateQuestions(incoming, existing);
    expect(res.skippedCount).toBe(2);
    expect(res.unique).toHaveLength(1);
    expect(res.unique[0].question).toBe("Nova pergunta?");
  });
});

describe("Avaliação de resposta e agendamento diário", () => {
  it("avalia acerto e erro ignorando maiúsculas e espaços", () => {
    const q = {
      answer: "PUT",
      comment: "Método idempotente.",
      topics: ["HTTP", "REST"],
    };

    const ok = evaluateAnswer(q, "  put ");
    expect(ok.isCorrect).toBe(true);
    expect(ok.correctAnswer).toBe("PUT");
    expect(ok.comment).toBe("Método idempotente.");
    expect(ok.topics).toEqual(["HTTP", "REST"]);

    const wrong = evaluateAnswer(q, "POST");
    expect(wrong.isCorrect).toBe(false);
  });

  it("calcula próxima revisão com backoff exponencial ao acertar e 1 dia ao errar", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");

    const wrong = calculateNextReview({ isCorrect: false, streak: 3, now });
    expect(wrong.newStreak).toBe(0);
    expect(wrong.lastResult).toBe("wrong");
    expect(wrong.nextReviewAt.toISOString()).toBe("2026-12-11T12:00:00.000Z");

    const correct = calculateNextReview({ isCorrect: true, streak: 2, now });
    expect(correct.newStreak).toBe(3);
    expect(correct.lastResult).toBe("correct");
    expect(correct.nextReviewAt.toISOString()).toBe("2026-12-22T12:00:00.000Z");
  });

  it("prioriza questões erradas, depois nunca vistas e depois mais antigas no simulado diário", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const base: Omit<
      QuestionRecord,
      "id" | "lastResult" | "lastSeenAt" | "nextReviewAt" | "timesWrong"
    > = {
      question: "Q",
      options: [],
      answer: "A",
      comment: "",
      topics: [],
      subject: "Geral",
      questionType: "review",
      timesSeen: 1,
      timesCorrect: 0,
      streak: 0,
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    const questions: QuestionRecord[] = [
      {
        ...base,
        id: "1",
        lastResult: "correct",
        lastSeenAt: "2026-12-08T12:00:00.000Z",
        nextReviewAt: "2026-12-10T10:00:00.000Z",
        timesWrong: 0,
      },
      {
        ...base,
        id: "2",
        lastResult: null,
        lastSeenAt: null,
        nextReviewAt: "2026-12-10T12:00:00.000Z",
        timesWrong: 0,
      },
      {
        ...base,
        id: "3",
        lastResult: "wrong",
        lastSeenAt: "2026-12-09T12:00:00.000Z",
        nextReviewAt: "2026-12-10T11:00:00.000Z",
        timesWrong: 1,
      },
      {
        ...base,
        id: "4",
        lastResult: "correct",
        lastSeenAt: "2026-12-10T11:00:00.000Z",
        nextReviewAt: "2026-12-12T12:00:00.000Z",
        timesWrong: 0,
      },
    ];

    expect(isQuestionDue(questions[3], now)).toBe(false);

    const ordered = sortDailySimulado(questions, now, () => 0);
    expect(ordered[0]?.id).toBe("3");
    expect(
      ordered
        .slice(1)
        .map((q) => q.id)
        .sort(),
    ).toEqual(["1", "2"]);
  });

  it("exclui questões de simulado da fila diária de revisão espaçada", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const base: QuestionRecord = {
      id: "rev-1",
      question: "Revisão",
      options: [],
      answer: "A",
      comment: "",
      topics: [],
      subject: "Redes",
      questionType: "review",
      timesSeen: 0,
      timesWrong: 0,
      timesCorrect: 0,
      streak: 0,
      lastResult: null,
      lastSeenAt: null,
      nextReviewAt: "2026-12-10T12:00:00.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    const simuladoQuestion: QuestionRecord = {
      ...base,
      id: "sim-1",
      question: "Simulado",
      questionType: "simulado",
    };

    const ordered = sortDailySimulado([base, simuladoQuestion], now, () => 0);
    expect(ordered.map((q) => q.id)).toEqual(["rev-1"]);
  });

  it("valida subject e questionType e gera simulado automático com filtros", () => {
    const validSimulado = validateQuestionInput({
      question: "Pergunta?",
      answer: "Resposta",
      subject: " Direito Constitucional ",
      questionType: "simulado",
    });
    expect(validSimulado.ok).toBe(true);
    if (validSimulado.ok) {
      expect(validSimulado.data.subject).toBe("Direito Constitucional");
      expect(validSimulado.data.questionType).toBe("simulado");
    }

    const invalidType = validateQuestionInput({
      question: "Pergunta?",
      answer: "Resposta",
      questionType: "outro",
    });
    expect(invalidType.ok).toBe(false);

    const pool: QuestionRecord[] = [
      {
        id: "1",
        question: "Q1",
        options: [],
        answer: "A",
        comment: "",
        topics: [],
        subject: "Matemática",
        questionType: "simulado",
        timesSeen: 0,
        timesWrong: 0,
        timesCorrect: 0,
        streak: 0,
        lastResult: null,
        lastSeenAt: null,
        nextReviewAt: "2026-12-10T12:00:00.000Z",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "2",
        question: "Q2",
        options: [],
        answer: "A",
        comment: "",
        topics: [],
        subject: "Português",
        questionType: "review",
        timesSeen: 1,
        timesWrong: 0,
        timesCorrect: 1,
        streak: 1,
        lastResult: "correct",
        lastSeenAt: "2026-12-09T12:00:00.000Z",
        nextReviewAt: "2026-12-12T12:00:00.000Z",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "3",
        question: "Q3",
        options: [],
        answer: "A",
        comment: "",
        topics: [],
        subject: "Matemática",
        questionType: "review",
        timesSeen: 0,
        timesWrong: 0,
        timesCorrect: 0,
        streak: 0,
        lastResult: null,
        lastSeenAt: null,
        nextReviewAt: "2026-12-10T12:00:00.000Z",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ];

    const onlySimulado = generateSimuladoQuestions(pool, {
      count: 10,
      source: "simulado",
      randomFn: () => 0,
    });
    expect(onlySimulado.map((q) => q.id)).toEqual(["1"]);

    const bySubjectAndUnseen = generateSimuladoQuestions(pool, {
      count: 10,
      source: "both",
      subjects: ["Matemática"],
      onlyUnseen: true,
      randomFn: () => 0,
    });
    expect(bySubjectAndUnseen.map((q) => q.id).sort()).toEqual(["1", "3"]);
  });
});
