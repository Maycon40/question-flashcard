"use client";

import { useEffect, useState } from "react";

export interface TourStep {
  id: string;
  targetSelector: string;
  tab?: "questions" | "simulado" | "stats";
  title: string;
  description: string;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function DashboardTour({
  open,
  steps,
  currentStep,
  onStepChange,
  onClose,
}: {
  open: boolean;
  steps: TourStep[];
  currentStep: number;
  onStepChange: (nextStep: number) => void;
  onClose: () => void;
}) {
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const step = steps[currentStep];

  useEffect(() => {
    if (!open || !step) return;

    let rafId = 0;

    const updateRect = () => {
      const el = document.querySelector(step.targetSelector);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const el = document.querySelector(step.targetSelector);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    const timer = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(updateRect);
    }, 150);

    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);

    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight" && currentStep < steps.length - 1) {
        onStepChange(currentStep + 1);
      } else if (e.key === "ArrowLeft" && currentStep > 0) {
        onStepChange(currentStep - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, currentStep, steps.length, onClose, onStepChange]);

  if (!open || !step) return null;

  const isFirst = currentStep === 0;
  const isLast = currentStep === steps.length - 1;
  const padding = 8;

  const tooltipTop = rect
    ? rect.top + rect.height + padding + 14 + 220 < window.innerHeight
      ? rect.top + rect.height + padding + 14
      : Math.max(16, rect.top - padding - 210)
    : undefined;

  const tooltipLeft = rect
    ? Math.min(Math.max(16, rect.left), Math.max(16, window.innerWidth - 380))
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Tutorial: ${step.title}`}
    >
      {/* Fundo escuro com recorte em destaque quando há alvo visível */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-amber-400 transition-all duration-200"
          style={{
            top: Math.max(0, rect.top - padding),
            left: Math.max(0, rect.left - padding),
            width: rect.width + padding * 2,
            height: rect.height + padding * 2,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.65)",
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/65"
          onClick={onClose}
        />
      )}

      {/* Camada clicável para fechar ao clicar fora do card */}
      <div aria-hidden="true" className="fixed inset-0" onClick={onClose} />

      {/* Card explicativo */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed z-10 flex w-[min(360px,calc(100vw-32px))] flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
        style={
          tooltipTop !== undefined && tooltipLeft !== undefined
            ? { top: tooltipTop, left: tooltipLeft }
            : {
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
              }
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
            Passo {currentStep + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar tutorial"
            className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Fechar
          </button>
        </div>

        <div>
          <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            {step.title}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            {step.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onStepChange(currentStep - 1)}
            className="cursor-pointer rounded-xl border border-zinc-300 px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Anterior
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onClose();
              } else {
                onStepChange(currentStep + 1);
              }
            }}
            className="cursor-pointer rounded-xl bg-zinc-950 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isLast ? "Concluir" : "Próximo"}
          </button>
        </div>
      </div>
    </div>
  );
}
