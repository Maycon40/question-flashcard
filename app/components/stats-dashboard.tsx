"use client";

import { LoadingSpinner } from "@/app/components/loading-spinner";
import { useEffect, useMemo, useState } from "react";
import { formatDayLabel, type StatisticsData } from "@/lib/stats";

function formatDateTimePtBr(isoString: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(isoString));
}

export function StatsDashboard() {
  const [data, setData] = useState<StatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorFilter, setErrorFilter] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [errorsExpanded, setErrorsExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        setLoading(true);
        setErrorMsg(null);
        const res = await fetch("/api/v1/stats", { cache: "no-store" });
        if (!res.ok) {
          throw new Error("Não foi possível carregar as estatísticas.");
        }
        const json = (await res.json()) as StatisticsData;
        if (active) {
          setData(json);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Erro ao carregar estatísticas.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void loadStats();
    return () => {
      active = false;
    };
  }, []);

  const availableTopics = useMemo(() => {
    if (!data) return [];
    const topicSet = new Set<string>();
    for (const err of data.recentErrors) {
      for (const topic of err.topics) {
        if (topic.trim()) topicSet.add(topic.trim());
      }
    }
    return Array.from(topicSet).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [data]);

  const filteredErrors = useMemo(() => {
    if (!data) return [];
    const query = errorFilter.trim().toLowerCase();
    return data.recentErrors.filter((item) => {
      if (selectedTopic !== "all" && !item.topics.includes(selectedTopic)) {
        return false;
      }
      if (!query) return true;
      return (
        item.question.toLowerCase().includes(query) ||
        item.userAnswer.toLowerCase().includes(query) ||
        item.correctAnswer.toLowerCase().includes(query) ||
        item.comment.toLowerCase().includes(query) ||
        item.topics.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [data, errorFilter, selectedTopic]);

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div
          role="status"
          aria-label="Carregando estatísticas"
          className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-white p-8 text-zinc-500 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <LoadingSpinner className="h-6 w-6" />
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg ?? "Erro ao carregar estatísticas."}
        </div>
      </div>
    );
  }

  const { summary, dailyPerformance, upcomingReviews = [] } = data;
  const maxUpcoming = Math.max(1, ...upcomingReviews.map((item) => item.count));

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* Navegação */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Estatísticas e Erros
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Acompanhe seu desempenho diário e revise exatamente o que você
            errou.
          </p>
        </div>
      </div>

      {/* Previsão de revisões nos próximos 7 dias */}
      <section
        aria-label="Previsão de revisões nos próximos 7 dias"
        className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-4">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Previsão de revisões (próximos 7 dias)
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Quantidade de questões agendadas para revisão em cada dia, incluindo
            hoje.
          </p>
        </div>

        <div className="grid grid-cols-7 items-end gap-2 sm:gap-4">
          {upcomingReviews.map((item, idx) => {
            const heightPct =
              item.count === 0
                ? 6
                : Math.max(14, Math.round((item.count / maxUpcoming) * 100));
            const label =
              idx === 0
                ? "Hoje"
                : idx === 1
                  ? "Amanhã"
                  : formatDayLabel(item.day).slice(0, 5);

            return (
              <div
                key={item.day}
                className="flex flex-col items-center gap-2 text-center"
              >
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.count}
                </span>
                <div className="flex h-32 w-full items-end justify-center rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800/70">
                  <div
                    className={`w-full rounded-md transition-all ${
                      idx === 0
                        ? "bg-zinc-900 dark:bg-zinc-100"
                        : "bg-zinc-500 dark:bg-zinc-400"
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${label}: ${item.count} questão(ões)`}
                  />
                </div>
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cards de resumo */}
      <section
        aria-label="Resumo geral de desempenho"
        className="grid grid-cols-2 gap-4 sm:grid-cols-4"
      >
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Respondidas
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {summary.totalAttempts}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {summary.totalQuestions} questões no banco
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Acertos
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
            {summary.totalCorrect}
          </p>
          <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-400/80">
            respostas corretas
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 shadow-sm dark:border-red-900/60 dark:bg-red-950/30">
          <p className="text-xs font-medium uppercase tracking-wide text-red-700 dark:text-red-400">
            Erros
          </p>
          <p className="mt-2 text-2xl font-bold text-red-700 dark:text-red-300">
            {summary.totalWrong}
          </p>
          <p className="mt-1 text-xs text-red-700/80 dark:text-red-400/80">
            {summary.questionsWithErrors} questões com erro
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Aproveitamento
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {summary.accuracyRate}%
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            taxa de acerto geral
          </p>
        </div>
      </section>

      {/* Foco Principal: Erros */}
      <section
        aria-label="Revisão de erros"
        className="flex flex-col gap-4 rounded-2xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/50 dark:bg-zinc-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-red-700 dark:text-red-400">
              O que você errou ({filteredErrors.length})
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Compare sua resposta com o gabarito para reforçar os pontos
              fracos.
            </p>
          </div>
          <button
            type="button"
            aria-expanded={errorsExpanded}
            onClick={() => setErrorsExpanded((prev) => !prev)}
            className="cursor-pointer rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {errorsExpanded ? "Minimizar" : "Maximizar"}
          </button>
        </div>

        {errorsExpanded ? (
          <>
            {data.recentErrors.length > 0 ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="search"
                  value={errorFilter}
                  onChange={(e) => setErrorFilter(e.target.value)}
                  placeholder="Buscar nos erros por enunciado, resposta ou comentário..."
                  aria-label="Buscar nos erros"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-300"
                />
                {availableTopics.length > 0 ? (
                  <select
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    aria-label="Filtrar erros por tópico"
                    className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-950 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-300"
                  >
                    <option value="all">Todos os tópicos</option>
                    {availableTopics.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ) : null}

            {filteredErrors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
                {data.recentErrors.length === 0
                  ? "Nenhum erro registrado ainda. Continue praticando no Simulado Diário!"
                  : "Nenhum erro encontrado para o filtro aplicado."}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredErrors.map((err) => (
                  <article
                    key={err.attemptId}
                    className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                          {err.subject || "Geral"}
                        </span>
                        {err.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-md bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300">
                          Errou {err.timesWrong}x
                        </span>
                        <time dateTime={err.answeredAt}>
                          {formatDateTimePtBr(err.answeredAt)}
                        </time>
                      </div>
                    </div>

                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {err.question}
                    </p>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                        <p className="text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-400">
                          Sua resposta
                        </p>
                        <p className="mt-1 text-sm text-red-900 dark:text-red-200">
                          {err.userAnswer}
                        </p>
                      </div>

                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          Resposta correta
                        </p>
                        <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-200">
                          {err.correctAnswer}
                        </p>
                      </div>
                    </div>

                    {err.comment ? (
                      <div className="rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                        <span className="font-semibold">Comentário: </span>
                        {err.comment}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Desempenho por dia */}
      <section
        aria-label="Desempenho por dia"
        className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Desempenho por Dia
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Histórico dos últimos 30 dias com atividade registrada.
          </p>
        </div>

        {dailyPerformance.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Responda questões no Simulado Diário para visualizar seu progresso
            diário.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {dailyPerformance.map((day) => (
              <div
                key={day.date}
                className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatDayLabel(day.date)}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Total: <strong>{day.total}</strong>
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Acertos: <strong>{day.correct}</strong>
                    </span>
                    <span className="text-red-700 dark:text-red-400">
                      Erros: <strong>{day.wrong}</strong>
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                      {day.accuracyRate}%
                    </span>
                  </div>
                </div>

                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-red-100 dark:bg-red-950/50"
                  role="progressbar"
                  aria-valuenow={day.accuracyRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Aproveitamento em ${formatDayLabel(day.date)}: ${day.accuracyRate}%`}
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${day.accuracyRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Desempenho por matéria */}
      <section
        aria-label="Desempenho por matéria"
        className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Desempenho por Matéria
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Percentual de acertos agrupado por área/matéria das questões.
          </p>
        </div>

        {(data.subjectPerformance ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Responda questões na Revisão ou no Simulado para visualizar seu
            desempenho por matéria.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {(data.subjectPerformance ?? []).map((item) => (
              <div
                key={item.subject}
                className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.subject}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Total: <strong>{item.total}</strong>
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Acertos: <strong>{item.correct}</strong>
                    </span>
                    <span className="text-red-700 dark:text-red-400">
                      Erros: <strong>{item.wrong}</strong>
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                      {item.accuracyRate}%
                    </span>
                  </div>
                </div>

                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-red-100 dark:bg-red-950/50"
                  role="progressbar"
                  aria-valuenow={item.accuracyRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Aproveitamento em ${item.subject}: ${item.accuracyRate}%`}
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${item.accuracyRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
