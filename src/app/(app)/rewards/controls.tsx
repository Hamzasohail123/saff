"use client";

import { Check, Gift, HandHeart, X } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { decidePledge, markHandedOver, markPledgeGiven } from "@/server/actions/pledge";

type Result = { ok: true; message: string } | { ok: false; error: string };

function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  return [pending, run] as const;
}

const primary =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald px-4 text-sm font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:opacity-50";

/** Leader: approve or turn down a pledge. */
export function DecidePledgeButtons({ pledgeId, label }: { pledgeId: string; label: string }) {
  const [pending, run] = useAction();
  return (
    <div className="flex shrink-0 gap-2">
      <button
        type="button"
        aria-label={`Turn down ${label}`}
        disabled={pending}
        onClick={() => run(() => decidePledge(pledgeId, false))}
        className="grid size-11 place-items-center rounded-full border border-input text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <X className="size-5" aria-hidden />
      </button>
      <button type="button" aria-label={`Approve ${label}`} disabled={pending} onClick={() => run(() => decidePledge(pledgeId, true))} className={primary}>
        <Check className="size-4" strokeWidth={3} aria-hidden />
        Approve
      </button>
    </div>
  );
}

/** Giver: "Given" once the reward is handed to the leader on Eid. */
export function GivenButton({ pledgeId, className }: { pledgeId: string; className?: string }) {
  const [pending, run] = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => markPledgeGiven(pledgeId))}
      className={cn(
        "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-gold-fill to-amber-500 text-base font-bold text-midnight shadow-[0_12px_32px_-14px_rgb(250_204_21/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50",
        className,
      )}
    >
      <HandHeart className="size-5" aria-hidden />
      Given
    </button>
  );
}

/** Leader: tick off a reward handed to a member. */
export function HandOverButton({ fulfilmentId, name }: { fulfilmentId: string; name: string }) {
  const [pending, run] = useAction();
  return (
    <button type="button" aria-label={`Hand over to ${name}`} disabled={pending} onClick={() => run(() => markHandedOver(fulfilmentId))} className={primary}>
      <Gift className="size-4" aria-hidden />
      Hand over
    </button>
  );
}
