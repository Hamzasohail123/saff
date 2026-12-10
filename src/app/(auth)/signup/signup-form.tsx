"use client";

import { Baby, HandHeart, MoonStar, Store, UserRound, Car } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { signup, type FormState } from "@/server/actions/auth";
import { ChoicePill, Field, FormError, SubmitButton } from "../auth-ui";

type AgeBand = "UNDER_13" | "TEEN_13_17" | "ADULT_18_PLUS";
type Role = "LEADER" | "MEMBER" | "PARENT" | "ANSAR" | "PARTNER";

const AGES: { value: AgeBand; label: string }[] = [
  { value: "UNDER_13", label: "Under 13" },
  { value: "TEEN_13_17", label: "13–17" },
  { value: "ADULT_18_PLUS", label: "18+" },
];

const ROLE_CHOICES: { value: Role; label: string; hint: string; icon: ReactNode }[] = [
  { value: "MEMBER", label: "Youth", hint: "Pray with the squad", icon: <UserRound className="size-4" aria-hidden /> },
  { value: "LEADER", label: "Leader", hint: "Run a squad", icon: <MoonStar className="size-4" aria-hidden /> },
  { value: "ANSAR", label: "Supporter", hint: "Give Eidi or a meal", icon: <HandHeart className="size-4" aria-hidden /> },
  { value: "PARENT", label: "Parent", hint: "Rides & consent", icon: <Car className="size-4" aria-hidden /> },
  { value: "PARTNER", label: "Partner", hint: "Sponsor a meal", icon: <Store className="size-4" aria-hidden /> },
];

const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { type: "spring", stiffness: 400, damping: 36 },
} as const;

export function SignupForm({ next, parentRole, partnerRole }: { next: string; parentRole: boolean; partnerRole: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(signup, {});
  const [age, setAge] = useState<AgeBand | null>(null);
  const [roles, setRoles] = useState<Role[]>(["MEMBER"]);
  const fe = state.fieldErrors ?? {};
  // With the Parent role on, under-13s are added by a parent; off, they sign up with a guardian (SAFF_SIMPLIFY.md §2)
  const blocked = age === "UNDER_13" && parentRole;
  const child = age === "UNDER_13" && !parentRole;
  const [guardianOk, setGuardianOk] = useState(false);
  const choices = ROLE_CHOICES.filter((r) => (r.value !== "PARENT" || parentRole) && (r.value !== "PARTNER" || partnerRole));

  const toggleRole = (role: Role, on: boolean) => setRoles((r) => (on ? [...r, role] : r.filter((x) => x !== role)));

  return (
    <form action={action} className="glass space-y-5 rounded-3xl p-5" noValidate>
      <input type="hidden" name="next" value={next} />

      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-base font-semibold">How old are you?</legend>
        <div className="grid grid-cols-3 gap-2">
          {AGES.map((a) => (
            <ChoicePill key={a.value} type="radio" name="ageBand" value={a.value} checked={age === a.value} onChange={() => setAge(a.value)}>
              {a.label}
            </ChoicePill>
          ))}
        </div>
        {fe.ageBand && <p className="px-1 text-sm font-medium text-destructive">{fe.ageBand}</p>}
      </fieldset>

      <AnimatePresence initial={false} mode="popLayout">
        {child ? (
          <motion.div key="child" {...reveal} className="space-y-4 overflow-hidden px-0.5 pb-0.5">
            <div role="note" className="flex gap-3 rounded-2xl border border-gold/40 bg-gold-fill/10 p-4">
              <Baby className="mt-0.5 size-6 shrink-0 text-gold" aria-hidden />
              <p className="text-base font-semibold">Ask a parent or guardian to do this with you.</p>
            </div>
            <Field id="name" name="name" label="Your first name" autoComplete="given-name" defaultValue={state.values?.name} error={fe.name} />
            <Field
              id="username"
              name="username"
              label="Pick a username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={state.values?.username}
              error={fe.username}
              hint="Letters, numbers and dots, e.g. omar.k"
            />
            <Field id="password" name="password" type="password" label="Password" autoComplete="new-password" error={fe.password} hint="At least 8 characters" />
            <Field
              id="guardianEmail"
              name="guardianEmail"
              type="email"
              label="Parent or guardian's email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={state.values?.guardianEmail}
              error={fe.guardianEmail}
              hint="Only the squad leader sees it"
            />
            <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border border-input bg-background/50 p-4 has-[:checked]:border-emerald has-[:checked]:bg-emerald/10 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
              <input
                type="checkbox"
                name="guardianConsent"
                checked={guardianOk}
                onChange={(e) => setGuardianOk(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-emerald"
              />
              <span className="text-base font-semibold">I&apos;m their parent or guardian and I agree</span>
            </label>
            {fe.guardianConsent && <p className="px-1 text-sm font-medium text-destructive">{fe.guardianConsent}</p>}
          </motion.div>
        ) : blocked ? (
          <motion.div key="under13" {...reveal} className="overflow-hidden">
            <div role="alert" className="flex gap-3 rounded-2xl border border-gold/40 bg-gold-fill/10 p-4">
              <Baby className="mt-0.5 size-6 shrink-0 text-gold" aria-hidden />
              <div className="space-y-1 text-base">
                <p className="font-heading text-base font-bold">Ask your parent to add you</p>
                <p className="text-muted-foreground">
                  Under 13s join through a parent&apos;s account. They make your username and password, then you can log in and scan
                  in yourself.
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="fields" {...reveal} className="space-y-4 overflow-hidden px-0.5 pb-0.5">
            <Field id="name" name="name" label="Your name" autoComplete="name" defaultValue={state.values?.name} error={fe.name} placeholder="First name is fine" />
            <Field
              id="email"
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              error={fe.email}
              defaultValue={state.values?.email}
              placeholder="you@example.com"
            />
            <Field
              id="password"
              name="password"
              type="password"
              label="Password"
              autoComplete="new-password"
              error={fe.password}
              hint="At least 8 characters"
            />

            <AnimatePresence initial={false}>
              {age === "ADULT_18_PLUS" && (
                <motion.fieldset key="roles" {...reveal} className="space-y-2 overflow-hidden">
                  <legend className="mb-1.5 px-1 text-base font-semibold">What will you do here? Pick any.</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {choices.map((r) => (
                      <ChoicePill
                        key={r.value}
                        type="checkbox"
                        name="roles"
                        value={r.value}
                        checked={roles.includes(r.value)}
                        onChange={(on) => toggleRole(r.value, on)}
                        className="flex-col items-start gap-0.5 py-2.5 text-left"
                      >
                        <span className="flex items-center gap-1.5">
                          {r.icon}
                          {r.label}
                        </span>
                        <span data-small-label className="text-xs font-normal text-muted-foreground">{r.hint}</span>
                      </ChoicePill>
                    ))}
                  </div>
                  {fe.roles && <p className="px-1 text-sm font-medium text-destructive">{fe.roles}</p>}
                  <AnimatePresence initial={false}>
                    {(partnerRole ? roles.includes("PARTNER") : roles.includes("ANSAR")) && (
                      <motion.div key="biz" {...reveal} className="overflow-hidden px-0.5 pt-2 pb-0.5">
                        <Field
                          id="businessName"
                          name="businessName"
                          label={partnerRole ? "Business name" : "Business name (if you're a local business)"}
                          autoComplete="organization"
                          error={fe.businessName}
                          defaultValue={state.values?.businessName}
                          placeholder="e.g. Al-Noor Grill"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.fieldset>
              )}
            </AnimatePresence>
            {age === "TEEN_13_17" && (
              <p className="rounded-2xl bg-emerald/10 px-4 py-3 text-base text-foreground">
                You&apos;ll join as Youth. When you join a squad we&apos;ll ask you to confirm your parent knows.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FormError message={state.error} />
      <SubmitButton pendingLabel="Making your account…" disabled={blocked || (child && !guardianOk)}>
        Create account
      </SubmitButton>
      <p className="text-center text-base text-muted-foreground">
        Already in?{" "}
        <Link
          href={next === "/home" ? "/login" : `/login?next=${encodeURIComponent(next)}`}
          data-tap-exempt
          className="font-semibold text-emerald underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
