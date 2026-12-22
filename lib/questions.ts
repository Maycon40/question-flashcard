export type QuestionType = "review" | "simulado";

export interface QuestionInput {
  question: string;
  options: string[];
  answer: string;
  comment: string;
  topics: string[];
  subject: string;
  questionType: QuestionType;
}

export interface QuestionRecord extends QuestionInput {
  id: string;
  timesSeen: number;
  timesWrong: number;
  timesCorrect: number;
  streak: number;
  lastResult: "correct" | "wrong" | null;
  lastSeenAt: string | null;
  nextReviewAt: string;
  createdAt: string;
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.length > 0);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
  return [];
}

export function validateQuestionInput(
  raw: unknown,
  index?: number,
): { ok: true; data: QuestionInput } | { ok: false; error: string } {
  const prefix = index !== undefined ? `Questão ${index + 1}: ` : "";
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: `${prefix}formato inválido.` };
  }

  const obj = raw as Record<string, unknown>;
  const question = typeof obj.question === "string" ? obj.question.trim() : "";
  const answer = typeof obj.answer === "string" ? obj.answer.trim() : "";
  const comment = typeof obj.comment === "string" ? obj.comment.trim() : "";
  const options = normalizeStringArray(obj.options);
  const topics = normalizeStringArray(obj.topics);
  const rawSubject = typeof obj.subject === "string" ? obj.subject.trim() : "";
  const subject = rawSubject || "Geral";
  const rawType = obj.questionType ?? obj.question_type;
  let questionType: QuestionType = "review";
  if (rawType !== undefined && rawType !== null && rawType !== "") {
    if (rawType === "review" || rawType === "simulado") {
      questionType = rawType;
    } else {
      return {
        ok: false,
        error: `${prefix}o campo "questionType" deve ser "review" ou "simulado".`,
      };
    }
  }

  if (!question) {
    return { ok: false, error: `${prefix}o campo "question" é obrigatório.` };
  }
  if (!answer) {
    return { ok: false, error: `${prefix}o campo "answer" é obrigatório.` };
  }

  return {
    ok: true,
    data: {
      question,
      options,
      answer,
      comment,
      topics,
      subject,
      questionType,
    },
  };
}

export function parseQuestionsPayload(
  payload: unknown,
): { ok: true; data: QuestionInput[] } | { ok: false; error: string } {
  let items: unknown[];
  if (Array.isArray(payload)) {
    items = payload;
  } else if (
    payload &&
    typeof payload === "object" &&
    Array.isArray((payload as Record<string, unknown>).questions)
  ) {
    items = (payload as Record<string, unknown>).questions as unknown[];
  } else if (payload && typeof payload === "object") {
    items = [payload];
  } else {
    return { ok: false, error: "Formato JSON inválido para questões." };
  }

  if (items.length === 0) {
    return { ok: false, error: "Nenhuma questão encontrada para cadastrar." };
  }

  const validated: QuestionInput[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const res = validateQuestionInput(
      items[i],
      items.length > 1 ? i : undefined,
    );
    if (!res.ok) {
      return res;
    }
    validated.push(res.data);
  }

  return { ok: true, data: validated };
}

export function normalizeQuestionKey(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

export function filterDuplicateQuestions(
  incoming: QuestionInput[],
  existingQuestions: Pick<QuestionInput, "question">[],
): { unique: QuestionInput[]; skippedCount: number } {
  const seen = new Set(
    existingQuestions.map((q) => normalizeQuestionKey(q.question)),
  );
  const unique: QuestionInput[] = [];
  let skippedCount = 0;

  for (const item of incoming) {
    const key = normalizeQuestionKey(item.question);
    if (seen.has(key)) {
      skippedCount += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }

  return { unique, skippedCount };
}

export function evaluateAnswer(
  question: Pick<QuestionInput, "answer" | "comment" | "topics">,
  userAnswer: string,
) {
  const normalizedUser = userAnswer.trim().toLowerCase();
  const normalizedCorrect = question.answer.trim().toLowerCase();
  const isCorrect =
    normalizedUser.length > 0 && normalizedUser === normalizedCorrect;

  return {
    isCorrect,
    correctAnswer: question.answer,
    comment: question.comment,
    topics: question.topics,
  };
}

export function calculateNextReview({
  isCorrect,
  streak,
  now = new Date(),
}: {
  isCorrect: boolean;
  streak: number;
  now?: Date;
}): {
  newStreak: number;
  nextReviewAt: Date;
  lastResult: "correct" | "wrong";
} {
  const DAY_MS = 24 * 60 * 60 * 1000;

  if (!isCorrect) {
    return {
      newStreak: 0,
      nextReviewAt: new Date(now.getTime() + DAY_MS),
      lastResult: "wrong",
    };
  }

  const newStreak = streak + 1;
  const intervalDays = Math.min(30, 3 * 2 ** (newStreak - 1));
  return {
    newStreak,
    nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS),
    lastResult: "correct",
  };
}

function toSaoPauloDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function isQuestionDue(
  question: Pick<QuestionRecord, "lastSeenAt" | "nextReviewAt">,
  now: Date = new Date(),
): boolean {
  if (!question.lastSeenAt) return true;
  return (
    toSaoPauloDateKey(new Date(question.nextReviewAt)) <= toSaoPauloDateKey(now)
  );
}

function shuffleArray<T>(
  items: T[],
  randomFn: () => number = Math.random,
): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function sortDailySimulado(
  questions: QuestionRecord[],
  now: Date = new Date(),
  randomFn: () => number = Math.random,
): QuestionRecord[] {
  const due = questions.filter(
    (q) => q.questionType !== "simulado" && isQuestionDue(q, now),
  );
  const wrongFirst = due.filter(
    (q) => q.lastResult === "wrong" || q.timesWrong > 0,
  );
  const others = due.filter(
    (q) => q.lastResult !== "wrong" && q.timesWrong === 0,
  );

  return [
    ...shuffleArray(wrongFirst, randomFn),
    ...shuffleArray(others, randomFn),
  ];
}

export type SimuladoSource = "simulado" | "review" | "both";

export function generateSimuladoQuestions(
  questions: QuestionRecord[],
  {
    count,
    source = "both",
    subjects,
    onlyUnseen = false,
    randomFn = Math.random,
  }: {
    count: number;
    source?: SimuladoSource;
    subjects?: string[];
    onlyUnseen?: boolean;
    randomFn?: () => number;
  },
): QuestionRecord[] {
  const normalizedSubjects =
    subjects && subjects.length > 0
      ? new Set(subjects.map((s) => s.trim().toLowerCase()).filter(Boolean))
      : null;

  const filtered = questions.filter((q) => {
    if (source === "simulado" && q.questionType !== "simulado") return false;
    if (source === "review" && q.questionType !== "review") return false;
    if (onlyUnseen && q.timesSeen > 0) return false;
    if (
      normalizedSubjects &&
      !normalizedSubjects.has((q.subject || "Geral").trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const safeCount = Math.max(0, Math.floor(count));
  return shuffleArray(filtered, randomFn).slice(0, safeCount);
}
