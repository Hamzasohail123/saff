"use client";

import { Check, ChevronDown, Clock3, MapPin, Minus, MoonStar, Plus, Settings2, Sparkles, UsersRound } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { ChoicePill, Field, FormError } from "@/app/(auth)/auth-ui";
import { Switch } from "@/components/ui/switch";
import { CITY_PRESETS, DEFAULT_RAMADAN, mapsLink, METHOD_OPTIONS, SCHOOL_OPTIONS } from "@/lib/squad-options";
import { cn } from "@/lib/utils";
import type { SquadFormState } from "@/server/actions/squad";

type Daily = "FAJR" | "DHUHR" | "ASR" | "MAGHRIB" | "ISHA";
const DAILY: { value: Daily; label: string }[] = [
  { value: "FAJR", label: "Fajr" },
  { value: "DHUHR", label: "Dhuhr" },
  { value: "ASR", label: "Asr" },
  { value: "MAGHRIB", label: "Maghrib" },
  { value: "ISHA", label: "Isha" },
];

export interface SquadFormValues {
  name: string;
  masjidName: string;
  preset: string;
  city: string;
  country: string;
  latitude: string;
  longitude: string;
  meetPoint: string;
  method: string;
  asrSchool: string;
  offsets: Record<Daily, number>;
  weekday: Daily[];
  weekend: Daily[];
  challenge: boolean;
  challengeTitle: string;
  challengeStart: string;
  challengeEid: string;
  challengeTaraweeh: boolean;
}

const london = CITY_PRESETS[0];
export const NEW_SQUAD_DEFAULTS: SquadFormValues = {
  name: "",
  masjidName: "",
  preset: london.key,
  city: london.city,
  country: london.country,
  latitude: String(london.latitude),
  longitude: String(london.longitude),
  meetPoint: "",
  method: london.method,
  asrSchool: london.asrSchool,
  offsets: { FAJR: 20, DHUHR: 15, ASR: 10, MAGHRIB: 5, ISHA: 15 },
  weekday: ["FAJR", "MAGHRIB", "ISHA"],
  weekend: ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"],
  challenge: true,
  challengeTitle: DEFAULT_RAMADAN.title,
  challengeStart: DEFAULT_RAMADAN.startDate,
  challengeEid: DEFAULT_RAMADAN.eidDate,
  challengeTaraweeh: true,
};

/** The Advanced sections, in the order the server's `step` numbers them (1 = where, 2..5 below). */
const ADVANCED = [
  { step: 1, title: "City and masjid location", icon: MapPin },
  { step: 2, title: "Prayer times", icon: Clock3 },
  { step: 3, title: "Iqamah times", icon: Clock3 },
  { step: 4, title: "Which prayers count", icon: Check },
  { step: 5, title: "Ramadan challenge", icon: MoonStar },
] as const;

type Action = (prev: SquadFormState, formData: FormData) => Promise<SquadFormState>;

/**
 * Create or edit a squad. Only name, masjid and meeting point are on show; prayer times
 * are filled in with sensible defaults, and everything else sits in a collapsed "Advanced".
 * Every value lives in state and posts via hidden inputs.
 */
export function SquadForm({ mode, action, initial }: { mode: "create" | "edit"; action: Action; initial: SquadFormValues }) {
  const [v, setV] = useState<SquadFormValues>(initial);
  const [advanced, setAdvanced] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [state, formAction] = useActionState<SquadFormState, FormData>(async (prev, fd) => {
    const res = await action(prev, fd);
    // A problem in an Advanced field (anything but name, masjid and meeting point): open it
    const advancedError = Object.keys(res.fieldErrors ?? {}).some((k) => !["name", "masjidName", "meetPoint"].includes(k));
    if (advancedError || (res.step !== undefined && res.step > 1) || (res.step === 1 && !res.fieldErrors?.meetPoint)) setAdvanced(true);
    if (res.saved) toast.success("Saved. Today's times are updated.");
    return res;
  }, {});
  const fe = state.fieldErrors ?? {};
  const set = <K extends keyof SquadFormValues>(key: K, value: SquadFormValues[K]) => setV((s) => ({ ...s, [key]: value }));

  const check = (): string | null => {
    if (v.name.trim().length < 3 || v.masjidName.trim().length < 3) return "Add a squad name and the masjid (3+ letters each)";
    if (v.meetPoint.trim().length < 3) return "Add a meeting point";
    if (v.preset === "custom" && (!v.city.trim() || v.latitude === "" || v.longitude === "")) {
      setAdvanced(true);
      return "Add the city and the masjid's coordinates in Advanced";
    }
    if (v.weekday.length === 0 || v.weekend.length === 0) {
      setAdvanced(true);
      return "Pick at least one prayer for weekdays and weekends in Advanced";
    }
    return null;
  };

  const sections: Record<number, ReactNode> = {
    1: <CityStep key="where" v={v} setV={setV} set={set} fe={fe} />,
    2: <TimesStep key="times" v={v} set={set} />,
    3: <IqamahStep key="iqamah" v={v} set={set} fe={fe} />,
    4: <ScheduleStep key="schedule" v={v} set={set} fe={fe} />,
    5: <ChallengeStep key="challenge" v={v} set={set} fe={fe} />,
  };
  const cityName = v.preset === "custom" ? v.city || "your city" : v.city.replace(", MI", "");

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        const err = check();
        setLocalError(err);
        if (err) e.preventDefault();
      }}
      className="space-y-4"
      noValidate
    >
      <HiddenValues v={v} />

      <section aria-labelledby="squad-basics" className="glass space-y-5 rounded-3xl p-5">
        <h2 id="squad-basics" className="flex items-center gap-2 font-heading text-lg font-bold">
          <UsersRound className="size-5 text-emerald" aria-hidden />
          Your squad
        </h2>
        <NameStep v={v} set={set} fe={fe} />
        <MeetStep v={v} set={set} fe={fe} />
        <p className="flex items-start gap-2 rounded-2xl bg-emerald/10 px-4 py-3 text-base">
          <Clock3 className="mt-0.5 size-5 shrink-0 text-emerald" aria-hidden />
          <span>Prayer times for {cityName}, filled in for you. Change them in Advanced.</span>
        </p>
      </section>

      <details
        open={advanced}
        onToggle={(e) => setAdvanced((e.currentTarget as HTMLDetailsElement).open)}
        className="glass group overflow-hidden rounded-3xl"
        data-testid="advanced"
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 font-heading text-lg font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <Settings2 className="size-5 text-emerald" aria-hidden />
          <span className="flex-1">Advanced</span>
          <span className="text-sm font-semibold text-muted-foreground">City, times, schedule</span>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-6 border-t border-border px-5 pt-5 pb-5">
          {ADVANCED.map((a) => (
            <section key={a.step} aria-labelledby={`section-${a.step}`} className="space-y-4">
              <h3 id={`section-${a.step}`} className="flex items-center gap-2 font-heading text-base font-bold">
                <a.icon className="size-5 text-emerald" aria-hidden />
                {a.title}
              </h3>
              {sections[a.step]}
            </section>
          ))}
        </div>
      </details>

      <FormError message={localError ?? state.error} />
      {mode === "create" ? (
        <SubmitButton label="Create squad" pending="Creating your squad…" />
      ) : (
        <div className="sticky bottom-[calc(max(env(safe-area-inset-bottom),10px)+96px)] z-10">
          <SubmitButton label="Save changes" pending="Saving…" />
        </div>
      )}
    </form>
  );
}

// ---------------------------------------------------------------- pieces

function HiddenValues({ v }: { v: SquadFormValues }) {
  const plain: [string, string][] = [
    ["name", v.name],
    ["masjidName", v.masjidName],
    ["preset", v.preset],
    ["city", v.city],
    ["country", v.country],
    ["latitude", v.latitude],
    ["longitude", v.longitude],
    ["meetPoint", v.meetPoint],
    ["method", v.method],
    ["asrSchool", v.asrSchool],
    ["challengeTitle", v.challengeTitle],
    ["challengeStart", v.challengeStart],
    ["challengeEid", v.challengeEid],
  ];
  return (
    <>
      {plain.map(([k, val]) => (
        <input key={k} type="hidden" name={k} value={val} />
      ))}
      {DAILY.map((p) => (
        <input key={p.value} type="hidden" name={`offset_${p.value}`} value={v.offsets[p.value]} />
      ))}
      {v.weekday.map((p) => (
        <input key={`wd-${p}`} type="hidden" name="weekday" value={p} />
      ))}
      {v.weekend.map((p) => (
        <input key={`we-${p}`} type="hidden" name="weekend" value={p} />
      ))}
      {v.challenge && <input type="hidden" name="challenge" value="on" />}
      {v.challengeTaraweeh && <input type="hidden" name="challengeTaraweeh" value="on" />}
    </>
  );
}

function PrimaryButton({ children, className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex h-13 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none transition-[transform,opacity] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:opacity-60",
        className,
      )}
    >
      {children}
    </button>
  );
}

function SubmitButton({ label, pending: pendingLabel }: { label: string; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <PrimaryButton type="submit" disabled={pending} aria-disabled={pending} className="w-full">
      {pending ? pendingLabel : label}
      {!pending && <Sparkles className="size-5" aria-hidden />}
    </PrimaryButton>
  );
}

type Setter = <K extends keyof SquadFormValues>(key: K, value: SquadFormValues[K]) => void;
type StepProps = { v: SquadFormValues; set: Setter; fe?: Record<string, string> };

function NameStep({ v, set, fe = {} }: StepProps) {
  return (
    <div className="space-y-4">
      <Field
        id="squad-name"
        label="Squad name"
        value={v.name}
        onChange={(e) => set("name", e.target.value)}
        placeholder="e.g. East London Fajr Squad"
        error={fe.name}
        autoComplete="off"
      />
      <Field
        id="masjid-name"
        label="Masjid"
        value={v.masjidName}
        onChange={(e) => set("masjidName", e.target.value)}
        placeholder="e.g. East London Mosque"
        error={fe.masjidName}
        autoComplete="off"
      />
      <p className="px-1 text-base text-muted-foreground">Your squad sees this on the invite, so make it one they&apos;d want to join.</p>
    </div>
  );
}

function CityStep({ v, set, setV, fe = {} }: StepProps & { setV: React.Dispatch<React.SetStateAction<SquadFormValues>> }) {
  const pick = (key: string) => {
    const p = CITY_PRESETS.find((c) => c.key === key);
    if (!p) return setV((s) => ({ ...s, preset: "custom" }));
    setV((s) => ({
      ...s,
      preset: p.key,
      city: p.city,
      country: p.country,
      latitude: String(p.latitude),
      longitude: String(p.longitude),
      method: p.method,
      asrSchool: p.asrSchool,
    }));
  };
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-base font-semibold">City</legend>
        <div className="grid grid-cols-3 gap-2">
          {CITY_PRESETS.map((c) => (
            <ChoicePill
              key={c.key}
              type="radio"
              name="_preset"
              value={c.key}
              checked={v.preset === c.key}
              onChange={() => pick(c.key)}
              className="px-2 text-[13px]"
            >
              {c.city.replace(", MI", "")}
            </ChoicePill>
          ))}
          <ChoicePill type="radio" name="_preset" value="custom" checked={v.preset === "custom"} onChange={() => pick("custom")} className="px-2 text-[13px]">
            Elsewhere
          </ChoicePill>
        </div>
        {fe.preset && <p className="px-1 text-sm font-medium text-destructive">{fe.preset}</p>}
      </fieldset>

      <AnimatePresence initial={false}>
        {v.preset === "custom" && (
          <motion.div
            key="custom"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden px-0.5 pb-0.5"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field id="city" label="City" value={v.city} onChange={(e) => set("city", e.target.value)} error={fe.city} placeholder="Leicester" />
              <Field id="country" label="Country" value={v.country} onChange={(e) => set("country", e.target.value)} placeholder="UK" />
              <Field
                id="latitude"
                label="Masjid latitude"
                inputMode="decimal"
                value={v.latitude}
                onChange={(e) => set("latitude", e.target.value)}
                error={fe.latitude}
                placeholder="52.6369"
              />
              <Field
                id="longitude"
                label="Masjid longitude"
                inputMode="decimal"
                value={v.longitude}
                onChange={(e) => set("longitude", e.target.value)}
                error={fe.longitude}
                placeholder="-1.1398"
              />
            </div>
            <p data-small-label className="px-1 text-xs text-muted-foreground">
              Find these by long-pressing the masjid in Google Maps. We only store the masjid&apos;s spot, never anyone&apos;s location.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MeetStep({ v, set, fe = {} }: StepProps) {
  const link = v.meetPoint.trim().length >= 3 ? mapsLink(v.meetPoint, v.city) : null;
  return (
    <div className="space-y-2">
      <Field
        id="meet-point"
        label="Meeting point"
        value={v.meetPoint}
        onChange={(e) => set("meetPoint", e.target.value)}
        placeholder="e.g. Whitechapel Station, Exit 2"
        error={fe.meetPoint}
        hint="A public spot the squad walks from together"
      />
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-1 text-base font-semibold text-emerald underline-offset-4 hover:underline"
        >
          <MapPin className="size-4" aria-hidden />
          Open in Google Maps
        </a>
      )}
    </div>
  );
}

function TimesStep({ v, set }: StepProps) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-base font-semibold">Calculation method</legend>
        <div className="grid gap-2">
          {METHOD_OPTIONS.map((m) => (
            <ChoicePill
              key={m.value}
              type="radio"
              name="_method"
              value={m.value}
              checked={v.method === m.value}
              onChange={() => set("method", m.value)}
              className="justify-between px-4 text-left"
            >
              <span>{m.label}</span>
              <span className="text-xs font-normal text-muted-foreground">{m.hint}</span>
            </ChoicePill>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-base font-semibold">Asr time</legend>
        <div className="grid grid-cols-2 gap-2">
          {SCHOOL_OPTIONS.map((s) => (
            <ChoicePill
              key={s.value}
              type="radio"
              name="_school"
              value={s.value}
              checked={v.asrSchool === s.value}
              onChange={() => set("asrSchool", s.value)}
              className="flex-col gap-0.5 py-2.5"
            >
              <span>{s.label}</span>
              <span className="text-xs font-normal text-muted-foreground">{s.hint}</span>
            </ChoicePill>
          ))}
        </div>
      </fieldset>
      <p data-small-label className="px-1 text-xs text-muted-foreground">Adhan times come from Aladhan for your masjid, refreshed every day.</p>
    </div>
  );
}

function IqamahStep({ v, set, fe = {} }: StepProps) {
  const change = (p: Daily, delta: number) => set("offsets", { ...v.offsets, [p]: Math.min(90, Math.max(0, v.offsets[p] + delta)) });
  return (
    <div className="space-y-3">
      <p className="px-1 text-base text-muted-foreground">How long after the adhan does your masjid start the prayer together (jama&apos;ah)?</p>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-background/40">
        {DAILY.map((p) => (
          <li key={p.value} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="font-semibold">{p.label}</span>
            <div className="flex items-center gap-1" role="group" aria-label={`${p.label} iqamah offset`}>
              <StepperButton label={`${p.label} iqamah earlier`} onClick={() => change(p.value, -5)} disabled={v.offsets[p.value] <= 0}>
                <Minus className="size-4" aria-hidden />
              </StepperButton>
              <output aria-live="polite" className="w-20 text-center font-heading text-base font-bold tabular-nums">
                +{v.offsets[p.value]} min
              </output>
              <StepperButton label={`${p.label} iqamah later`} onClick={() => change(p.value, 5)} disabled={v.offsets[p.value] >= 90}>
                <Plus className="size-4" aria-hidden />
              </StepperButton>
            </div>
          </li>
        ))}
      </ul>
      {DAILY.some((p) => fe[p.value]) && <p className="px-1 text-sm font-medium text-destructive">Offsets are 0 to 90 minutes</p>}
    </div>
  );
}

function StepperButton({ label, children, ...props }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="grid size-12 place-items-center rounded-full bg-secondary text-secondary-foreground outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function PrayerChips({
  legend,
  name,
  value,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  value: Daily[];
  onChange: (v: Daily[]) => void;
  error?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 px-1 text-base font-semibold">{legend}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {DAILY.map((p) => (
          <ChoicePill
            key={p.value}
            type="checkbox"
            name={name}
            value={p.value}
            checked={value.includes(p.value)}
            onChange={(on) => onChange(on ? DAILY.map((d) => d.value).filter((d) => d === p.value || value.includes(d)) : value.filter((d) => d !== p.value))}
            className="px-1 text-[13px]"
          >
            {p.label}
          </ChoicePill>
        ))}
      </div>
      {error && <p className="px-1 text-sm font-medium text-destructive">{error}</p>}
    </fieldset>
  );
}

function ScheduleStep({ v, set, fe = {} }: StepProps) {
  return (
    <div className="space-y-5">
      <PrayerChips legend="Weekdays (Mon–Fri)" name="_weekday" value={v.weekday} onChange={(x) => set("weekday", x)} error={fe.weekday} />
      <PrayerChips legend="Weekends (Sat–Sun)" name="_weekend" value={v.weekend} onChange={(x) => set("weekend", x)} error={fe.weekend} />
      <p className="px-1 text-base text-muted-foreground">School and work get in the way of Dhuhr and Asr. Only count what the squad can make together.</p>
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-2xl px-1">
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-base text-muted-foreground">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function ChallengeStep({ v, set, fe = {} }: StepProps) {
  return (
    <div className="space-y-4">
      <SwitchRow
        id="challenge-on"
        label="Run a 30-day challenge"
        hint="A crescent fills up day by day, with a countdown to Eid"
        checked={v.challenge}
        onChange={(on) => set("challenge", on)}
      />
      {fe.challenge && <p className="px-1 text-sm font-medium text-destructive">{fe.challenge}</p>}
      <AnimatePresence initial={false}>
        {v.challenge && (
          <motion.div
            key="challenge"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-4 overflow-hidden px-0.5 pb-0.5"
          >
            <Field
              id="challenge-title"
              label="Challenge name"
              value={v.challengeTitle}
              onChange={(e) => set("challengeTitle", e.target.value)}
              error={fe.challengeTitle}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                id="challenge-start"
                label="Starts"
                type="date"
                value={v.challengeStart}
                onChange={(e) => set("challengeStart", e.target.value)}
                error={fe.challengeStart}
              />
              <Field
                id="challenge-eid"
                label="Eid (expected)"
                type="date"
                value={v.challengeEid}
                onChange={(e) => set("challengeEid", e.target.value)}
                error={fe.challengeEid}
              />
            </div>
            <p data-small-label className="px-1 text-xs text-muted-foreground">30 days. 1 Ramadan 1448 is expected around 8 Feb 2027, subject to moon sighting.</p>
            <SwitchRow
              id="challenge-taraweeh"
              label="Count taraweeh"
              hint="Opens 10 min after Isha iqamah"
              checked={v.challengeTaraweeh}
              onChange={(on) => set("challengeTaraweeh", on)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
