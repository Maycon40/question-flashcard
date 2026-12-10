"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  playCelebrationSound,
  stopCelebrationSound,
} from "@/app/lib/celebration-sound";

const ConfettiOverlay = dynamic(
  () => import("@/app/components/confetti-overlay"),
  { ssr: false },
);

const SOUND_BAR_SCALES = [0.55, 0.95, 0.7, 1, 0.65] as const;

export default function CelebrationPanel() {
  const [burstId, setBurstId] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const soundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleSoundIndicatorReset = useCallback(() => {
    if (soundTimerRef.current) {
      clearTimeout(soundTimerRef.current);
    }
    soundTimerRef.current = setTimeout(() => {
      setIsPlayingSound(false);
    }, 1250);
  }, []);

  const triggerSound = useCallback(async () => {
    const result = await playCelebrationSound();
    if (result === "played") {
      setAutoplayBlocked(false);
      setIsPlayingSound(true);
      scheduleSoundIndicatorReset();
      return true;
    }

    if (result === "blocked") {
      setAutoplayBlocked(true);
    }
    return false;
  }, [scheduleSoundIndicatorReset]);

  useEffect(() => {
    let cancelled = false;
    let unlockListenerAttached = false;

    const removeUnlockListeners = () => {
      if (!unlockListenerAttached) return;
      unlockListenerAttached = false;
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("click", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };

    const handleFirstInteraction = () => {
      removeUnlockListeners();
      if (!cancelled) {
        void triggerSound();
      }
    };

    void playCelebrationSound().then((result) => {
      if (cancelled) return;
      if (result === "played") {
        setAutoplayBlocked(false);
        setIsPlayingSound(true);
        scheduleSoundIndicatorReset();
      } else if (result === "blocked") {
        setAutoplayBlocked(true);
        unlockListenerAttached = true;
        window.addEventListener("pointerdown", handleFirstInteraction, {
          once: true,
          passive: true,
        });
        window.addEventListener("click", handleFirstInteraction, {
          once: true,
        });
        window.addEventListener("keydown", handleFirstInteraction, {
          once: true,
        });
      }
    });

    return () => {
      cancelled = true;
      removeUnlockListeners();
      stopCelebrationSound();
      if (soundTimerRef.current) {
        clearTimeout(soundTimerRef.current);
      }
    };
  }, [scheduleSoundIndicatorReset, triggerSound]);

  const handleCelebrateAgain = () => {
    setBurstId((prev) => prev + 1);
    if (soundEnabled) {
      void triggerSound();
    }
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        void triggerSound();
      } else {
        stopCelebrationSound();
        setIsPlayingSound(false);
        setAutoplayBlocked(false);
      }
      return next;
    });
  };

  return (
    <>
      <ConfettiOverlay burstId={burstId} />

      <div
        role="status"
        aria-live="polite"
        aria-label={
          isPlayingSound
            ? "Som de comemoração em reprodução"
            : "Indicador sonoro"
        }
        className="mt-6 flex h-8 items-end justify-center gap-1.5"
      >
        {SOUND_BAR_SCALES.map((scale, index) => (
          <span
            key={index}
            className={`w-1.5 rounded-full transition-all duration-300 ${
              isPlayingSound
                ? "animate-bounce bg-amber-500 dark:bg-amber-400"
                : "bg-zinc-300 dark:bg-zinc-700"
            }`}
            style={{
              height: isPlayingSound ? `${Math.round(scale * 28)}px` : "8px",
              animationDelay: `${index * 90}ms`,
            }}
          />
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleCelebrateAgain}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 text-sm font-medium text-white transition hover:bg-zinc-800 active:scale-[0.98] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <span aria-hidden="true">🎉</span>
          Comemorar novamente
        </button>

        <button
          type="button"
          onClick={handleToggleSound}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 active:scale-[0.98] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          <span aria-hidden="true">{soundEnabled ? "🔊" : "🔇"}</span>
          {soundEnabled ? "Som ativado" : "Som silenciado"}
        </button>
      </div>

      <div className="mt-4 flex min-h-12 items-center justify-center sm:min-h-8">
        {autoplayBlocked && soundEnabled ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Clique em qualquer lugar da página ou em &ldquo;Comemorar
            novamente&rdquo; para liberar o som de comemoração no navegador.
          </p>
        ) : null}
      </div>
    </>
  );
}
