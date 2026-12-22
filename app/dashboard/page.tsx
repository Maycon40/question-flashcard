"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import FlashcardApp from "@/app/components/flashcard-app";
import { Navbar } from "@/app/components/navbar";
import { LoadingSpinner } from "@/app/components/loading-spinner";
import { SimuladoApp } from "@/app/components/simulado-app";
import { StatsDashboard } from "@/app/components/stats-dashboard";

interface CurrentUser {
  id: number;
  username: string;
  features: string[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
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
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Painel de Estudos
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Gerencie suas questões, faça simulados e acompanhe seu desempenho.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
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
              onClick={() => setActiveTab("stats")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === "stats"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Estatísticas
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-2 shadow-sm sm:p-4 dark:border-zinc-800 dark:bg-zinc-900">
          {activeTab === "questions" ? (
            <FlashcardApp />
          ) : activeTab === "simulado" ? (
            <SimuladoApp />
          ) : (
            <StatsDashboard />
          )}
        </div>
      </div>
    </div>
  );
}
