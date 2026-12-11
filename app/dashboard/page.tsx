"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import FlashcardApp from "@/app/components/flashcard-app";
import { Navbar } from "@/app/components/navbar";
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
  const [activeTab, setActiveTab] = useState<"questions" | "stats">(
    "questions",
  );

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
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-600 sm:px-6">
          Carregando seu dashboard...
        </main>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar username={user.username} onLogout={handleLogout} />

      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("questions")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "questions"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            Questões e Cadastro
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("stats")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "stats"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            Estatísticas
          </button>
        </div>
      </div>

      {activeTab === "questions" ? <FlashcardApp /> : <StatsDashboard />}
    </div>
  );
}
