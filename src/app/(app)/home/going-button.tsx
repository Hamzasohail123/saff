"use client";

import { Car, Check, Footprints } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { AvatarStack } from "@/components/saff/avatar";
import { cn } from "@/lib/utils";
import { setGoing } from "@/server/actions/going";

type Mode = "WALK" | "DRIVE";

export interface Goer {
  id: string;
  name: string;
  avatarSeed: string;
}

export interface GoingButtonProps {
  slotId: string;
  prayer: string;
  myMode: Mode | null;
  me: Goer;
  /** Everyone else who said they're going */
  others: Goer[];
  squadSize: number;
}

/** Split "I'm going" button (Walk / Drive) with optimistic count and who's coming. */
export function GoingButton({ slotId, prayer, myMode, me, others, squadSize }: GoingButtonProps) {
  const [pending, start] = useTransition();
  const [mode, setOptimisticMode] = useOptimistic(myMode);
  const [touched, setTouched] = useState(false);

  const choose = (next: Mode | null) => {
    setTouched(true);
    start(async () => {
      setOptimisticMode(next);
      navigator.vibrate?.(next ? 20 : 0);
      const res = await setGoing(slotId, next);
      if (!res.ok) toast.error(res.error ?? "Couldn't save that, try again");
    });
  };

  const goers = mode ? [me, ...others] : others;
  const count = goers.length;
  const copy = mode
    ? others.length === 0
      ? `You're the first one heading to ${prayer}. Save them a spot 🙌`
      : `You + ${others.length} heading to ${prayer}`
    : count === 0
      ? `Nobody's said yet. Be the first for ${prayer}?`
      : `Squad's ${count}/${squadSize} going, you coming?`;

  return (
    <div className="space-y-3">
      <p id={`going-${slotId}`} data-small-label className="px-1 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
        {mode ? "You're going" : "I'm going"}
      </p>
      <div role="group" aria-labelledby={`going-${slotId}`} className="grid grid-cols-2 gap-2">
        {(
          [
            ["WALK", "Walk", Footprints],
            ["DRIVE", "Drive", Car],
          ] as const
        ).map(([value, label, Icon]) => {
          const on = mode === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              aria-label={on ? `Going · ${label}` : `I'm going · ${label}`}
              disabled={pending && !on}
              onClick={() => choose(on ? null : value)}
              className={cn(
                "relative flex h-14 items-center justify-center gap-2 overflow-hidden rounded-2xl text-base font-bold outline-none transition-[transform,background-color,border-color] active:scale-[0.96] focus-visible:ring-3 focus-visible:ring-ring/50",
                on
                  ? "bg-gradient-to-b from-emerald-400 to-emerald-deep text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)]"
                  : "border border-input bg-background/60 text-foreground hover:border-emerald/60",
              )}
            >
              {/* Re-keyed on toggle so the label slides in; no animation on first paint */}
              <span key={on ? "on" : "off"} className={cn("flex items-center gap-2", touched && "animate-swap-in")}>
                {on ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <Icon className="size-5" aria-hidden />}
                {label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-10 items-center gap-3" aria-live="polite">
        {count > 0 && <AvatarStack people={goers.map((g) => ({ seed: g.avatarSeed, name: g.name }))} max={5} size="sm" />}
        <p className="text-base font-semibold" data-testid="going-copy">
          {copy}
        </p>
      </div>
      {mode && (
        <button
          type="button"
          onClick={() => choose(null)}
          className="min-h-12 rounded-full px-1 text-base font-semibold text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Can&apos;t make it after all
        </button>
      )}
      <span className="sr-only" data-testid="going-count">
        {count}
      </span>
    </div>
  );
}
