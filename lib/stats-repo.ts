import { ensureSchema, getPool } from "@/lib/db";
import {
  calculateAccuracyRate,
  type DailyPerformance,
  type ErrorAttemptDetail,
  type StatisticsData,
  type SubjectPerformance,
} from "@/lib/stats";

interface SummaryRow {
  total_attempts: string;
  total_correct: string;
  total_wrong: string;
}

interface QuestionsCountRow {
  total_questions: string;
  questions_with_errors: string;
}

interface DailyRow {
  day: string;
  total: string;
  correct: string;
  wrong: string;
}

interface SubjectRow {
  subject: string;
  total: string;
  correct: string;
  wrong: string;
}

interface ErrorAttemptRow {
  attempt_id: number;
  question_id: number;
  question: string;
  user_answer: string;
  correct_answer: string;
  comment: string;
  topics: string[];
  subject: string;
  answered_at: Date;
  times_wrong: number;
}

function toSaoPauloDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export async function getStatistics(userId: string): Promise<StatisticsData> {
  await ensureSchema();
  const pool = getPool();

  const [
    summaryRes,
    questionsCountRes,
    dailyRes,
    subjectRes,
    errorsRes,
    scheduleRes,
  ] = await Promise.all([
    pool.query<SummaryRow>(
      `
        SELECT
          COUNT(*)::text AS total_attempts,
          COUNT(*) FILTER (WHERE qa.is_correct)::text AS total_correct,
          COUNT(*) FILTER (WHERE NOT qa.is_correct)::text AS total_wrong
        FROM question_attempts qa
        WHERE qa.user_id = $1
      `,
      [userId],
    ),
    pool.query<QuestionsCountRow>(
      `
        SELECT
          COUNT(*)::text AS total_questions,
          COUNT(*) FILTER (WHERE times_wrong > 0)::text AS questions_with_errors
        FROM questions
        WHERE user_id = $1
      `,
      [userId],
    ),
    pool.query<DailyRow>(
      `
        SELECT
          TO_CHAR(qa.answered_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS day,
          COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE qa.is_correct)::text AS correct,
          COUNT(*) FILTER (WHERE NOT qa.is_correct)::text AS wrong
        FROM question_attempts qa
        WHERE qa.user_id = $1
        GROUP BY day
        ORDER BY day DESC
        LIMIT 30
      `,
      [userId],
    ),
    pool.query<SubjectRow>(
      `
        SELECT
          COALESCE(NULLIF(TRIM(qa.subject), ''), 'Geral') AS subject,
          COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE qa.is_correct)::text AS correct,
          COUNT(*) FILTER (WHERE NOT qa.is_correct)::text AS wrong
        FROM question_attempts qa
        WHERE qa.user_id = $1
        GROUP BY COALESCE(NULLIF(TRIM(qa.subject), ''), 'Geral')
        ORDER BY COUNT(*) DESC, subject ASC
      `,
      [userId],
    ),
    pool.query<ErrorAttemptRow>(
      `
        SELECT *
        FROM (
          SELECT DISTINCT ON (qa.question_id)
            qa.id AS attempt_id,
            qa.question_id,
            q.question,
            qa.user_answer,
            q.answer AS correct_answer,
            q.comment,
            q.topics,
            q.subject,
            qa.answered_at,
            q.times_wrong
          FROM question_attempts qa
          INNER JOIN questions q ON q.id = qa.question_id
          WHERE qa.is_correct = false AND q.user_id = $1
          ORDER BY qa.question_id, qa.answered_at DESC, qa.id DESC
        ) latest_errors
        ORDER BY answered_at DESC, attempt_id DESC
        LIMIT 50
      `,
      [userId],
    ),
    pool.query<{ last_seen_at: Date | null; next_review_at: Date }>(
      `
        SELECT last_seen_at, next_review_at
        FROM questions
        WHERE user_id = $1 AND question_type = 'review'
      `,
      [userId],
    ),
  ]);

  const sRow = summaryRes.rows[0];
  const totalAttempts = Number(sRow?.total_attempts ?? 0);
  const totalCorrect = Number(sRow?.total_correct ?? 0);
  const totalWrong = Number(sRow?.total_wrong ?? 0);

  const qRow = questionsCountRes.rows[0];
  const totalQuestions = Number(qRow?.total_questions ?? 0);
  const questionsWithErrors = Number(qRow?.questions_with_errors ?? 0);

  const dailyPerformance: DailyPerformance[] = dailyRes.rows.map((row) => {
    const total = Number(row.total);
    const correct = Number(row.correct);
    const wrong = Number(row.wrong);
    return {
      date: row.day,
      total,
      correct,
      wrong,
      accuracyRate: calculateAccuracyRate(correct, total),
    };
  });

  const subjectPerformance: SubjectPerformance[] = subjectRes.rows.map(
    (row) => {
      const total = Number(row.total);
      const correct = Number(row.correct);
      const wrong = Number(row.wrong);
      return {
        subject: row.subject || "Geral",
        total,
        correct,
        wrong,
        accuracyRate: calculateAccuracyRate(correct, total),
      };
    },
  );

  const recentErrors: ErrorAttemptDetail[] = errorsRes.rows.map((row) => ({
    attemptId: row.attempt_id,
    questionId: row.question_id,
    question: row.question,
    userAnswer: row.user_answer,
    correctAnswer: row.correct_answer,
    comment: row.comment ?? "",
    topics: Array.isArray(row.topics) ? row.topics : [],
    subject: row.subject || "Geral",
    answeredAt: row.answered_at.toISOString(),
    timesWrong: row.times_wrong,
  }));

  const now = new Date();
  const dayKeys: string[] = [];
  const countsByDay = new Map<string, number>();
  for (let offset = 0; offset < 7; offset += 1) {
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const key = toSaoPauloDateKey(d);
    dayKeys.push(key);
    countsByDay.set(key, 0);
  }

  const todayKey = dayKeys[0];
  for (const row of scheduleRes.rows) {
    if (!row.last_seen_at) {
      countsByDay.set(todayKey, (countsByDay.get(todayKey) ?? 0) + 1);
      continue;
    }
    const reviewKey = toSaoPauloDateKey(row.next_review_at);
    if (reviewKey <= todayKey) {
      countsByDay.set(todayKey, (countsByDay.get(todayKey) ?? 0) + 1);
    } else if (countsByDay.has(reviewKey)) {
      countsByDay.set(reviewKey, (countsByDay.get(reviewKey) ?? 0) + 1);
    }
  }

  const upcomingReviews = dayKeys.map((day) => ({
    day,
    count: countsByDay.get(day) ?? 0,
  }));

  return {
    summary: {
      totalAttempts,
      totalCorrect,
      totalWrong,
      accuracyRate: calculateAccuracyRate(totalCorrect, totalAttempts),
      totalQuestions,
      questionsWithErrors,
    },
    dailyPerformance,
    subjectPerformance,
    recentErrors,
    upcomingReviews,
  };
}
