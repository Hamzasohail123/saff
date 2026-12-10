"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { useHydrated } from "@/hooks/use-now";
import { cn } from "@/lib/utils";

export interface CelebrationProps {
  open: boolean;
  points: number;
  /** Prayer name shown in the headline, e.g. "Fajr". */
  prayer: string;
  /** Replaces the default headline "+10 · Fajr in jama'ah 🌙". */
  headline?: string;
  subline?: string;
  onClose?: () => void;
  /** Render in place instead of as a full-screen overlay (gallery, success pages). */
  inline?: boolean;
  className?: string;
}

const COLORS = ["#FACC15", "#FDE68A", "#10B981", "#F9A8D4", "#F8FAFC"];
const PARTICLES = Array.from({ length: 26 }, (_, i) => {
  // Deterministic spread so server and client agree and renders stay pure
  const angle = (i / 26) * Math.PI * 2 + ((i * 37) % 10) / 20;
  const dist = 110 + ((i * 53) % 90);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.9 - 30,
    rotate: ((i * 71) % 180) - 90,
    size: 12 + ((i * 29) % 14),
    color: COLORS[i % COLORS.length],
    kind: i % 3 === 0 ? "moon" : "star",
    delay: ((i * 13) % 10) / 60,
  } as const;
});

/** Stars and crescents burst, haptic buzz, and "+10 · Fajr in jama'ah 🌙". */
export function Celebration({ open, points, prayer, headline, subline, onClose, inline = false, className }: CelebrationProps) {
  const reduce = useReducedMotion();
  // Particles are client-only: the reduced-motion preference is unknown on the server
  const hydrated = useHydrated();
  const text = headline ?? `+${points} · ${prayer} in jama'ah 🌙`;

  useEffect(() => {
    if (open && !inline) navigator.vibrate?.([30, 40, 30]);
  }, [open, inline]);

  const content = (
    <div className={cn("relative grid place-items-center", inline ? "h-64" : "h-full")}>
      {hydrated &&
        !reduce &&
        PARTICLES.map((p, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.3, rotate: 0 }}
            animate={{ x: p.x, y: p.y, opacity: [0, 1, 1, 0], scale: 1, rotate: p.rotate }}
            transition={{ duration: 1.6, delay: p.delay, ease: [0.22, 1, 0.36, 1] }}
          >
            {p.kind === "star" ? <Star size={p.size} color={p.color} /> : <Crescent size={p.size + 4} color={p.color} />}
          </motion.span>
        ))}
      <motion.div
        role="status"
        aria-live="polite"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 18 }}
        className="glass relative flex flex-col items-center gap-2 rounded-[28px] px-7 py-6 text-center shadow-[0_0_0_1px_rgb(250_204_21/0.35),0_20px_60px_-10px_rgb(250_204_21/0.45)]"
      >
        <Crescent size={40} color="#FACC15" />
        <p className={cn("font-heading font-extrabold text-balance text-foreground", inline ? "text-xl" : "text-2xl")}>{text}</p>
        {subline && <p className="text-base text-muted-foreground">{subline}</p>}
      </motion.div>
    </div>
  );

  if (inline) {
    return open ? <div className={cn("overflow-hidden", className)}>{content}</div> : null;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={cn("fixed inset-0 z-50 bg-midnight/70 backdrop-blur-sm", className)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          {content}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),24px)] mx-auto min-h-12 w-40 rounded-full bg-primary font-semibold text-primary-foreground"
            >
              Back in the row 💪
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Star({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill={color} />
    </svg>
  );
}

export function Crescent({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M15.5 2.5A10 10 0 1 0 21.5 17 8 8 0 1 1 15.5 2.5z" fill={color} />
    </svg>
  );
}
