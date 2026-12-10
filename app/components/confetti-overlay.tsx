"use client";

import { memo, useSyncExternalStore } from "react";
import Confetti from "react-confetti";

const CONFETTI_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
  "#ef4444",
];

function subscribeViewport(callback: () => void) {
  window.addEventListener("resize", callback, { passive: true });
  return () => window.removeEventListener("resize", callback);
}

function getViewportSnapshot() {
  return `${window.innerWidth}x${window.innerHeight}`;
}

function getServerViewportSnapshot() {
  return "0x0";
}

function subscribeReducedMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getServerReducedMotionSnapshot() {
  return false;
}

interface ConfettiOverlayProps {
  burstId: number;
}

const ConfettiOverlay = memo(function ConfettiOverlay({
  burstId,
}: ConfettiOverlayProps) {
  const viewportKey = useSyncExternalStore(
    subscribeViewport,
    getViewportSnapshot,
    getServerViewportSnapshot,
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );

  if (prefersReducedMotion) return null;

  const [width, height] = viewportKey.split("x").map(Number);
  if (width <= 0 || height <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50" aria-hidden="true">
      <Confetti
        key={burstId}
        width={width}
        height={height}
        numberOfPieces={220}
        recycle={false}
        gravity={0.18}
        colors={CONFETTI_COLORS}
      />
    </div>
  );
});

export default ConfettiOverlay;
