"use client";

import { Ban, Car, Check, Home, ShieldCheck, Undo2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/saff/avatar";
import type { RideAction } from "@/lib/rides";
import { cn } from "@/lib/utils";
import { demoSimulateScan, requestRide, rideAction, setBlocked } from "@/server/actions/rides";

type Result = { ok: true; message: string } | { ok: false; error: string };

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message);
        after?.();
      } else toast.error(res.error);
    });
  return [pending, run] as const;
}

const ICONS: Partial<Record<RideAction, typeof Car>> = { offer: Car, approve: Check, decline: X, cancel: Undo2, pickUp: Car, dropHome: Home };

export function RideButton({ rideId, action, label, tone = "primary" }: { rideId: string; action: RideAction; label: string; tone?: "primary" | "quiet" }) {
  const [pending, run] = useRun();
  const Icon = ICONS[action] ?? Check;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => rideAction(rideId, action))}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:opacity-50",
        tone === "primary" ? "bg-emerald text-primary-foreground" : "border border-input text-foreground",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </button>
  );
}

export interface RequestOption {
  childId: string;
  childName: string;
  avatarSeed: string;
  slots: { id: string; prayer: string; when: string }[];
}

/** Pick a child, pick one of their squad's coming prayers, ask. */
export function RequestRide({ options }: { options: RequestOption[] }) {
  const [childId, setChildId] = useState(options[0]?.childId ?? "");
  const child = options.find((o) => o.childId === childId) ?? options[0];
  const [slotId, setSlotId] = useState<string | null>(null);
  const [pending, run] = useRun();
  const slot = child?.slots.find((s) => s.id === slotId) ?? null;
  if (!child) return null;
  return (
    <div className="space-y-3">
      {options.length > 1 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Child">
          {options.map((o) => (
            <button
              key={o.childId}
              type="button"
              role="radio"
              aria-checked={o.childId === child.childId}
              onClick={() => {
                setChildId(o.childId);
                setSlotId(null);
              }}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border py-1 pr-4 pl-1.5 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                o.childId === child.childId ? "border-emerald bg-emerald/12" : "border-input bg-background/50",
              )}
            >
              <Avatar seed={o.avatarSeed} name="" size="xs" />
              {o.childName}
            </button>
          ))}
        </div>
      )}
      {child.slots.length === 0 ? (
        <p className="text-sm text-muted-foreground">No more prayers on {child.childName}&apos;s schedule today or tomorrow.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Prayer">
          {child.slots.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={slotId === s.id}
              data-slot-id={s.id}
              onClick={() => setSlotId(s.id)}
              className={cn(
                "min-h-14 rounded-2xl border px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                slotId === s.id ? "border-emerald bg-emerald/12" : "border-input bg-background/50",
              )}
            >
              <span className="block font-heading text-base leading-tight font-bold">{s.prayer}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{s.when}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={!slot || pending}
        onClick={() => slot && run(() => requestRide(child.childId, slot.id), () => setSlotId(null))}
        className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        <Car className="size-5" aria-hidden />
        {slot ? `Ask for a ride for ${child.childName}` : "Pick a prayer"}
      </button>
    </div>
  );
}

export function BlockButton({ otherId, name, blocked, canUnblock }: { otherId: string; name: string; blocked: boolean; canUnblock: boolean }) {
  const [pending, run] = useRun();
  if (blocked && !canUnblock) return <span className="text-xs font-semibold text-muted-foreground">Blocked</span>;
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={blocked ? `Unblock ${name}` : `Block ${name}`}
      onClick={() => run(() => setBlocked(otherId, !blocked))}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-input px-3.5 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <Ban className="size-4" aria-hidden />
      {blocked ? "Unblock" : "Block"}
    </button>
  );
}

export function DemoScanButton({ otherId, name }: { otherId: string; name: string }) {
  const [pending, run] = useRun();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => demoSimulateScan(otherId))}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gold/60 bg-gold/10 px-4 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50"
    >
      <ShieldCheck className="size-4 text-gold" aria-hidden />
      Demo: simulate in-person scan with {name}
    </button>
  );
}
