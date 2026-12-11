import Link from "next/link";
import { Navbar } from "@/app/components/navbar";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12 dark:border-slate-800 dark:bg-slate-900">
          <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Estudo com repetição espaçada
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-100">
            Organize suas questões e acelere sua revisão
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-300">
            Cadastre questões de múltipla escolha, pratique no modo simulado
            diário e acompanhe suas estatísticas de desempenho em um só lugar.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/cadastro"
              className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Criar conta gratuita
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Já tenho conta (Entrar)
            </Link>
          </div>
        </section>

        <section className="mt-10 grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Banco de Questões
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Crie, edite, importe e exporte suas questões com comentários e
              tópicos personalizados.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Simulado Inteligente
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Priorize automaticamente as questões que você errou ou precisa
              revisar hoje.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Dashboard e Estatísticas
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Acompanhe sua taxa de acerto, histórico diário e questões com mais
              erros.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
