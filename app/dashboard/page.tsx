"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import FlashcardApp from "@/app/components/flashcard-app";
import { Navbar } from "@/app/components/navbar";
import { LoadingSpinner } from "@/app/components/loading-spinner";
import { DashboardTour, type TourStep } from "@/app/components/dashboard-tour";
import { SimuladoApp } from "@/app/components/simulado-app";
import { StatsDashboard } from "@/app/components/stats-dashboard";

const TOUR_STEPS: TourStep[] = [
  {
    id: "tab-revisao",
    targetSelector: '[data-tour="tab-revisao"]',
    tab: "questions",
    title: "Aba Revisão",
    description:
      "Aqui fica sua revisão espaçada. As questões voltam automaticamente de acordo com seus acertos e erros para fixar o conteúdo na memória.",
  },
  {
    id: "revisao-area",
    targetSelector: '[data-tour="dashboard-content"]',
    tab: "questions",
    title: "Revisão Diária e Cadastro",
    description:
      "Responda as questões programadas para hoje, cadastre novas questões informando a matéria e o modo (Revisão Espaçada ou Simulado) ou importe em JSON.",
  },
  {
    id: "tab-simulado",
    targetSelector: '[data-tour="tab-simulado"]',
    tab: "simulado",
    title: "Aba Simulado",
    description:
      "Questões de simulado são exibidas apenas 1 vez e não enchem sua fila de revisão diária, ficando salvas no banco para simulados futuros.",
  },
  {
    id: "simulado-area",
    targetSelector: '[data-tour="dashboard-content"]',
    tab: "simulado",
    title: "Simulado Automático e Revisão de Erros",
    description:
      "Use 'Gerar Simulado Automático' para montar provas por matéria e origem. Se errar uma questão do simulado, aparecerá um botão para colocá-la na revisão espaçada.",
  },
  {
    id: "tab-stats",
    targetSelector: '[data-tour="tab-stats"]',
    tab: "stats",
    title: "Aba Estatísticas",
    description:
      "Acompanhe sua taxa de acerto geral, o desempenho por dia (últimos 30 dias), o aproveitamento por matéria e as questões que você errou.",
  },
];

interface CurrentUser {
  id: number;
  username: string;
  features: string[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [activeTab, setActiveTab] = useState<
    "questions" | "simulado" | "stats"
  >(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "stats") return "stats";
    }
    return "questions";
  });

  useEffect(() => {
    let active = true;
    async function loadUser() {
      try {
        const res = await fetch("/api/v1/user");
        if (!res.ok) {
          router.replace("/login");
          return;
        }
        const data = (await res.json()) as { user: CurrentUser };
        if (active) {
          setUser(data.user);
          const tourKey = `dashboard_tour_seen_${data.user.id}`;
          try {
            if (!window.localStorage.getItem(tourKey)) {
              window.localStorage.setItem(tourKey, "true");
              setTourStep(0);
              if (TOUR_STEPS[0]?.tab) {
                setActiveTab(TOUR_STEPS[0].tab);
              }
              setTourOpen(true);
            }
          } catch {
            // Ignora erro caso localStorage esteja indisponível
          }
        }
      } catch {
        router.replace("/login");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    await fetch("/api/v1/sessions", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  const handleStartTour = () => {
    setTourStep(0);
    if (TOUR_STEPS[0]?.tab) {
      setActiveTab(TOUR_STEPS[0].tab);
    }
    setTourOpen(true);
  };

  const handleTourStepChange = (nextStep: number) => {
    setTourStep(nextStep);
    const nextTab = TOUR_STEPS[nextStep]?.tab;
    if (nextTab) {
      setActiveTab(nextTab);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <Navbar />
        <main className="mx-auto flex max-w-6xl items-center justify-center px-4 py-12 text-zinc-500 sm:px-6">
          <div role="status" aria-label="Carregando dashboard">
            <LoadingSpinner className="h-6 w-6" />
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar username={user.username} onLogout={handleLogout} />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Painel de Estudos
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Gerencie suas questões, faça simulados e acompanhe seu
                desempenho.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartTour}
              aria-label="Como funciona o painel"
              title="Como funciona o painel"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-amber-400 bg-amber-100 text-sm font-bold text-amber-900 shadow-sm ring-2 ring-amber-300/60 transition hover:bg-amber-200 sm:hidden dark:border-amber-500 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-500/40 dark:hover:bg-amber-900/70"
            >
              ?
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-tour="tab-revisao"
              onClick={() => setActiveTab("questions")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === "questions"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Revisão
            </button>
            <button
              type="button"
              data-tour="tab-simulado"
              onClick={() => setActiveTab("simulado")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === "simulado"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Simulado
            </button>
            <button
              type="button"
              data-tour="tab-stats"
              onClick={() => setActiveTab("stats")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === "stats"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Estatísticas
            </button>
            <button
              type="button"
              onClick={handleStartTour}
              aria-label="Como funciona o painel"
              title="Como funciona o painel"
              className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-amber-400 bg-amber-100 text-sm font-bold text-amber-900 shadow-sm ring-2 ring-amber-300/60 transition hover:bg-amber-200 sm:inline-flex dark:border-amber-500 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-500/40 dark:hover:bg-amber-900/70"
            >
              ?
            </button>
          </div>
        </div>

        <div
          data-tour="dashboard-content"
          className="rounded-xl border border-zinc-200 bg-white p-2 shadow-sm sm:p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {activeTab === "questions" ? (
            <FlashcardApp />
          ) : activeTab === "simulado" ? (
            <SimuladoApp />
          ) : (
            <StatsDashboard />
          )}
        </div>
      </div>

      <DashboardTour
        open={tourOpen}
        steps={TOUR_STEPS}
        currentStep={tourStep}
        onStepChange={handleTourStepChange}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
}
