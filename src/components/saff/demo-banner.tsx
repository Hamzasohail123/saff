import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shown to every demo account so nobody mistakes seeded data for real people. */
export function DemoBanner({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-center justify-center gap-2 rounded-full bg-gold-fill px-4 py-1.5 text-xs font-semibold text-midnight shadow-[0_6px_20px_-8px_rgb(250_204_21/0.8)]",
        className,
      )}
    >
      <Sparkles className="size-3.5" aria-hidden />
      Demo data · everything here is made up
    </div>
  );
}
