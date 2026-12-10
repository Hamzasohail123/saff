"use client";

import { Check, ChevronDown, Minus, Plus, Search, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/saff/avatar";
import { Switch } from "@/components/ui/switch";
import { ANONYMOUS_GIVER, MILESTONE_OPTIONS } from "@/lib/rewards";
import { cn } from "@/lib/utils";
import { createPledge, searchSquads, type SquadHit } from "@/server/actions/pledge";

/** The three gifts a Supporter can offer (SAFF_SIMPLIFY.md §1). They map onto the existing pledge schema. */
type Gift = "EIDI" | "IFTAR" | "SUHOOR";

const GIFTS: { value: Gift; emoji: string; label: string; hint: string; placeholder: string }[] = [
  { value: "EIDI", emoji: "💰", label: "Eidi", hint: "for youth who keep up the challenge", placeholder: "£10 Eidi for each of them" },
  { value: "IFTAR", emoji: "🌅", label: "Iftar", hint: "a meal for the squad", placeholder: "Iftar for the whole squad" },
  { value: "SUHOOR", emoji: "🌙", label: "Suhoor", hint: "a meal before Fajr", placeholder: "Suhoor platters for the squad" },
];

interface Child {
  id: string;
  name: string;
  avatarSeed: string;
  squadIds: string[];
}

function addDays(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "Offer a gift": pick a gift → which squad → describe it. Extra choices sit in a collapsed "More options". */
export function PledgeForm({
  role,
  suggestions,
  family,
  perChild,
  today,
}: {
  role: "ANSAR" | "PARTNER" | "PARENT";
  suggestions: SquadHit[];
  family: Child[];
  /** FEATURE_PARENT_ROLE: a parent may set a gift aside for their own child. */
  perChild: boolean;
  today: string;
}) {
  const router = useRouter();
  const [gift, setGift] = useState<Gift | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SquadHit[]>(suggestions);
  const [searched, setSearched] = useState(false);
  const [squad, setSquad] = useState<SquadHit | null>(suggestions.length === 1 ? suggestions[0] : null);
  const [description, setDescription] = useState("");
  // Eidi is earned on Eid unless a milestone is picked under More options
  const [milestone, setMilestone] = useState<number | null>(null);
  const [night, setNight] = useState(addDays(today, 3));
  const [count, setCount] = useState<number | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [pending, start] = useTransition();

  const meal = gift === "IFTAR" || gift === "SUHOOR";
  const headcount = count ?? Math.max(2, Math.min(8, squad?.members ?? 8));
  const kids = perChild && squad ? family.filter((c) => c.squadIds.includes(squad.id)) : [];
  const chosen = GIFTS.find((g) => g.value === gift);
  const ready = !!gift && !!squad && description.trim().length >= 3;

  const find = () =>
    startSearch(async () => {
      setHits(await searchSquads(query));
      setSearched(true);
    });

  const submit = () =>
    start(async () => {
      if (!squad || !gift) return;
      const res = await createPledge(
        meal
          ? {
              squadId: squad.id,
              kind: "MEAL",
              mealType: gift === "IFTAR" ? "IFTAR" : "SUHOOR",
              description,
              trigger: "SQUAD_NIGHT",
              targetDate: night,
              targetCount: headcount,
              recipientUserId: recipient && kids.some((k) => k.id === recipient) ? recipient : undefined,
              anonymous,
            }
          : {
              squadId: squad.id,
              kind: "EIDI",
              description,
              trigger: milestone ? "MILESTONE" : "EID",
              milestoneDays: milestone ?? undefined,
              recipientUserId: recipient && kids.some((k) => k.id === recipient) ? recipient : undefined,
              anonymous,
            },
      );
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.push("/rewards");
    });

  const chip = (on: boolean) =>
    cn(
      "min-h-12 rounded-full border px-4 text-base font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
      on ? "border-transparent bg-gradient-to-b from-emerald-400 to-emerald-deep text-midnight" : "border-input bg-background/60 text-foreground",
    );

  return (
    <div className="space-y-4">
      <Step n={1} title="Pick a gift">
        <div className="grid gap-2" role="radiogroup" aria-label="Gift">
          {GIFTS.map((g) => {
            const on = gift === g.value;
            return (
              <button
                key={g.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setGift(g.value)}
                className={cn(
                  "flex min-h-24 items-center gap-4 rounded-2xl border px-4 py-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  on ? "border-gold bg-gold/12" : "border-input bg-background/50",
                )}
              >
                <span className="text-4xl" aria-hidden>
                  {g.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-bold">{g.label}</span>
                  <span className="block text-base text-muted-foreground">{g.hint}</span>
                </span>
                {on && <Check className="size-6 shrink-0 text-gold" strokeWidth={3} aria-hidden />}
              </button>
            );
          })}
        </div>
      </Step>

      <Step n={2} title="Which squad?">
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
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-foreground/8 px-4 text-base font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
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
                    <span className="block truncate text-sm text-muted-foreground">
                      {s.members} in the squad · {s.masjidName}, {s.city}
                    </span>
                  </span>
                  {on && <Check className="size-5 shrink-0 text-emerald" strokeWidth={3} aria-hidden />}
                </button>
              );
            })}
          </div>
        ) : (
          searched && <p className="text-base text-muted-foreground">No squad by that name or code. Ask the leader for the code.</p>
        )}
      </Step>

      <Step n={3} title="Describe it">
        <label className="block space-y-2">
          <span className="block px-1 text-base font-semibold">What are you giving?</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={120}
            placeholder={chosen?.placeholder ?? "Pick a gift first"}
            className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        {meal && (
          <label className="block space-y-2">
            <span className="block px-1 text-base font-semibold">Which night</span>
            <input
              type="date"
              value={night}
              min={today}
              onChange={(e) => setNight(e.target.value)}
              className="h-12 w-full rounded-2xl border border-input bg-background/60 px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
        )}
        {gift && (
          <details className="group rounded-2xl border border-input bg-background/40" data-testid="more-options">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
              <span className="flex-1">More options</span>
              <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="space-y-3 border-t border-border p-4">
              {meal ? (
                <div className="space-y-2">
                  <span className="block text-base font-semibold" id="count-label">
                    Given if this many come that night
                  </span>
                  <div className="flex h-12 w-fit items-center gap-1 rounded-2xl border border-input bg-background/60 px-1" role="group" aria-labelledby="count-label">
                    <button
                      type="button"
                      aria-label="Fewer"
                      onClick={() => setCount(Math.max(2, headcount - 1))}
                      className="grid size-12 place-items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <Minus className="size-4" aria-hidden />
                    </button>
                    <output className="w-8 text-center font-heading text-lg font-extrabold tabular-nums" aria-live="polite" data-testid="target-count">
                      {headcount}
                    </output>
                    <button
                      type="button"
                      aria-label="More"
                      onClick={() => setCount(Math.min(100, headcount + 1))}
                      className="grid size-12 place-items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="block text-base font-semibold" id="when-label">
                    When is it earned?
                  </span>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="when-label">
                    <button type="button" role="radio" aria-checked={milestone === null} onClick={() => setMilestone(null)} className={chip(milestone === null)}>
                      On Eid
                    </button>
                    {MILESTONE_OPTIONS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        role="radio"
                        aria-checked={milestone === d}
                        aria-label={`${d} days`}
                        onClick={() => setMilestone(d)}
                        className={chip(milestone === d)}
                      >
                        {d} days
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </details>
        )}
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
          <span className="block text-base text-muted-foreground">The squad sees “{ANONYMOUS_GIVER}”</span>
        </span>
        <Switch checked={anonymous} onCheckedChange={setAnonymous} aria-label="Stay anonymous" />
      </label>

      <button
        type="button"
        disabled={!ready || pending}
        onClick={submit}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-gold-fill to-amber-500 text-lg font-bold text-midnight shadow-[0_14px_36px_-14px_rgb(250_204_21/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        <Check className="size-5" strokeWidth={3} aria-hidden />
        {!gift ? "Pick a gift first" : !squad ? "Pick a squad first" : "Offer gift"}
      </button>
      <p className="px-2 text-center text-base text-muted-foreground">No payments in the app. You hand the gift to the leader, who hands it out.</p>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="glass space-y-3 rounded-3xl p-4" aria-label={title}>
      <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
        <span className="grid size-7 place-items-center rounded-full bg-emerald text-xs font-extrabold text-primary-foreground tabular-nums" aria-hidden>
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
