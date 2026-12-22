import { ensureSchema, getPool } from "@/lib/db";
import {
  calculateNextReview,
  evaluateAnswer,
  filterDuplicateQuestions,
  sortDailySimulado,
  type QuestionInput,
  type QuestionRecord,
  type QuestionType,
} from "@/lib/questions";

interface QuestionRow {
  id: string;
  user_id: string | null;
  question: string;
  options: string[];
  answer: string;
  comment: string;
  topics: string[];
  subject: string;
  question_type: QuestionType;
  times_seen: number;
  times_wrong: number;
  times_correct: number;
  streak: number;
  last_result: "correct" | "wrong" | null;
  last_seen_at: Date | null;
  next_review_at: Date;
  created_at: Date;
}

function mapRow(row: QuestionRow): QuestionRecord {
  return {
    id: row.id,
    question: row.question,
    options: Array.isArray(row.options) ? row.options : [],
    answer: row.answer,
    comment: row.comment ?? "",
    topics: Array.isArray(row.topics) ? row.topics : [],
    subject: row.subject || "Geral",
    questionType: row.question_type === "simulado" ? "simulado" : "review",
    timesSeen: row.times_seen,
    timesWrong: row.times_wrong,
    timesCorrect: row.times_correct,
    streak: row.streak,
    lastResult: row.last_result,
    lastSeenAt: row.last_seen_at ? row.last_seen_at.toISOString() : null,
    nextReviewAt: row.next_review_at.toISOString(),
    createdAt: row.created_at.toISOString(),
  };
}

export async function listAllQuestions(
  userId?: string,
): Promise<QuestionRecord[]> {
  await ensureSchema();
  const pool = getPool();
  const result =
    userId !== undefined
      ? await pool.query<QuestionRow>(
          `SELECT * FROM questions WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
          [userId],
        )
      : await pool.query<QuestionRow>(
          `SELECT * FROM questions ORDER BY created_at DESC, id DESC`,
        );
  return result.rows.map(mapRow);
}

export async function listSimuladoQuestions(
  now: Date = new Date(),
  userId?: string,
): Promise<QuestionRecord[]> {
  const all = await listAllQuestions(userId);
  return sortDailySimulado(all, now);
}

export async function createQuestions(
  inputs: QuestionInput[],
  userId?: string,
): Promise<{ inserted: QuestionRecord[]; skippedCount: number }> {
  await ensureSchema();
  const pool = getPool();
  const existingResult =
    userId !== undefined
      ? await pool.query<{ question: string }>(
          `SELECT question FROM questions WHERE user_id = $1`,
          [userId],
        )
      : await pool.query<{ question: string }>(
          `SELECT question FROM questions`,
        );
  const { unique, skippedCount } = filterDuplicateQuestions(
    inputs,
    existingResult.rows,
  );

  if (unique.length === 0) {
    return { inserted: [], skippedCount };
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const inserted: QuestionRecord[] = [];

    for (const item of unique) {
      const result = await client.query<QuestionRow>(
        `
        INSERT INTO questions (question, options, answer, comment, topics, subject, question_type, user_id)
        VALUES ($1, $2::jsonb, $3, $4, $5::jsonb, $6, $7, $8)
        RETURNING *
        `,
        [
          item.question,
          JSON.stringify(item.options),
          item.answer,
          item.comment,
          JSON.stringify(item.topics),
          item.subject,
          item.questionType,
          userId ?? null,
        ],
      );
      inserted.push(mapRow(result.rows[0]));
    }

    await client.query("COMMIT");
    return { inserted, skippedCount };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function updateQuestion(
  id: string,
  input: QuestionInput,
  userId?: string,
): Promise<QuestionRecord | null> {
  await ensureSchema();
  const pool = getPool();
  const params = [
    id,
    input.question,
    JSON.stringify(input.options),
    input.answer,
    input.comment,
    JSON.stringify(input.topics),
    input.subject,
    input.questionType,
  ];
  const result =
    userId !== undefined
      ? await pool.query<QuestionRow>(
          `
          UPDATE questions
          SET
            question = $2,
            options = $3::jsonb,
            answer = $4,
            comment = $5,
            topics = $6::jsonb,
            subject = $7,
            question_type = $8
          WHERE id = $1 AND user_id = $9
          RETURNING *
          `,
          [...params, userId],
        )
      : await pool.query<QuestionRow>(
          `
          UPDATE questions
          SET
            question = $2,
            options = $3::jsonb,
            answer = $4,
            comment = $5,
            topics = $6::jsonb,
            subject = $7,
            question_type = $8
          WHERE id = $1
          RETURNING *
          `,
          params,
        );

  if (result.rows.length === 0) {
    return null;
  }
  return mapRow(result.rows[0]);
}

export async function answerQuestion(
  id: string,
  userAnswer: string,
  now: Date = new Date(),
  userId?: string,
) {
  await ensureSchema();
  const pool = getPool();

  const existingResult =
    userId !== undefined
      ? await pool.query<QuestionRow>(
          `SELECT * FROM questions WHERE id = $1 AND user_id = $2`,
          [id, userId],
        )
      : await pool.query<QuestionRow>(`SELECT * FROM questions WHERE id = $1`, [
          id,
        ]);

  if (existingResult.rows.length === 0) {
    return null;
  }

  const current = mapRow(existingResult.rows[0]);
  const feedback = evaluateAnswer(current, userAnswer);
  const review = calculateNextReview({
    isCorrect: feedback.isCorrect,
    streak: current.streak,
    now,
  });

  const updatedResult = await pool.query<QuestionRow>(
    `
    UPDATE questions
    SET
      times_seen = times_seen + 1,
      times_correct = times_correct + $2,
      times_wrong = times_wrong + $3,
      streak = $4,
      last_result = $5,
      last_seen_at = $6,
      next_review_at = $7
    WHERE id = $1
    RETURNING *
    `,
    [
      id,
      feedback.isCorrect ? 1 : 0,
      feedback.isCorrect ? 0 : 1,
      review.newStreak,
      review.lastResult,
      now.toISOString(),
      review.nextReviewAt.toISOString(),
    ],
  );

  await pool.query(
    `
    INSERT INTO question_attempts (question_id, user_id, subject, user_answer, is_correct, answered_at)
    VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      id,
      updatedResult.rows[0].user_id,
      updatedResult.rows[0].subject || "Geral",
      userAnswer.trim(),
      feedback.isCorrect,
      now.toISOString(),
    ],
  );

  return {
    ...feedback,
    question: mapRow(updatedResult.rows[0]),
  };
}

export async function promoteQuestionToReview(
  id: string,
  userId?: string,
): Promise<QuestionRecord | null> {
  await ensureSchema();
  const pool = getPool();
  const result =
    userId !== undefined
      ? await pool.query<QuestionRow>(
          `
          UPDATE questions
          SET
            question_type = 'review',
            next_review_at = NOW()
          WHERE id = $1 AND user_id = $2
          RETURNING *
          `,
          [id, userId],
        )
      : await pool.query<QuestionRow>(
          `
          UPDATE questions
          SET
            question_type = 'review',
            next_review_at = NOW()
          WHERE id = $1
          RETURNING *
          `,
          [id],
        );

  if (result.rows.length === 0) {
    return null;
  }
  return mapRow(result.rows[0]);
}

export async function deleteQuestion(
  id: string,
  userId?: string,
): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const result =
    userId !== undefined
      ? await pool.query(
          `DELETE FROM questions WHERE id = $1 AND user_id = $2`,
          [id, userId],
        )
      : await pool.query(`DELETE FROM questions WHERE id = $1`, [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function deleteAllQuestions(userId?: string): Promise<number> {
  await ensureSchema();
  const pool = getPool();
  const result =
    userId !== undefined
      ? await pool.query(`DELETE FROM questions WHERE user_id = $1`, [userId])
      : await pool.query(`DELETE FROM questions`);
  return result.rowCount ?? 0;
}
