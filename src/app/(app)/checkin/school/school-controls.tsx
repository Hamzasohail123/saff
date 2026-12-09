"use client";

import { Check, GraduationCap, X } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { decideSchoolCheckIn, requestSchoolCheckIn } from "@/server/actions/school";

/** Big Dhuhr/Asr button for the school prayer room request. */
export function SchoolRequestButton({ prayer, label, disabled, note }: { prayer: "DHUHR" | "ASR"; label: string; disabled: boolean; note: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          const res = await requestSchoolCheckIn(prayer);
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
      className={cn(
        "glass flex min-h-24 flex-col items-start justify-between gap-2 rounded-3xl p-4 text-left outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50",
        !disabled && "active:scale-[0.97]",
        disabled && "opacity-80",
      )}
    >
      <span className="grid size-10 place-items-center rounded-2xl bg-emerald/12 text-emerald" aria-hidden>
        <GraduationCap className="size-5" />
      </span>
      <span>
        <span className="block font-heading text-lg font-bold">{label}</span>
        <span className="block text-xs text-muted-foreground">{note}</span>
      </span>
    </button>
  );
}

/** MSA lead / leader: confirm or turn down a same-day request. */
export function DecideButtons({ requestId, name }: { requestId: string; name: string }) {
  const [pending, start] = useTransition();
  const decide = (approve: boolean) =>
    start(async () => {
      const res = await decideSchoolCheckIn(requestId, approve);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  return (
    <div className="flex shrink-0 gap-2">
      <button
        type="button"
        aria-label={`Not this time for ${name}`}
        disabled={pending}
        onClick={() => decide(false)}
        className="grid size-11 place-items-center rounded-full border border-input text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <X className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Confirm ${name}`}
        disabled={pending}
        onClick={() => decide(true)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-emerald px-4 text-sm font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:opacity-50"
      >
        <Check className="size-4" strokeWidth={3} aria-hidden />
        Confirm
      </button>
    </div>
  );
}
