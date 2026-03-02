"use client";

import { useEffect, useRef } from "react";

const CELEBRATION_EVENT = "student:celebration";
const COOLDOWN_MS = 800;

type ConfettiModule = typeof import("canvas-confetti");
type ConfettiLauncher = ReturnType<ConfettiModule["default"]["create"]>;

export function triggerStudentCelebration() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CELEBRATION_EVENT));
}

export default function CelebrationLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const launcherRef = useRef<ConfettiLauncher | null>(null);
  const ribbonShapeRef = useRef<any>(null);
  const timersRef = useRef<number[]>([]);
  const lastFireRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;

    const setup = async () => {
      const mod = await import("canvas-confetti");
      if (disposed) return;

      const confetti = mod.default;
      launcherRef.current = confetti.create(canvas, { resize: true, useWorker: true });
      ribbonShapeRef.current = confetti.shapeFromPath({
        path: "M0 0 L34 0 L34 6 L0 6 Z",
      });
    };

    const spawn = () => {
      const now = Date.now();
      if (now - lastFireRef.current < COOLDOWN_MS) return;
      lastFireRef.current = now;

      const launcher = launcherRef.current;
      if (!launcher) return;

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const isMobile = window.innerWidth < 768;
      const confettiPerSide = reduceMotion ? 14 : isMobile ? 18 : 24;
      const ribbonPerSide = reduceMotion ? 4 : isMobile ? 6 : 8;
      const colors = ["#16a34a", "#0ea5e9", "#f59e0b", "#ef4444", "#8b5cf6"];

      const fireSide = (originX: number, angle: number, drift: number) => {
        launcher({
          origin: { x: originX, y: 0.96 },
          angle,
          particleCount: confettiPerSide,
          spread: reduceMotion ? 34 : 46,
          startVelocity: reduceMotion ? 22 : 28,
          gravity: 0.92,
          drift,
          scalar: 0.78,
          ticks: reduceMotion ? 90 : 130,
          decay: 0.93,
          colors,
          shapes: ["square", "circle"],
          disableForReducedMotion: true,
        });

        launcher({
          origin: { x: originX, y: 0.96 },
          angle,
          particleCount: ribbonPerSide,
          spread: reduceMotion ? 24 : 32,
          startVelocity: reduceMotion ? 18 : 24,
          gravity: 0.9,
          drift,
          scalar: 0.95,
          ticks: reduceMotion ? 100 : 145,
          decay: 0.92,
          flat: true,
          colors,
          shapes: ribbonShapeRef.current ? [ribbonShapeRef.current] : ["square"],
          disableForReducedMotion: true,
        });
      };

      fireSide(0.02, 58, 0.2);
      fireSide(0.98, 122, -0.2);

      const timer = window.setTimeout(() => {
        if (disposed || !launcherRef.current) return;
        fireSide(0.02, 62, 0.24);
        fireSide(0.98, 118, -0.24);
      }, reduceMotion ? 120 : 160);
      timersRef.current.push(timer);
    };

    setup();
    window.addEventListener(CELEBRATION_EVENT, spawn as EventListener);

    return () => {
      disposed = true;
      window.removeEventListener(CELEBRATION_EVENT, spawn as EventListener);
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
      launcherRef.current?.reset();
      launcherRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        display: "block",
        pointerEvents: "none",
        zIndex: 1200,
      }}
    />
  );
}
