"use client";

import { Check, ChevronRight, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/saff/avatar";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { BONUS_CATEGORIES, BONUS_VALUES } from "@/lib/points";
import { cn } from "@/lib/utils";
import { awardBonus, excuseMember } from "@/server/actions/bonus";
import { confirmForfeit } from "@/server/actions/forfeit";

type Category = keyof typeof BONUS_CATEGORIES;

export interface BonusMember {
  id: string;
  name: string;
  avatarSeed: string;
  bonusToday: number;
  excusedToday: boolean;
}

/** Tap a name → category → 2/4/6/8/10 → optional note. Or excuse privately. */
export function BonusRoster({ members, cap, bonusEnabled }: { members: BonusMember[]; cap: number; bonusEnabled: boolean }) {
  const [open, setOpen] = useState<BonusMember | null>(null);
  return (
    <>
      <ul className="glass divide-y divide-border overflow-hidden rounded-3xl" aria-label={bonusEnabled ? "Award a bonus" : "Excuse a day"}>
        {members.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => setOpen(m)}
              className="flex min-h-15 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5 active:bg-foreground/10"
            >
              <Avatar seed={m.avatarSeed} name="" size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{m.name}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {bonusEnabled
                    ? `${m.excusedToday ? "Excused today · " : ""}${m.bonusToday > 0 ? `+${m.bonusToday} of ${cap} bonus today` : `Up to ${cap} bonus today`}`
                    : m.excusedToday
                      ? "Excused today"
                      : "In the row"}
                </span>
              </span>
              <span className="text-sm font-semibold text-emerald">{bonusEnabled ? "Award" : "Excuse"}</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Drawer open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DrawerContent className="mx-auto w-full max-w-[430px] rounded-t-[28px] border-border bg-surface">
          {open && <BonusSheet key={open.id} member={open} cap={cap} bonusEnabled={bonusEnabled} onDone={() => setOpen(null)} />}
        </DrawerContent>
      </Drawer>
    </>
  );
}

function BonusSheet({ member, cap, bonusEnabled, onDone }: { member: BonusMember; cap: number; bonusEnabled: boolean; onDone: () => void }) {
  // With bonus points switched off, the sheet is only the private excuse tool
  const [mode, setMode] = useState<"bonus" | "excuse">(bonusEnabled ? "bonus" : "excuse");
  const [category, setCategory] = useState<Category | null>(null);
  const [points, setPoints] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [day, setDay] = useState<"today" | "yesterday">("today");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const reduce = useReducedMotion();
  const first = member.name.split(" ")[0];
  const left = Math.max(0, cap - member.bonusToday);

  const submitBonus = () =>
    start(async () => {
      if (!category || !points) return;
      const res = await awardBonus({ userId: member.id, category, points, note: note || undefined });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      navigator.vibrate?.(20);
      onDone();
    });
  const submitExcuse = () =>
    start(async () => {
      const res = await excuseMember({ userId: member.id, day, reason });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      onDone();
    });

  const chip = (on: boolean) =>
    cn(
      "min-h-11 rounded-full border text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
      on ? "border-transparent bg-gradient-to-b from-emerald-400 to-emerald-deep text-midnight" : "border-input bg-background/60 text-foreground",
    );

  return (
    <div className="max-h-[80dvh] space-y-5 overflow-y-auto px-5 pt-3 pb-[max(env(safe-area-inset-bottom),20px)]">
      <div className="mx-auto h-1.5 w-12 rounded-full bg-foreground/20" aria-hidden />
      <div className="flex items-center gap-3">
        <Avatar seed={member.avatarSeed} name="" size="md" />
        <div className="min-w-0 flex-1">
          <DrawerTitle className="font-heading text-xl font-extrabold">{member.name}</DrawerTitle>
          {bonusEnabled && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {left > 0 ? `${left} of ${cap} bonus pts left today` : `Today's bonus cap reached (${cap} pts)`}
            </p>
          )}
        </div>
      </div>

      {bonusEnabled && (
        <div className="grid grid-cols-2 gap-2 rounded-full bg-foreground/6 p-1" role="radiogroup" aria-label="What are you doing?">
          {(
            [
              ["bonus", "Award bonus"],
              ["excuse", "Excuse privately"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "min-h-11 rounded-full text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === "bonus" ? (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">What for?</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Category">
              {(Object.keys(BONUS_CATEGORIES) as Category[]).map((c) => {
                const on = category === c;
                return (
                  <motion.button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setCategory(c)}
                    whileTap={reduce ? undefined : { scale: 0.96 }}
                    className={cn(
                      "flex min-h-14 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm leading-tight font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                      on ? "border-emerald bg-emerald/12 text-foreground" : "border-input bg-background/60",
                    )}
                  >
                    <span className="text-xl" aria-hidden>
                      {BONUS_CATEGORIES[c].emoji}
                    </span>
                    {BONUS_CATEGORIES[c].label}
                  </motion.button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">How many points?</legend>
            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Points">
              {BONUS_VALUES.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={points === v}
                  aria-label={`+${v}`}
                  onClick={() => setPoints(v)}
                  className={chip(points === v)}
                >
                  +{v}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-2">
            <span className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Note (optional)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder="Read Surah Al-Kahf after Asr"
              className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          <button
            type="button"
            disabled={!category || !points || pending}
            onClick={submitBonus}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
          >
            <Check className="size-5" strokeWidth={3} aria-hidden />
            {points ? `Award +${points} to ${first}` : "Pick a category and points"}
          </button>
        </>
      ) : (
        <>
          <p className="flex gap-2 rounded-2xl bg-foreground/6 p-3 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
            Ill, travelling, exams? An excused day doesn&apos;t break their streak. Only you see the reason.
          </p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Which day">
            {(["today", "yesterday"] as const).map((d) => (
              <button key={d} type="button" role="radio" aria-checked={day === d} onClick={() => setDay(d)} className={chip(day === d)}>
                {d === "today" ? "Today" : "Yesterday"}
              </button>
            ))}
          </div>
          <label className="block space-y-2">
            <span className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Reason (private)</span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={120}
              placeholder="Family trip"
              className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          <button
            type="button"
            disabled={reason.trim().length < 2 || pending}
            onClick={submitExcuse}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50"
          >
            Excuse {first} {day}
          </button>
        </>
      )}
    </div>
  );
}

export function ConfirmForfeitButton({ forfeitId, name }: { forfeitId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={`Confirm ${name}'s khidmah`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await confirmForfeit(forfeitId);
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald px-4 text-sm font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:opacity-50"
    >
      <Check className="size-4" strokeWidth={3} aria-hidden />
      Confirm
    </button>
  );
}
