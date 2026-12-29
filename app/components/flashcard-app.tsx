"use client";

import { LoadingSpinner } from "@/app/components/loading-spinner";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { QuestionRecord, QuestionType } from "@/lib/questions";

type TabId = "simulado" | "cadastrar" | "banco";

interface AnswerFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  comment: string;
  topics: string[];
}

type ConfirmAction =
  { type: "single"; question: QuestionRecord } | { type: "all"; count: number };

const EXAMPLE_JSON = `[
  {
    "question": "Qual método HTTP é idempotente e usado para substituir um recurso?",
    "options": ["POST", "PUT", "PATCH", "CONNECT"],
    "answer": "PUT",
    "comment": "PUT substitui o recurso inteiro no URI alvo e múltiplas chamadas idênticas produzem o mesmo estado.",
    "topics": ["HTTP", "APIs REST", "Idempotência"],
    "subject": "Redes e APIs",
    "questionType": "review"
  }
]`;

export default function FlashcardApp() {
  const [activeTab, setActiveTab] = useState<TabId>("simulado");
  const [allQuestions, setAllQuestions] = useState<QuestionRecord[]>([]);
  const [simuladoQueue, setSimuladoQueue] = useState<QuestionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingNextQuestion, setLoadingNextQuestion] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Simulado state
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);

  // Manual form state
  const [questionText, setQuestionText] = useState("");
  const [optionsText, setOptionsText] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [topicsText, setTopicsText] = useState("");
  const [subjectText, setSubjectText] = useState("");
  const [questionType, setQuestionType] = useState<QuestionType>("review");
  const [savingManual, setSavingManual] = useState(false);

  // JSON import state
  const [importingJson, setImportingJson] = useState(false);
  const [pastedJsonText, setPastedJsonText] = useState("");

  // Banco search, delete confirmation, and edit modal state
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const [editingQuestion, setEditingQuestion] = useState<QuestionRecord | null>(
    null,
  );
  const [editQuestionText, setEditQuestionText] = useState("");
  const [editOptionsText, setEditOptionsText] = useState("");
  const [editAnswerText, setEditAnswerText] = useState("");
  const [editCommentText, setEditCommentText] = useState("");
  const [editTopicsText, setEditTopicsText] = useState("");
  const [editSubjectText, setEditSubjectText] = useState("");
  const [editQuestionType, setEditQuestionType] =
    useState<QuestionType>("review");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [allRes, simRes] = await Promise.all([
        fetch("/api/v1/questions", { cache: "no-store" }),
        fetch("/api/v1/questions?mode=simulado", { cache: "no-store" }),
      ]);

      if (!allRes.ok || !simRes.ok) {
        throw new Error("Erro ao carregar questões.");
      }

      const allData = (await allRes.json()) as { questions: QuestionRecord[] };
      const simData = (await simRes.json()) as { questions: QuestionRecord[] };

      setAllQuestions(allData.questions);
      setSimuladoQueue(simData.questions);
    } catch {
      setErrorMsg("Não foi possível carregar as questões do banco de dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [allRes, simRes] = await Promise.all([
          fetch("/api/v1/questions", { cache: "no-store" }),
          fetch("/api/v1/questions?mode=simulado", { cache: "no-store" }),
        ]);

        if (!allRes.ok || !simRes.ok) {
          throw new Error("Erro ao carregar questões.");
        }

        const allData = (await allRes.json()) as {
          questions: QuestionRecord[];
        };
        const simData = (await simRes.json()) as {
          questions: QuestionRecord[];
        };

        if (!active) return;
        setAllQuestions(allData.questions);
        setSimuladoQueue(simData.questions);
      } catch {
        if (active) {
          setErrorMsg(
            "Não foi possível carregar as questões do banco de dados.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!confirmAction && !editingQuestion) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmAction(null);
        setEditingQuestion(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmAction, editingQuestion]);

  const reviewQuestions = useMemo(
    () => allQuestions.filter((q) => q.questionType !== "simulado"),
    [allQuestions],
  );

  const filteredQuestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return reviewQuestions;
    return reviewQuestions.filter(
      (q) =>
        q.question.toLowerCase().includes(query) ||
        q.answer.toLowerCase().includes(query) ||
        (q.subject || "Geral").toLowerCase().includes(query) ||
        q.topics.some((t) => t.toLowerCase().includes(query)),
    );
  }, [reviewQuestions, searchTerm]);

  const currentQuestion = simuladoQueue[0] ?? null;

  const handleAnswerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || !selectedAnswer.trim()) return;

    setSubmittingAnswer(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/v1/questions/${currentQuestion.id}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userAnswer: selectedAnswer }),
        },
      );

      const data = (await res.json()) as AnswerFeedback & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Erro ao registrar resposta.");
        return;
      }

      setFeedback({
        isCorrect: data.isCorrect,
        correctAnswer: data.correctAnswer,
        comment: data.comment,
        topics: data.topics,
      });
    } catch {
      setErrorMsg("Falha de conexão ao enviar resposta.");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNextQuestion = async () => {
    setLoadingNextQuestion(true);
    try {
      await loadData();
      setFeedback(null);
      setSelectedAnswer("");
    } finally {
      setLoadingNextQuestion(false);
    }
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const options = optionsText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const topics = topicsText
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    try {
      const res = await fetch("/api/v1/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: questionText,
          options,
          answer: answerText,
          comment: commentText,
          topics,
          subject: subjectText.trim() || "Geral",
          questionType,
        }),
      });

      const data = (await res.json()) as {
        insertedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Erro ao cadastrar questão.");
        return;
      }

      if ((data.insertedCount ?? 0) === 0 && (data.skippedCount ?? 0) > 0) {
        setSuccessMsg("Esta questão já está cadastrada no banco.");
      } else {
        setQuestionText("");
        setOptionsText("");
        setAnswerText("");
        setCommentText("");
        setTopicsText("");
        setSubjectText("");
        setQuestionType("review");
        setSuccessMsg("Questão cadastrada com sucesso!");
      }
      await loadData();
    } catch {
      setErrorMsg("Falha de conexão ao cadastrar questão.");
    } finally {
      setSavingManual(false);
    }
  };

  const importQuestionsFromJsonText = async (
    text: string,
    invalidJsonMessage: string,
  ): Promise<boolean> => {
    setImportingJson(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const parsed: unknown = JSON.parse(text);

      const res = await fetch("/api/v1/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });

      const data = (await res.json()) as {
        insertedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Erro ao importar questões em JSON.");
        return false;
      }

      const inserted = data.insertedCount ?? 0;
      const skipped = data.skippedCount ?? 0;

      if (inserted === 0 && skipped > 0) {
        setSuccessMsg(
          `Nenhuma questão nova adicionada (${skipped} repetida(s) ignorada(s)).`,
        );
      } else if (skipped > 0) {
        setSuccessMsg(
          `${inserted} questão(ões) importada(s) e ${skipped} repetida(s) ignorada(s).`,
        );
      } else {
        setSuccessMsg(`${inserted} questão(ões) importada(s) com sucesso!`);
      }
      await loadData();
      return true;
    } catch (err) {
      if (err instanceof SyntaxError) {
        setErrorMsg(invalidJsonMessage);
      } else {
        setErrorMsg("Não foi possível importar as questões em JSON.");
      }
      return false;
    } finally {
      setImportingJson(false);
    }
  };

  const handleJsonUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      await importQuestionsFromJsonText(
        text,
        "O arquivo selecionado não contém um JSON válido.",
      );
    } finally {
      e.target.value = "";
    }
  };

  const handlePasteFromClipboard = async () => {
    setErrorMsg(null);
    if (!navigator.clipboard?.readText) {
      setErrorMsg(
        "Seu navegador não permite leitura automática. Cole o JSON manualmente no campo abaixo.",
      );
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMsg("A área de transferência está vazia.");
        return;
      }
      setPastedJsonText(text);
    } catch {
      setErrorMsg(
        "Não foi possível acessar a área de transferência. Cole o JSON manualmente no campo abaixo.",
      );
    }
  };

  const handlePastedJsonImport = async () => {
    if (!pastedJsonText.trim()) {
      setErrorMsg("Cole um JSON válido antes de importar.");
      return;
    }

    const ok = await importQuestionsFromJsonText(
      pastedJsonText,
      "O texto colado não contém um JSON válido.",
    );
    if (ok) {
      setPastedJsonText("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmAction) return;
    setDeleting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (confirmAction.type === "single") {
        const res = await fetch(
          `/api/v1/questions/${confirmAction.question.id}`,
          {
            method: "DELETE",
          },
        );
        if (!res.ok) {
          setErrorMsg("Não foi possível remover a questão.");
          return;
        }
        setSuccessMsg("Questão removida com sucesso.");
      } else {
        const res = await fetch("/api/v1/questions", { method: "DELETE" });
        if (!res.ok) {
          setErrorMsg("Não foi possível remover todas as questões.");
          return;
        }
        const data = (await res.json()) as { deletedCount?: number };
        setSuccessMsg(
          `${data.deletedCount ?? 0} questão(ões) removida(s) com sucesso.`,
        );
      }
      setConfirmAction(null);
      await loadData();
    } catch {
      setErrorMsg("Falha de conexão ao remover questão(ões).");
    } finally {
      setDeleting(false);
    }
  };

  const openEditModal = (q: QuestionRecord) => {
    setEditingQuestion(q);
    setEditQuestionText(q.question);
    setEditOptionsText(q.options.join("\n"));
    setEditAnswerText(q.answer);
    setEditCommentText(q.comment);
    setEditTopicsText(q.topics.join(", "));
    setEditSubjectText(q.subject || "Geral");
    setEditQuestionType(q.questionType === "simulado" ? "simulado" : "review");
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;

    setSavingEdit(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const options = editOptionsText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const topics = editTopicsText
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    try {
      const res = await fetch(`/api/v1/questions/${editingQuestion.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: editQuestionText,
          options,
          answer: editAnswerText,
          comment: editCommentText,
          topics,
          subject: editSubjectText.trim() || "Geral",
          questionType: editQuestionType,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Erro ao atualizar questão.");
        return;
      }

      setEditingQuestion(null);
      setSuccessMsg("Questão atualizada com sucesso!");
      await loadData();
    } catch {
      setErrorMsg("Falha de conexão ao atualizar questão.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* Resumo e navegação */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div
          role="tablist"
          aria-label="Seções do Question Flashcard"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "simulado"}
            onClick={() => {
              setActiveTab("simulado");
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 dark:focus-visible:outline-zinc-100 ${
              activeTab === "simulado"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Revisão Diária ({simuladoQueue.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cadastrar"}
            onClick={() => {
              setActiveTab("cadastrar");
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 dark:focus-visible:outline-zinc-100 ${
              activeTab === "cadastrar"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Cadastrar Questões
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "banco"}
            onClick={() => {
              setActiveTab("banco");
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 dark:focus-visible:outline-zinc-100 ${
              activeTab === "banco"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Banco de Questões ({reviewQuestions.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/v1/questions/export"
            download="questoes.json"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Baixar JSON
          </a>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {successMsg}
        </div>
      ) : null}

      {/* Aba: Simulado Diário */}
      {activeTab === "simulado" ? (
        <section
          role="tabpanel"
          aria-label="Simulado Diário"
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {loading ? (
            <div
              role="status"
              aria-label="Carregando simulado"
              className="flex items-center justify-center py-8 text-zinc-500"
            >
              <LoadingSpinner className="h-6 w-6" />
            </div>
          ) : !currentQuestion ? (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <h2 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
                {reviewQuestions.length === 0
                  ? "Nenhuma questão de revisão cadastrada ainda"
                  : "Revisão de hoje concluída!"}
              </h2>
              <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                {reviewQuestions.length === 0
                  ? "Adicione questões manualmente ou importe um arquivo JSON para começar a estudar."
                  : "Você respondeu todas as questões pendentes de hoje. Volte amanhã para a próxima revisão diária."}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("cadastrar")}
                className="cursor-pointer rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                Cadastrar questões
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  {currentQuestion.lastResult === "wrong"
                    ? "Revisão prioritária (errada antes)"
                    : currentQuestion.lastSeenAt === null
                      ? "Nova questão"
                      : "Revisão diária"}
                </span>
                <span className="text-xs text-zinc-500">
                  Restantes hoje: {simuladoQueue.length}
                </span>
              </div>

              <h2 className="text-xl font-semibold leading-relaxed text-zinc-950 dark:text-zinc-50">
                {currentQuestion.question}
              </h2>

              <form
                onSubmit={handleAnswerSubmit}
                className="flex flex-col gap-4"
              >
                {currentQuestion.options.length > 0 ? (
                  <div
                    role="group"
                    aria-label="Alternativas da questão"
                    className="flex flex-col gap-2.5"
                  >
                    {currentQuestion.options.map((option) => {
                      const isSelected = selectedAnswer === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={isSelected}
                          disabled={Boolean(feedback)}
                          onClick={() => setSelectedAnswer(option)}
                          className={`cursor-pointer rounded-xl border px-4 py-3 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 disabled:cursor-default dark:focus-visible:outline-zinc-100 ${
                            isSelected
                              ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                              : "border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="sr-only">Sua resposta</span>
                    <input
                      type="text"
                      value={selectedAnswer}
                      disabled={Boolean(feedback)}
                      onChange={(e) => setSelectedAnswer(e.target.value)}
                      placeholder="Digite sua resposta..."
                      className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    />
                  </label>
                )}

                {!feedback ? (
                  <div>
                    <button
                      type="submit"
                      disabled={!selectedAnswer.trim() || submittingAnswer}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
                    >
                      {submittingAnswer ? <LoadingSpinner /> : null}
                      {submittingAnswer ? "Verificando..." : "Responder"}
                    </button>
                  </div>
                ) : null}
              </form>

              {feedback ? (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex flex-col gap-3 rounded-xl border p-5 ${
                    feedback.isCorrect
                      ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/30"
                      : "border-red-300 bg-red-50/70 dark:border-red-800/60 dark:bg-red-950/30"
                  }`}
                >
                  <p
                    className={`text-base font-semibold ${
                      feedback.isCorrect
                        ? "text-emerald-800 dark:text-emerald-300"
                        : "text-red-800 dark:text-red-300"
                    }`}
                  >
                    {feedback.isCorrect ? "Você acertou!" : "Você errou!"}
                  </p>

                  <p className="text-sm text-zinc-800 dark:text-zinc-200">
                    <strong>Resposta correta:</strong> {feedback.correctAnswer}
                  </p>

                  {feedback.comment ? (
                    <p className="text-sm text-zinc-700 dark:text-zinc-300">
                      <strong>Comentário:</strong> {feedback.comment}
                    </p>
                  ) : null}

                  {feedback.topics.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                        Conteúdos necessários:
                      </span>
                      {feedback.topics.map((topic) => (
                        <span
                          key={topic}
                          className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-zinc-800 shadow-xs dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={loadingNextQuestion}
                      onClick={() => void handleNextQuestion()}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
                    >
                      <span>Próxima questão</span>
                      {loadingNextQuestion ? <LoadingSpinner /> : null}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      {/* Aba: Cadastrar Questões */}
      {activeTab === "cadastrar" ? (
        <div
          role="tabpanel"
          aria-label="Cadastrar Questões"
          className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2"
        >
          <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-4 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Cadastro manual
            </h2>
            <form
              onSubmit={handleManualSubmit}
              className="flex flex-col gap-3.5"
            >
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Pergunta *
                </span>
                <textarea
                  required
                  rows={3}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Ex: Qual protocolo garante entrega confiável na camada de transporte?"
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Alternativas (uma por linha, opcional)
                </span>
                <textarea
                  rows={3}
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  placeholder={"TCP\nUDP\nICMP\nARP"}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Resposta correta *
                </span>
                <input
                  type="text"
                  required
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Ex: TCP"
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Comentário explicativo
                </span>
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Explique o porquê da resposta..."
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Matéria / Área
                  </span>
                  <input
                    type="text"
                    value={subjectText}
                    onChange={(e) => setSubjectText(e.target.value)}
                    placeholder="Ex: Direito Constitucional, Redes, Geral"
                    className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                  />
                </label>

                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Modo da questão
                  </span>
                  <select
                    value={questionType}
                    onChange={(e) =>
                      setQuestionType(e.target.value as QuestionType)
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                  >
                    <option value="review">Revisão Espaçada</option>
                    <option value="simulado">Simulado (1 vez)</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Conteúdos necessários (separados por vírgula)
                </span>
                <input
                  type="text"
                  value={topicsText}
                  onChange={(e) => setTopicsText(e.target.value)}
                  placeholder="Ex: Redes, Modelo OSI, TCP/IP"
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <button
                type="submit"
                disabled={savingManual}
                className="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950"
              >
                <span>Salvar questão</span>
                {savingManual ? <LoadingSpinner /> : null}
              </button>
            </form>
          </section>

          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Importar JSON
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Envie um arquivo <code className="font-mono">.json</code> ou cole
              o conteúdo copiado para a área de transferência. Questões já
              cadastradas são ignoradas automaticamente.
            </p>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4 text-center transition hover:border-zinc-500 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-zinc-950 sm:p-6 dark:border-zinc-700 dark:bg-zinc-800/50">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                <span>Selecionar arquivo .json</span>
                {importingJson ? <LoadingSpinner /> : null}
              </span>
              <input
                type="file"
                accept=".json,application/json"
                disabled={importingJson}
                onChange={(e) => void handleJsonUpload(e)}
                className="sr-only"
              />
            </label>

            <div className="flex flex-col gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:p-4 dark:border-zinc-800 dark:bg-zinc-800/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="paste-json-input"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Ou colar JSON diretamente
                </label>
                <button
                  type="button"
                  disabled={importingJson}
                  onClick={() => void handlePasteFromClipboard()}
                  className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Colar da área de transferência
                </button>
              </div>

              <textarea
                id="paste-json-input"
                rows={5}
                value={pastedJsonText}
                onChange={(e) => setPastedJsonText(e.target.value)}
                placeholder="Cole aqui o array JSON de questões..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />

              <button
                type="button"
                disabled={importingJson || !pastedJsonText.trim()}
                onClick={() => void handlePastedJsonImport()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950"
              >
                <span>Importar JSON colado</span>
                {importingJson ? <LoadingSpinner /> : null}
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Exemplo de formato JSON
              </p>
              <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 text-xs text-zinc-100">
                {EXAMPLE_JSON}
              </pre>
            </div>
          </section>
        </div>
      ) : null}

      {/* Aba: Banco de Questões */}
      {activeTab === "banco" ? (
        <section
          role="tabpanel"
          aria-label="Banco de Questões"
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Questões cadastradas ({reviewQuestions.length})
            </h2>

            {reviewQuestions.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({
                    type: "all",
                    count: reviewQuestions.length,
                  })
                }
                className="cursor-pointer rounded-xl border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
              >
                Remover todas
              </button>
            ) : null}
          </div>

          {reviewQuestions.length > 0 ? (
            <div className="mb-4">
              <label className="flex flex-col gap-1 text-sm">
                <span className="sr-only">Buscar questões</span>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por pergunta, resposta ou conteúdo..."
                  className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
              </label>
            </div>
          ) : null}

          {reviewQuestions.length === 0 ? (
            <p className="text-sm text-zinc-500">Nenhuma questão cadastrada.</p>
          ) : filteredQuestions.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Nenhuma questão encontrada para &ldquo;{searchTerm}&rdquo;.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredQuestions.map((q) => (
                <li
                  key={q.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 p-4 sm:flex-row sm:items-center dark:border-zinc-800"
                >
                  <div className="flex flex-col gap-1">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">
                      {q.question}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Matéria: <strong>{q.subject || "Geral"}</strong> ·
                      Resposta: <strong>{q.answer}</strong> · Acertos:{" "}
                      {q.timesCorrect} · Erros: {q.timesWrong}
                    </p>
                    {q.topics.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {q.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="cursor-pointer rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({ type: "single", question: q })
                      }
                      className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Modal de confirmação de remoção */}
      {confirmAction ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3
              id="confirm-dialog-title"
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              {confirmAction.type === "all"
                ? "Remover todas as questões?"
                : "Remover questão?"}
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {confirmAction.type === "all"
                ? `Tem certeza que deseja remover todas as ${confirmAction.count} questões cadastradas? Esta ação não pode ser desfeita.`
                : `Tem certeza que deseja remover a questão "${confirmAction.question.question}"?`}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmAction(null)}
                className="cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Removendo..." : "Confirmar remoção"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal de edição de questão */}
      {editingQuestion ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3
              id="edit-dialog-title"
              className="mb-4 text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Editar questão
            </h3>
            <form onSubmit={handleEditSubmit} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Pergunta *
                </span>
                <textarea
                  required
                  rows={3}
                  value={editQuestionText}
                  onChange={(e) => setEditQuestionText(e.target.value)}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Alternativas (uma por linha, opcional)
                </span>
                <textarea
                  rows={3}
                  value={editOptionsText}
                  onChange={(e) => setEditOptionsText(e.target.value)}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Resposta correta *
                </span>
                <input
                  type="text"
                  required
                  value={editAnswerText}
                  onChange={(e) => setEditAnswerText(e.target.value)}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Comentário explicativo
                </span>
                <textarea
                  rows={2}
                  value={editCommentText}
                  onChange={(e) => setEditCommentText(e.target.value)}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Matéria / Área
                  </span>
                  <input
                    type="text"
                    value={editSubjectText}
                    onChange={(e) => setEditSubjectText(e.target.value)}
                    className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                  />
                </label>

                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Modo da questão
                  </span>
                  <select
                    value={editQuestionType}
                    onChange={(e) =>
                      setEditQuestionType(e.target.value as QuestionType)
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                  >
                    <option value="review">Revisão Espaçada</option>
                    <option value="simulado">Simulado (1 vez)</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Conteúdos necessários (separados por vírgula)
                </span>
                <input
                  type="text"
                  value={editTopicsText}
                  onChange={(e) => setEditTopicsText(e.target.value)}
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                />
              </label>

              <div className="mt-2 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingQuestion(null)}
                  className="cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  <span>Salvar alterações</span>
                  {savingEdit ? <LoadingSpinner /> : null}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
