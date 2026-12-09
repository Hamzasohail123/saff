import { cn } from "@/lib/utils";

export interface PointsPillProps {
  points: number;
  /** "delta" renders "+10", "total" renders "120 pts". */
  variant?: "delta" | "total";
  tone?: "emerald" | "gold";
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

export function PointsPill({ points, variant = "total", tone = "emerald", label, size = "md", className }: PointsPillProps) {
  const text = variant === "delta" ? `${points >= 0 ? "+" : ""}${points}` : `${points.toLocaleString("en-GB")} pts`;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold tabular-nums",
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
        tone === "emerald"
          ? "bg-emerald/10 text-emerald ring-1 ring-emerald/30"
          : // Tinted gold is not AA on white, so light mode uses a solid lantern-gold pill
            "bg-gold/15 text-gold ring-1 ring-gold/35 light:bg-gold-fill light:text-midnight light:ring-gold-fill",
        className,
      )}
    >
      {text}
      {label && <span className="font-medium opacity-90">· {label}</span>}
    </span>
  );
}
