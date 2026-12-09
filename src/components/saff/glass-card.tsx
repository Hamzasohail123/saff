import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export interface GlassCardProps extends ComponentProps<"div"> {
  /** Coloured edge glow for emphasis. */
  tone?: "default" | "emerald" | "gold" | "sky";
  /** Adds press feedback for tappable cards. */
  interactive?: boolean;
}

const TONES = {
  default: "",
  emerald: "shadow-[0_0_0_1px_rgb(16_185_129/0.35),0_12px_40px_-12px_rgb(16_185_129/0.45)]",
  gold: "shadow-[0_0_0_1px_rgb(250_204_21/0.35),0_12px_40px_-12px_rgb(250_204_21/0.4)]",
  sky: "shadow-[0_0_0_1px_color-mix(in_oklab,var(--sky-accent),transparent_55%),0_12px_40px_-12px_color-mix(in_oklab,var(--sky-accent),transparent_40%)]",
} as const;

export function GlassCard({ tone = "default", interactive = false, className, ...props }: GlassCardProps) {
  return (
    <div
      data-slot="glass-card"
      className={cn(
        "glass rounded-3xl p-5 text-foreground",
        TONES[tone],
        interactive && "transition-transform duration-150 active:scale-[0.98]",
        className,
      )}
      {...props}
    />
  );
}
