import { useId } from "react";
import { cn } from "@/lib/utils";

export const LANTERN_MAX_STREAK = 40;

export interface LanternStreakProps {
  /** Days in a row. Glow grows from 0 up to 40. */
  streak: number;
  size?: number;
  showLabel?: boolean;
  className?: string;
}

/** A fanoos lantern that glows brighter as the streak grows (instead of a fire emoji). */
export function LanternStreak({ streak, size = 96, showLabel = true, className }: LanternStreakProps) {
  const id = useId().replace(/:/g, "");
  const days = Math.max(0, Math.floor(streak));
  const t = Math.min(days, LANTERN_MAX_STREAK) / LANTERN_MAX_STREAK;
  const lit = days > 0;
  const glowR = 24 + 34 * t;
  const glowOpacity = lit ? 0.25 + 0.7 * t : 0;
  const paneOpacity = lit ? 0.18 + 0.4 * t : 0.08;

  return (
    <div className={cn("inline-flex flex-col items-center gap-1", className)}>
      <svg
        role="img"
        aria-label={`Streak: ${days} ${days === 1 ? "day" : "days"}`}
        width={size}
        height={size * (128 / 120)}
        viewBox="0 0 120 128"
        className="overflow-visible text-gold"
      >
        <defs>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="1" />
            <stop offset="45%" stopColor="#FACC15" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-flame`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="55%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>

        {/* Glow behind the lantern */}
        <circle cx="60" cy="72" r={glowR} fill={`url(#${id}-glow)`} opacity={glowOpacity} />

        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          {/* Hanging ring and finial */}
          <circle cx="60" cy="10" r="5" />
          <path d="M60 15v7" />
          {/* Dome */}
          <path d="M42 38c2-10 9-16 18-16s16 6 18 16z" fill="currentColor" fillOpacity="0.22" />
          {/* Top band */}
          <rect x="40" y="38" width="40" height="7" rx="2" fill="currentColor" fillOpacity="0.35" />
          {/* Body with glass panes */}
          <path d="M42 45h36l8 27-8 27H42l-8-27z" fill="#FACC15" fillOpacity={paneOpacity} />
          <path d="M52 45l-4 27 4 27M68 45l4 27-4 27M34 72h52" strokeWidth="1.6" opacity="0.7" />
          {/* Bottom band and base */}
          <rect x="40" y="99" width="40" height="7" rx="2" fill="currentColor" fillOpacity="0.35" />
          <path d="M48 106l12 12 12-12" fill="currentColor" fillOpacity="0.22" />
        </g>

        {/* Flame */}
        <g className={cn(lit && "animate-flicker")} style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
          <path
            d="M60 56c7 8 9 14 9 18a9 9 0 0 1-18 0c0-4 2-10 9-18z"
            fill={lit ? `url(#${id}-flame)` : "currentColor"}
            fillOpacity={lit ? 1 : 0.25}
          />
          {lit && <path d="M60 66c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z" fill="#FFFBEB" />}
        </g>
      </svg>
      {showLabel && (
        <p className="text-center text-base font-semibold tabular-nums">
          {lit ? (
            <>
              <span className="text-gold">{days}</span> day streak
            </>
          ) : (
            <span className="text-muted-foreground">Light it up tonight</span>
          )}
        </p>
      )}
    </div>
  );
}
