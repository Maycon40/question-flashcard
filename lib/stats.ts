export interface StatsSummary {
  totalAttempts: number;
  totalCorrect: number;
  totalWrong: number;
  accuracyRate: number;
  totalQuestions: number;
  questionsWithErrors: number;
}

export interface DailyPerformance {
  date: string;
  total: number;
  correct: number;
  wrong: number;
  accuracyRate: number;
}

export interface SubjectPerformance {
  subject: string;
  total: number;
  correct: number;
  wrong: number;
  accuracyRate: number;
}

export interface ErrorAttemptDetail {
  attemptId: number;
  questionId: number;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  comment: string;
  topics: string[];
  subject: string;
  answeredAt: string;
  timesWrong: number;
}

export interface UpcomingReviewDay {
  day: string;
  count: number;
}

export interface StatisticsData {
  summary: StatsSummary;
  dailyPerformance: DailyPerformance[];
  subjectPerformance: SubjectPerformance[];
  recentErrors: ErrorAttemptDetail[];
  upcomingReviews: UpcomingReviewDay[];
}

export function calculateAccuracyRate(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function formatDayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}
