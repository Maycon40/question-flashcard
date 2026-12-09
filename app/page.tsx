export default function Home() {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-2xl flex-col items-center gap-6 px-8 py-24 text-center sm:items-start sm:text-left">
        <span className="rounded-full border border-black/10 px-3 py-1 font-mono text-xs uppercase tracking-wider text-zinc-600 dark:border-white/15 dark:text-zinc-400">
          Next.js + TypeScript + Tailwind CSS
        </span>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Question Flashcard
        </h1>
        <p className="max-w-lg text-lg leading-7 text-zinc-600 dark:text-zinc-400">
          Projeto base para o sistema de flashcards de questões. Edite{" "}
          <code className="rounded bg-black/[.06] px-1.5 py-0.5 font-mono text-[0.9em] dark:bg-white/[.08]">
            app/page.tsx
          </code>{" "}
          para começar a construir a aplicação.
        </p>
      </main>
    </div>
  );
}
