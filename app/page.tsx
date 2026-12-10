import FlashcardApp from "@/app/components/flashcard-app";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 px-4 py-8 sm:px-6 lg:px-8 dark:bg-black">
      <header className="mx-auto mb-8 w-full max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Question Flashcard
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Cadastre questões, pratique no simulado diário e revise os conteúdos
          necessários.
        </p>
      </header>

      <main className="w-full flex-1">
        <FlashcardApp />
      </main>
    </div>
  );
}
