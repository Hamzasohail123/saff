"use client";

import { Check, FlaskConical, ScanLine, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/saff/avatar";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { demoScanToken, removeCheckIn, rollCall, setDemoWindow } from "@/server/actions/checkin";

interface Person {
  id: string;
  name: string;
  avatarSeed: string;
}

/** Leader taps a name off the live list (soft remove). */
export function RemoveButton({ checkInId, name }: { checkInId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={`Remove ${name} from this check-in`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await removeCheckIn(checkInId);
          if (!res.ok) toast.error(res.error ?? "Couldn't remove that");
          else toast(`${name.split(" ")[0]} is off the list. Roll call can add him back.`);
        })
      }
      className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <X className="size-5" aria-hidden />
    </button>
  );
}

/** Roll call: tick who's standing in the row, then save. Already-present names stay ticked. */
export function RollCall({ slotId, members, present, enabled }: { slotId: string; members: Person[]; present: string[]; enabled: boolean }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const here = new Set(present);
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      <ul className="glass divide-y divide-border overflow-hidden rounded-3xl" aria-label="Roll call">
        {members.map((m) => {
          const already = here.has(m.id);
          const on = already || picked.has(m.id);
          return (
            <li key={m.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-disabled={already || !enabled}
                onClick={() => !already && enabled && toggle(m.id)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none transition-colors focus-visible:bg-foreground/5",
                  !already && enabled && "hover:bg-foreground/5 active:bg-foreground/10",
                )}
              >
                <Avatar seed={m.avatarSeed} name="" size="sm" />
                <span className="min-w-0 flex-1 truncate font-semibold">{m.name}</span>
                {already && <span className="text-xs font-semibold text-emerald">In the row</span>}
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors",
                    on ? "border-emerald bg-emerald text-primary-foreground" : "border-input",
                    already && "opacity-60",
                  )}
                >
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={!enabled || picked.size === 0 || pending}
        onClick={() =>
          start(async () => {
            const res = await rollCall(slotId, [...picked]);
            if (!res.ok) return void toast.error(res.error ?? "Couldn't save the roll call");
            setPicked(new Set());
            toast.success(`${res.added} marked present 🙌`);
          })
        }
        className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        <Check className="size-5" strokeWidth={3} aria-hidden />
        {picked.size > 0 ? `Mark ${picked.size} present` : "Tick who's here"}
      </button>
    </div>
  );
}

/** Demo squads only: force the current/next window open for 20 minutes. */
export function DemoWindowSwitch({ on, prayer }: { on: boolean; prayer: string }) {
  const [checked, setChecked] = useOptimistic(on);
  const [, start] = useTransition();
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3">
      <FlaskConical className="size-5 shrink-0 text-gold" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Demo: open window now</span>
        <span className="block text-xs text-muted-foreground">Opens {prayer} check-in for 20 minutes, whatever the time. Demo squads only.</span>
      </span>
      <Switch
        checked={checked}
        aria-label="Demo: open window now"
        onCheckedChange={(next) =>
          start(async () => {
            setChecked(next);
            const res = await setDemoWindow(next);
            if (!res.ok) toast.error(res.error ?? "Couldn't change the demo window");
          })
        }
        className="data-[size=default]:h-7 data-[size=default]:w-12 [&_[data-slot=switch-thumb]]:size-6 [&_[data-slot=switch-thumb]]:data-checked:translate-x-5"
      />
    </label>
  );
}

/** Demo squads only: get a fresh code from the server and open it like a camera scan would. */
export function DemoScanButton({ enabled }: { enabled: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await demoScanToken();
          if (!res.ok) return void toast.error(res.error);
          router.push(`/c?t=${encodeURIComponent(res.token)}`);
        })
      }
      className={cn(
        "flex h-13 w-full items-center justify-center gap-2 rounded-full text-base font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-60",
        enabled
          ? "bg-gold-fill text-midnight shadow-[0_12px_32px_-12px_rgb(250_204_21/0.8)]"
          : "border border-dashed border-gold/60 text-foreground",
      )}
    >
      <ScanLine className="size-5" aria-hidden />
      Demo: scan the leader&apos;s code
    </button>
  );
}
