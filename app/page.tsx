"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/app/components/navbar";

export default function HomePage() {
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/user")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { username?: string } } | null) => {
        if (active && data?.user?.username) {
          setUsername(data.user.username);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar username={username} />

      <main className="mx-auto max-w-5xl space-y-12 px-4 py-16 sm:px-6">
        <section className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
          <span className="inline-block rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            Estudo com repetição espaçada
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-100">
            Organize suas questões e acelere sua revisão
          </h1>
          <p className="mt-4 max-w-2xl text-base text-zinc-600 sm:text-lg dark:text-zinc-300">
            Cadastre questões de múltipla escolha, pratique no modo simulado
            diário e acompanhe suas estatísticas de desempenho em um só lugar.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {username ? (
              <Link
                href="/dashboard"
                className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Ir para o Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/cadastro"
                  className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Criar conta gratuita
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  Já tenho conta (Entrar)
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Banco de Questões
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Crie, edite, importe e exporte suas questões com comentários e
              tópicos personalizados.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Simulado Inteligente
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Priorize automaticamente as questões que você errou ou precisa
              revisar hoje.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Dashboard e Estatísticas
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Acompanhe sua taxa de acerto, histórico diário e questões com mais
              erros.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
