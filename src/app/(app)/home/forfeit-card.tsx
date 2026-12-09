"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Lock } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { GlassCard } from "@/components/saff/glass-card";
import { FORFEITS, forfeitByTitle } from "@/lib/forfeits";
import { cn } from "@/lib/utils";
import { markForfeitDone, pickForfeit } from "@/server/actions/forfeit";

export type ForfeitCardData =
  | { kind: "pick"; slotId: string; prayer: string; when: string }
  | { kind: "active"; forfeitId: string; task: string; status: "PICKED" | "DONE_BY_MEMBER"; prayer: string; when: string; leader: string };

/** Private khidmah card: only the member sees it. Service, never shame. */
export function ForfeitCard({ data }: { data: ForfeitCardData }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const reduce = useReducedMotion();

  const header = (
    <p className="flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
      <Lock className="size-3.5" aria-hidden />
      Just you and your leader
    </p>
  );

  if (data.kind === "active") {
    const task = forfeitByTitle(data.task);
    return (
      <GlassCard tone="gold" className="space-y-3" data-testid="forfeit-card">
        {header}
        <div className="flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold/15 text-3xl" aria-hidden>
            {task?.emoji ?? "🤲"}
          </span>
          <div className="min-w-0">
            <p className="font-heading text-lg leading-tight font-bold">{data.task}</p>
            <p className="text-sm text-muted-foreground">
              Khidmah for {data.when} {data.prayer}. {task?.blurb}
            </p>
          </div>
        </div>
        {data.status === "PICKED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await markForfeitDone(data.forfeitId);
                if (res.ok) toast.success(res.message);
                else toast.error(res.error);
              })
            }
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-60"
          >
            <Check className="size-5" strokeWidth={3} aria-hidden />
            Done it
          </button>
        ) : (
          <p className="rounded-2xl bg-background/50 px-4 py-3 text-sm font-semibold" role="status">
            Sent. Waiting for {data.leader} to confirm 🙌
          </p>
        )}
      </GlassCard>
    );
  }

  return (
    <GlassCard tone="gold" className="space-y-4" data-testid="forfeit-card">
      {header}
      <div>
        <p className="font-heading text-xl font-bold">
          Missed {data.when} {data.prayer}? Pick a khidmah
        </p>
        <p className="text-sm text-muted-foreground">Happens to everyone. Serve the masjid once and you&apos;re square.</p>
      </div>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Khidmah tasks">
        {FORFEITS.map((f) => {
          const on = chosen === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChosen(f.id)}
              className={cn(
                "flex min-h-20 flex-col items-start gap-1 rounded-2xl border p-3 text-left outline-none transition-[transform,border-color,background-color] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
                on ? "border-gold bg-gold/12" : "border-input bg-background/60",
              )}
            >
              <span className="text-2xl" aria-hidden>
                {f.emoji}
              </span>
              <span className="text-sm leading-tight font-semibold">{f.title}</span>
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {chosen && (
          <motion.div
            key="go"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            className="space-y-3 overflow-hidden"
          >
            <p className="text-sm text-muted-foreground">{FORFEITS.find((f) => f.id === chosen)?.blurb}</p>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await pickForfeit(data.slotId, chosen);
                  if (res.ok) toast.success(res.message);
                  else toast.error(res.error);
                })
              }
              className="flex h-12 w-full items-center justify-center rounded-full bg-gold-fill font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-60"
            >
              I&apos;ll do it
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}
