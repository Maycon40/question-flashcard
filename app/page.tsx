import CelebrationPanel from "@/app/components/celebration-panel";

export default function Home() {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-amber-50/70 via-zinc-50 to-white px-6 py-16 dark:from-zinc-950 dark:via-black dark:to-zinc-950">
      <main className="relative z-10 flex w-full max-w-xl flex-col items-center rounded-3xl border border-zinc-200/80 bg-white/85 p-8 text-center shadow-xl shadow-zinc-900/5 backdrop-blur-md sm:p-12 dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-none">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-300/70 bg-amber-100/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          Em desenvolvimento
        </div>

        <div className="mb-4 text-5xl" aria-hidden="true">
          🚧
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl dark:text-zinc-50">
          Em Construção
        </h1>

        <p className="mt-4 max-w-md text-base leading-7 text-zinc-600 sm:text-lg dark:text-zinc-400">
          O{" "}
          <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
            Question Flashcard
          </strong>{" "}
          está sendo preparado com todo cuidado para turbinar seus estudos com
          flashcards de questões.
        </p>

        <CelebrationPanel />
      </main>
    </div>
  );
}
