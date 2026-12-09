"use client";

import { Check, Minus, Plus, Search, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/saff/avatar";
import { Switch } from "@/components/ui/switch";
import { KIND_LABELS, MEAL_LABELS, MILESTONE_OPTIONS } from "@/lib/rewards";
import { cn } from "@/lib/utils";
import { createPledge, searchSquads, type SquadHit } from "@/server/actions/pledge";

type Kind = keyof typeof KIND_LABELS;
type Meal = keyof typeof MEAL_LABELS;
type Trigger = "MILESTONE" | "SQUAD_NIGHT" | "EID";

interface Child {
  id: string;
  name: string;
  avatarSeed: string;
  squadIds: string[];
}

const PLACEHOLDER: Record<Kind, string> = {
  EIDI: "£10 Eidi for every brother who makes it",
  MEAL: "Suhoor platters for the whole squad",
  ITEM: "A new prayer cap and miswak",
};

const TRIGGERS: { value: Trigger; label: string; hint: string }[] = [
  { value: "MILESTONE", label: "Milestone", hint: "Days in jama'ah" },
  { value: "SQUAD_NIGHT", label: "Squad night", hint: "A headcount on one night" },
  { value: "EID", label: "Eid", hint: "Half the challenge or more" },
];

function addDays(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function PledgeForm({
  role,
  suggestions,
  family,
  today,
}: {
  role: "ANSAR" | "PARTNER" | "PARENT";
  suggestions: SquadHit[];
  family: Child[];
  today: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SquadHit[]>(suggestions);
  const [searched, setSearched] = useState(false);
  const [squad, setSquad] = useState<SquadHit | null>(suggestions.length === 1 ? suggestions[0] : null);
  const [kind, setKind] = useState<Kind>(role === "PARTNER" ? "MEAL" : role === "PARENT" ? "ITEM" : "EIDI");
  const [meal, setMeal] = useState<Meal | null>(role === "PARTNER" ? "SUHOOR" : null);
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState<Trigger>(role === "PARTNER" ? "SQUAD_NIGHT" : "MILESTONE");
  const [days, setDays] = useState<number>(30);
  const [night, setNight] = useState(addDays(today, 3));
  const [count, setCount] = useState(8);
  const [anonymous, setAnonymous] = useState(false);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [pending, start] = useTransition();

  const kids = squad ? family.filter((c) => c.squadIds.includes(squad.id)) : [];
  const ready = !!squad && description.trim().length >= 3 && (kind !== "MEAL" || !!meal);

  const find = () =>
    startSearch(async () => {
      setHits(await searchSquads(query));
      setSearched(true);
    });

  const submit = () =>
    start(async () => {
      if (!squad) return;
      const res = await createPledge({
        squadId: squad.id,
        kind,
        mealType: kind === "MEAL" ? (meal ?? undefined) : undefined,
        description,
        trigger,
        milestoneDays: trigger === "MILESTONE" ? days : undefined,
        targetDate: trigger === "SQUAD_NIGHT" ? night : undefined,
        targetCount: trigger === "SQUAD_NIGHT" ? count : undefined,
        recipientUserId: recipient && kids.some((k) => k.id === recipient) ? recipient : undefined,
        anonymous,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.push("/rewards");
    });

  const chip = (on: boolean) =>
    cn(
      "min-h-11 rounded-full border px-4 text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
      on ? "border-transparent bg-gradient-to-b from-emerald-400 to-emerald-deep text-midnight" : "border-input bg-background/60 text-foreground",
    );

  return (
    <div className="space-y-4">
      <Step n={1} title="Which squad?">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            find();
          }}
        >
          <label className="sr-only" htmlFor="squad-q">
            Squad name or code
          </label>
          <input
            id="squad-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Squad name or 6-letter code"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-2xl border border-input bg-background/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <button
            type="submit"
            disabled={query.trim().length < 2 || searching}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-foreground/8 px-4 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <Search className="size-4" aria-hidden />
            Find
          </button>
        </form>
        {hits.length > 0 ? (
          <div className="space-y-2" role="radiogroup" aria-label="Squad">
            {hits.map((s) => {
              const on = squad?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setSquad(s)}
                  className={cn(
                    "flex min-h-15 w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    on ? "border-emerald bg-emerald/12" : "border-input bg-background/50",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald/12 text-emerald" aria-hidden>
                    <UsersRound className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-semibold">{s.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {s.masjidName} · {s.city} · {s.members} in the row
                    </span>
                  </span>
                  {on && <Check className="size-5 shrink-0 text-emerald" strokeWidth={3} aria-hidden />}
                </button>
              );
            })}
          </div>
        ) : (
          searched && <p className="text-sm text-muted-foreground">No squad by that name or code. Ask the leader for the code.</p>
        )}
      </Step>

      <Step n={2} title="What are you giving?">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Kind">
          {(Object.keys(KIND_LABELS) as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "flex min-h-18 flex-col items-center justify-center gap-1 rounded-2xl border text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                kind === k ? "border-gold bg-gold/12" : "border-input bg-background/50",
              )}
            >
              <span className="text-2xl" aria-hidden>
                {KIND_LABELS[k].emoji}
              </span>
              {KIND_LABELS[k].label}
            </button>
          ))}
        </div>
        {kind === "MEAL" && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Meal">
            {(Object.keys(MEAL_LABELS) as Meal[]).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={meal === m} onClick={() => setMeal(m)} className={chip(meal === m)}>
                {MEAL_LABELS[m]}
              </button>
            ))}
          </div>
        )}
        <label className="block space-y-2">
          <span className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Describe it</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={120}
            placeholder={PLACEHOLDER[kind]}
            className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
      </Step>

      <Step n={3} title="When is it earned?">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="When">
          {TRIGGERS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={trigger === t.value}
              onClick={() => setTrigger(t.value)}
              className={cn(
                "flex min-h-18 flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 text-center outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                trigger === t.value ? "border-emerald bg-emerald/12" : "border-input bg-background/50",
              )}
            >
              <span className="text-sm font-bold">{t.label}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">{t.hint}</span>
            </button>
          ))}
        </div>
        {trigger === "MILESTONE" && (
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Days in jama'ah">
            {MILESTONE_OPTIONS.map((d) => (
              <button key={d} type="button" role="radio" aria-checked={days === d} aria-label={`${d} days`} onClick={() => setDays(d)} className={chip(days === d)}>
                {d} days
              </button>
            ))}
          </div>
        )}
        {trigger === "SQUAD_NIGHT" && (
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <label className="block space-y-2">
              <span className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Which night</span>
              <input
                type="date"
                value={night}
                min={today}
                onChange={(e) => setNight(e.target.value)}
                className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
            <div className="space-y-2">
              <span className="block text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase" id="count-label">
                In the row
              </span>
              <div className="flex h-12 items-center gap-1 rounded-2xl border border-input bg-background/60 px-1" role="group" aria-labelledby="count-label">
                <button type="button" aria-label="Fewer" onClick={() => setCount((c) => Math.max(2, c - 1))} className="grid size-10 place-items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Minus className="size-4" aria-hidden />
                </button>
                <output className="w-8 text-center font-heading text-lg font-extrabold tabular-nums" aria-live="polite" data-testid="target-count">
                  {count}
                </output>
                <button type="button" aria-label="More" onClick={() => setCount((c) => Math.min(100, c + 1))} className="grid size-10 place-items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        )}
        {trigger === "EID" && <p className="text-sm text-muted-foreground">Everyone who made at least half of the challenge days gets it on Eid.</p>}
      </Step>

      {role === "PARENT" && kids.length > 0 && (
        <Step n={4} title="Just for your child? (optional)">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="For">
            <button type="button" role="radio" aria-checked={recipient === null} onClick={() => setRecipient(null)} className={chip(recipient === null)}>
              The whole squad
            </button>
            {kids.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={recipient === k.id}
                onClick={() => setRecipient(k.id)}
                className={cn(chip(recipient === k.id), "inline-flex items-center gap-2 pl-1.5")}
              >
                <Avatar seed={k.avatarSeed} name="" size="xs" />
                {k.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </Step>
      )}

      <label className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Stay anonymous</span>
          <span className="block text-sm text-muted-foreground">The squad sees “A generous elder”</span>
        </span>
        <Switch checked={anonymous} onCheckedChange={setAnonymous} aria-label="Stay anonymous" />
      </label>

      <button
        type="button"
        disabled={!ready || pending}
        onClick={submit}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-gold-fill to-amber-500 text-base font-bold text-midnight shadow-[0_14px_36px_-14px_rgb(250_204_21/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        <Check className="size-5" strokeWidth={3} aria-hidden />
        {squad ? `Pledge to ${squad.name}` : "Pick a squad first"}
      </button>
      <p className="px-2 text-center text-xs text-muted-foreground">No payments in the app. You hand the reward to the leader, he hands it out.</p>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="glass space-y-3 rounded-3xl p-4" aria-label={title}>
      <h2 className="flex items-center gap-2 font-heading text-base font-bold">
        <span className="grid size-7 place-items-center rounded-full bg-emerald text-xs font-extrabold text-primary-foreground tabular-nums" aria-hidden>
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
