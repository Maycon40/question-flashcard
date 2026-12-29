"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { LoadingSpinner } from "@/app/components/loading-spinner";
import type {
  QuestionRecord,
  QuestionType,
  SimuladoSource,
} from "@/lib/questions";

type SimuladoTabId = "praticar" | "cadastrar" | "banco";

const SIMULADO_EXAMPLE_JSON = `[
  {
    "question": "Qual método HTTP é idempotente e usado para substituir um recurso?",
    "options": ["POST", "PUT", "PATCH", "CONNECT"],
    "answer": "PUT",
    "comment": "PUT substitui o recurso inteiro no URI alvo e múltiplas chamadas idênticas produzem o mesmo estado.",
    "topics": ["HTTP", "APIs REST", "Idempotência"],
    "subject": "Redes e APIs",
    "questionType": "simulado"
  }
]`;

interface AnswerFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  comment: string;
  topics: string[];
  question: QuestionRecord;
}

export function SimuladoApp() {
  const [activeTab, setActiveTab] = useState<SimuladoTabId>("praticar");
  const [allQuestions, setAllQuestions] = useState<QuestionRecord[]>([]);
  const [queue, setQueue] = useState<QuestionRecord[]>([]);
  const [isCustomSimulado, setIsCustomSimulado] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Answer state
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [promotedIds, setPromotedIds] = useState<Set<string>>(new Set());

  // Generator state
  const [showGenerator, setShowGenerator] = useState(false);
  const [genCount, setGenCount] = useState(10);
  const [genSource, setGenSource] = useState<SimuladoSource>("both");
  const [genSubjects, setGenSubjects] = useState<string[]>([]);
  const [genOnlyUnseen, setGenOnlyUnseen] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Manual form state
  const [questionText, setQuestionText] = useState("");
  const [optionsText, setOptionsText] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [topicsText, setTopicsText] = useState("");
  const [subjectText, setSubjectText] = useState("");
  const [questionType, setQuestionType] = useState<QuestionType>("simulado");
  const [savingManual, setSavingManual] = useState(false);

  // JSON import state
  const [importingJson, setImportingJson] = useState(false);
  const [pastedJsonText, setPastedJsonText] = useState("");

  // Bank search, delete confirmation, and edit modal state
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmDeleteQuestion, setConfirmDeleteQuestion] =
    useState<QuestionRecord | null>(null);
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
    useState<QuestionType>("simulado");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadQuestions = useCallback(async (preserveCustomQueue = false) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/questions", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Erro ao carregar questões.");
      }
      const data = (await res.json()) as { questions: QuestionRecord[] };
      setAllQuestions(data.questions);
      if (!preserveCustomQueue) {
        setQueue(
          data.questions.filter(
            (q) => q.questionType === "simulado" && q.timesSeen === 0,
          ),
        );
        setIsCustomSimulado(false);
      }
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
        const res = await fetch("/api/v1/questions", { cache: "no-store" });
        if (!res.ok) {
          throw new Error("Erro ao carregar questões.");
        }
        const data = (await res.json()) as { questions: QuestionRecord[] };
        if (!active) return;
        setAllQuestions(data.questions);
        setQueue(
          data.questions.filter(
            (q) => q.questionType === "simulado" && q.timesSeen === 0,
          ),
        );
        setIsCustomSimulado(false);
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

  const simuladoQuestions = useMemo(
    () => allQuestions.filter((q) => q.questionType === "simulado"),
    [allQuestions],
  );

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const q of allQuestions) {
      set.add((q.subject || "Geral").trim() || "Geral");
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [allQuestions]);

  const filteredBank = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return simuladoQuestions;
    return simuladoQuestions.filter(
      (q) =>
        q.question.toLowerCase().includes(query) ||
        q.answer.toLowerCase().includes(query) ||
        (q.subject || "Geral").toLowerCase().includes(query) ||
        q.topics.some((t) => t.toLowerCase().includes(query)),
    );
  }, [simuladoQuestions, searchTerm]);

  const currentQuestion = queue[0] ?? null;

  const handleAnswerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || !selectedAnswer.trim()) return;

    setSubmittingAnswer(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/v1/questions/${currentQuestion.id}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userAnswer: selectedAnswer }),
        },
      );
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setErrorMsg(err.error ?? "Erro ao registrar resposta.");
        return;
      }
      const result = (await res.json()) as AnswerFeedback;
      setFeedback(result);
      setAllQuestions((prev) =>
        prev.map((q) => (q.id === result.question.id ? result.question : q)),
      );
    } catch {
      setErrorMsg("Falha de conexão ao enviar resposta.");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNextQuestion = () => {
    setFeedback(null);
    setSelectedAnswer("");
    setQueue((prev) => prev.slice(1));
  };

  const handlePromoteToReview = async (questionId: string) => {
    setPromotingId(questionId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/v1/questions/${questionId}/promote`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setErrorMsg(err.error ?? "Não foi possível mover para revisão.");
        return;
      }
      const data = (await res.json()) as { question: QuestionRecord };
      setPromotedIds((prev) => new Set(prev).add(questionId));
      setAllQuestions((prev) =>
        prev.map((q) => (q.id === data.question.id ? data.question : q)),
      );
      setSuccessMsg("Questão adicionada à revisão espaçada!");
    } catch {
      setErrorMsg("Falha de conexão ao mover questão para revisão.");
    } finally {
      setPromotingId(null);
    }
  };

  const handleGenerateSimulado = async (e: FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setFeedback(null);
    setSelectedAnswer("");

    try {
      const res = await fetch("/api/v1/questions/simulado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: genCount,
          source: genSource,
          subjects: genSubjects,
          onlyUnseen: genOnlyUnseen,
        }),
      });
      const data = (await res.json()) as {
        questions?: QuestionRecord[];
        totalGenerated?: number;
        error?: string;
      };
      if (!res.ok || !data.questions) {
        setErrorMsg(data.error ?? "Não foi possível gerar o simulado.");
        return;
      }

      setQueue(data.questions);
      setIsCustomSimulado(true);
      setShowGenerator(false);
      if (data.questions.length === 0) {
        setErrorMsg(
          "Nenhuma questão encontrada com os filtros selecionados para o simulado.",
        );
      } else {
        setSuccessMsg(
          `Simulado gerado com ${data.questions.length} questão(ões)!`,
        );
      }
    } catch {
      setErrorMsg("Falha de conexão ao gerar simulado.");
    } finally {
      setGenerating(false);
    }
  };

  const handleResetToUnseen = () => {
    setFeedback(null);
    setSelectedAnswer("");
    setIsCustomSimulado(false);
    setQueue(
      allQuestions.filter(
        (q) => q.questionType === "simulado" && q.timesSeen === 0,
      ),
    );
  };

  const handleSaveManual = async (e: FormEvent) => {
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
        setQuestionType("simulado");
        setSuccessMsg("Questão cadastrada com sucesso!");
      }
      await loadQuestions(isCustomSimulado);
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
      const items = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === "object" &&
            Array.isArray((parsed as Record<string, unknown>).questions)
          ? ((parsed as Record<string, unknown>).questions as unknown[])
          : [parsed];

      const normalizedItems = items.map((item) => {
        if (!item || typeof item !== "object") return item;
        const obj = item as Record<string, unknown>;
        return {
          ...obj,
          questionType: obj.questionType ?? obj.question_type ?? "simulado",
        };
      });

      const res = await fetch("/api/v1/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalizedItems),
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
      } else {
        setSuccessMsg(`${inserted} questão(ões) importada(s) com sucesso!`);
      }
      await loadQuestions(isCustomSimulado);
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
    const text = await file.text();
    await importQuestionsFromJsonText(
      text,
      "Arquivo JSON inválido. Verifique a formatação.",
    );
    e.target.value = "";
  };

  const handlePasteJsonSubmit = async () => {
    if (!pastedJsonText.trim()) {
      setErrorMsg("Cole um JSON válido antes de importar.");
      return;
    }
    const ok = await importQuestionsFromJsonText(
      pastedJsonText,
      "O texto colado não é um JSON válido.",
    );
    if (ok) {
      setPastedJsonText("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteQuestion) return;
    setDeleting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/v1/questions/${confirmDeleteQuestion.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setErrorMsg("Não foi possível remover a questão.");
        return;
      }
      setConfirmDeleteQuestion(null);
      setSuccessMsg("Questão removida com sucesso.");
      await loadQuestions(isCustomSimulado);
    } catch {
      setErrorMsg("Falha de conexão ao remover questão.");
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
      await loadQuestions(isCustomSimulado);
    } catch {
      setErrorMsg("Falha de conexão ao atualizar questão.");
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleSubjectFilter = (subject: string) => {
    setGenSubjects((prev) =>
      prev.includes(subject)
        ? prev.filter((s) => s !== subject)
        : [...prev, subject],
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* Navegação interna da aba Simulado */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div
          role="tablist"
          aria-label="Seções do Simulado"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "praticar"}
            onClick={() => {
              setActiveTab("praticar");
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "praticar"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Fazer Simulado ({queue.length})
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
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "cadastrar"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Cadastrar Questão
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
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "banco"
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            Banco de Simulados ({simuladoQuestions.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("praticar");
              setShowGenerator((prev) => !prev);
            }}
            className="cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Gerar Simulado Automático
          </button>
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

      {/* Painel: Gerar Simulado Automático */}
      {activeTab === "praticar" && showGenerator ? (
        <form
          onSubmit={handleGenerateSimulado}
          className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                Gerar Simulado Automático
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Monte um simulado combinando questões de simulado e/ou revisão
                por matéria.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Quantidade de questões
              </span>
              <input
                type="number"
                min={1}
                max={200}
                value={genCount}
                onChange={(e) => setGenCount(Number(e.target.value) || 1)}
                className="rounded-xl border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Origem das questões
              </span>
              <select
                value={genSource}
                onChange={(e) => setGenSource(e.target.value as SimuladoSource)}
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="both">Simulado + Revisão</option>
                <option value="simulado">Apenas questões de Simulado</option>
                <option value="review">Apenas questões de Revisão</option>
              </select>
            </label>
          </div>

          {availableSubjects.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Matérias (deixe desmarcado para incluir todas)
              </span>
              <div className="flex flex-wrap gap-2">
                {availableSubjects.map((subject) => {
                  const selected = genSubjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      onClick={() => toggleSubjectFilter(subject)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {subject}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={genOnlyUnseen}
              onChange={(e) => setGenOnlyUnseen(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Apenas questões inéditas (nunca respondidas)</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
            >
              {generating ? <LoadingSpinner /> : null}
              <span>Gerar Simulado</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="cursor-pointer rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {/* Aba: Fazer Simulado */}
      {activeTab === "praticar" ? (
        <section
          role="tabpanel"
          aria-label="Fazer Simulado"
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
                {simuladoQuestions.length === 0
                  ? "Nenhuma questão de simulado cadastrada"
                  : isCustomSimulado
                    ? "Simulado gerado concluído!"
                    : "Todas as questões inéditas de simulado foram respondidas!"}
              </h2>
              <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                Questões de simulado são exibidas apenas 1 vez e não entram na
                revisão diária. Você pode cadastrar novas questões ou gerar um
                simulado automático a qualquer momento.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("cadastrar")}
                  className="cursor-pointer rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  Cadastrar questão de simulado
                </button>
                <button
                  type="button"
                  onClick={() => setShowGenerator(true)}
                  className="cursor-pointer rounded-xl border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Gerar Simulado Automático
                </button>
                {isCustomSimulado ? (
                  <button
                    type="button"
                    onClick={handleResetToUnseen}
                    className="cursor-pointer rounded-xl border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Ver inéditas
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    {currentQuestion.subject || "Geral"}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {currentQuestion.questionType === "simulado"
                      ? "Simulado (1 vez)"
                      : "Revisão Espaçada"}
                  </span>
                </div>
                <span className="text-xs text-zinc-500">
                  Restantes neste simulado: {queue.length}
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
                  <div className="flex flex-col gap-2.5">
                    {currentQuestion.options.map((opt) => (
                      <label
                        key={opt}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm transition ${
                          selectedAnswer === opt
                            ? "border-zinc-950 bg-zinc-50 dark:border-zinc-100 dark:bg-zinc-800"
                            : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                        }`}
                      >
                        <input
                          type="radio"
                          name="simuladoAnswer"
                          value={opt}
                          checked={selectedAnswer === opt}
                          disabled={Boolean(feedback)}
                          onChange={(e) => setSelectedAnswer(e.target.value)}
                          className="h-4 w-4"
                        />
                        <span className="text-zinc-900 dark:text-zinc-100">
                          {opt}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      Sua resposta
                    </span>
                    <input
                      type="text"
                      value={selectedAnswer}
                      disabled={Boolean(feedback)}
                      onChange={(e) => setSelectedAnswer(e.target.value)}
                      placeholder="Digite a resposta exata..."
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
                  className={`flex flex-col gap-3 rounded-xl border p-4 ${
                    feedback.isCorrect
                      ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100"
                      : "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/30 dark:text-red-100"
                  }`}
                >
                  <p className="text-base font-semibold">
                    {feedback.isCorrect
                      ? "Resposta correta!"
                      : `Resposta incorreta. Correta: ${feedback.correctAnswer}`}
                  </p>
                  {feedback.comment ? (
                    <p className="text-sm leading-relaxed opacity-90">
                      <strong>Comentário:</strong> {feedback.comment}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {!feedback.isCorrect &&
                    currentQuestion.questionType === "simulado" ? (
                      promotedIds.has(currentQuestion.id) ? (
                        <span className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white">
                          Adicionada à revisão espaçada
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={promotingId === currentQuestion.id}
                          onClick={() =>
                            void handlePromoteToReview(currentQuestion.id)
                          }
                          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-red-400 bg-white px-4 py-2 text-sm font-medium text-red-800 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-700 dark:bg-zinc-900 dark:text-red-200 dark:hover:bg-red-950/60"
                        >
                          {promotingId === currentQuestion.id ? (
                            <LoadingSpinner />
                          ) : null}
                          <span>Colocar na revisão espaçada</span>
                        </button>
                      )
                    ) : null}

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                    >
                      Próxima questão
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      {/* Aba: Cadastrar Questão de Simulado */}
      {activeTab === "cadastrar" ? (
        <div
          role="tabpanel"
          aria-label="Cadastrar Questão de Simulado"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Cadastro Manual
            </h2>
            <form onSubmit={handleSaveManual} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Pergunta *
                </span>
                <textarea
                  required
                  rows={3}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Ex: Qual protocolo opera na camada de transporte?"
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
                    <option value="simulado">Simulado (1 vez)</option>
                    <option value="review">Revisão Espaçada</option>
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
              Importar JSON para Simulado
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Questões importadas aqui serão salvas como{" "}
              <strong>Simulado (1 vez)</strong> por padrão (a menos que{" "}
              <code className="font-mono">questionType</code> esteja definido no
              JSON).
            </p>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4 text-center transition hover:border-zinc-500 sm:p-6 dark:border-zinc-700 dark:bg-zinc-800/50">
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

            <textarea
              rows={5}
              value={pastedJsonText}
              onChange={(e) => setPastedJsonText(e.target.value)}
              placeholder='[{"question":"...","answer":"...","subject":"Matemática"}]'
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="button"
              disabled={importingJson || !pastedJsonText.trim()}
              onClick={() => void handlePasteJsonSubmit()}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <span>Importar JSON colado</span>
              {importingJson ? <LoadingSpinner /> : null}
            </button>

            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Exemplo de formato JSON
              </p>
              <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 text-xs text-zinc-100">
                {SIMULADO_EXAMPLE_JSON}
              </pre>
            </div>
          </section>
        </div>
      ) : null}

      {/* Aba: Banco de Simulados */}
      {activeTab === "banco" ? (
        <section
          role="tabpanel"
          aria-label="Banco de Simulados"
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Banco de Questões de Simulado ({simuladoQuestions.length})
            </h2>
          </div>

          {simuladoQuestions.length > 0 ? (
            <div className="mb-4">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por pergunta, matéria, resposta ou conteúdo..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
          ) : null}

          {simuladoQuestions.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Nenhuma questão de simulado cadastrada.
            </p>
          ) : filteredBank.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Nenhuma questão encontrada para &ldquo;{searchTerm}&rdquo;.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredBank.map((q) => (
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
                      Resposta: <strong>{q.answer}</strong> · Vezes respondida:{" "}
                      {q.timesSeen} · Acertos: {q.timesCorrect} · Erros:{" "}
                      {q.timesWrong}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="cursor-pointer rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={promotingId === q.id}
                      onClick={() => void handlePromoteToReview(q.id)}
                      className="cursor-pointer rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Mover para Revisão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteQuestion(q)}
                      className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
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
      {confirmDeleteQuestion ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="simulado-confirm-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3
              id="simulado-confirm-dialog-title"
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Remover questão?
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Tem certeza que deseja remover a questão &ldquo;
              {confirmDeleteQuestion.question}&rdquo;?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteQuestion(null)}
                className="cursor-pointer rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                <span>Remover</span>
                {deleting ? <LoadingSpinner /> : null}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal de edição */}
      {editingQuestion ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="simulado-edit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3
              id="simulado-edit-dialog-title"
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Editar questão
            </h3>
            <form
              onSubmit={handleEditSubmit}
              className="mt-4 flex flex-col gap-4"
            >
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
                    <option value="simulado">Simulado (1 vez)</option>
                    <option value="review">Revisão Espaçada</option>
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
