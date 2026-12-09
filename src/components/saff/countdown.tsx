"use client";

import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";

export interface CountdownProps {
  /** When the countdown ends (e.g. next iqamah). */
  target: Date | string | number;
  /** Small label above the digits, e.g. "Isha iqamah in". */
  label?: string;
  /** Shown once the target has passed. */
  doneText?: string;
  size?: "sm" | "lg";
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatCountdown(ms: number): { h: string; m: string; s: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { h: pad(Math.floor(total / 3600)), m: pad(Math.floor((total % 3600) / 60)), s: pad(total % 60) };
}

/** Ticking countdown with tabular numerals. Renders a stable placeholder until hydrated. */
export function Countdown({ target, label, doneText = "It's time", size = "lg", className }: CountdownProps) {
  const now = useNow(1000);
  const targetMs = new Date(target).getTime();
  const remaining = now === null ? null : targetMs - now;
  const parts = remaining === null ? { h: "--", m: "--", s: "--" } : formatCountdown(remaining);
  const done = remaining !== null && remaining <= 0;

  return (
    <div className={cn("flex flex-col", className)}>
      {label && <span className="text-xs font-semibold tracking-wide text-[inherit] uppercase opacity-90">{label}</span>}
      {done ? (
        <span className={cn("font-heading font-extrabold", size === "lg" ? "text-4xl" : "text-xl")}>{doneText}</span>
      ) : (
        <time
          dateTime={Number.isNaN(targetMs) ? undefined : new Date(targetMs).toISOString()}
          aria-label={remaining === null ? undefined : `${Number(parts.h)} hours ${Number(parts.m)} minutes left`}
          className={cn("flex items-baseline gap-1 font-heading font-extrabold tabular-nums", size === "lg" ? "text-5xl" : "text-xl")}
        >
          <span>{parts.h}</span>
          <span className="opacity-60">:</span>
          <span>{parts.m}</span>
          <span className="opacity-60">:</span>
          <span>{parts.s}</span>
        </time>
      )}
    </div>
  );
}
