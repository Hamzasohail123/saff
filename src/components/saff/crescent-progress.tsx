import { useId } from "react";
import { cn } from "@/lib/utils";

export interface CrescentProgressProps {
  day: number;
  total?: number;
  /** Defaults to "Day 12 of 30". */
  label?: string;
  size?: number;
  className?: string;
}

/**
 * Lit part of a waxing moon for fraction f (0 new, 1 full), r=40 centred at 50,50.
 * Right limb is a half circle; the terminator is a half ellipse with rx = r|1-2f|.
 */
export function moonPath(f: number, r = 40, c = 50): string {
  const k = Math.min(1, Math.max(0, f));
  const rx = r * Math.abs(1 - 2 * k);
  const sweep = k > 0.5 ? 1 : 0;
  return `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx.toFixed(2)} ${r} 0 0 ${sweep} ${c} ${c - r}Z`;
}

/** Ramadan progress: a crescent that fills from new moon to full over the challenge. */
export function CrescentProgress({ day, total = 30, label, size = 120, className }: CrescentProgressProps) {
  const id = useId().replace(/:/g, "");
  const d = Math.min(Math.max(0, Math.floor(day)), total);
  const f = total > 0 ? d / total : 0;
  const text = label ?? `Day ${d} of ${total}`;

  return (
    <div className={cn("inline-flex flex-col items-center gap-2", className)}>
      <svg role="img" aria-label={text} width={size} height={size} viewBox="0 0 100 100" className="overflow-visible">
        <defs>
          <radialGradient id={`${id}-lit`} cx="65%" cy="35%" r="80%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="60%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EAB308" />
          </radialGradient>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={2 + 5 * f} />
          </filter>
        </defs>
        {/* Dark side of the moon */}
        <circle cx="50" cy="50" r="40" className="fill-foreground/10 stroke-foreground/20" strokeWidth="1" />
        {d > 0 && (
          <>
            <path d={moonPath(f)} fill="#FACC15" opacity={0.25 + 0.45 * f} filter={`url(#${id}-glow)`} />
            <path d={moonPath(f)} fill={`url(#${id}-lit)`} />
          </>
        )}
      </svg>
      <p data-small-label className="text-sm font-semibold tabular-nums text-foreground">{text}</p>
    </div>
  );
}
