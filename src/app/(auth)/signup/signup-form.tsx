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
  { value: "MEMBER", label: "Member", hint: "Pray in the row", icon: <UserRound className="size-4" aria-hidden /> },
  { value: "LEADER", label: "Leader", hint: "Run a squad", icon: <MoonStar className="size-4" aria-hidden /> },
  { value: "PARENT", label: "Parent", hint: "Rides & consent", icon: <Car className="size-4" aria-hidden /> },
  { value: "ANSAR", label: "Ansar", hint: "Back the youth", icon: <HandHeart className="size-4" aria-hidden /> },
  { value: "PARTNER", label: "Partner", hint: "Sponsor a meal", icon: <Store className="size-4" aria-hidden /> },
];

const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { type: "spring", stiffness: 400, damping: 36 },
} as const;

export function SignupForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(signup, {});
  const [age, setAge] = useState<AgeBand | null>(null);
  const [roles, setRoles] = useState<Role[]>(["MEMBER"]);
  const fe = state.fieldErrors ?? {};
  const blocked = age === "UNDER_13";

  const toggleRole = (role: Role, on: boolean) => setRoles((r) => (on ? [...r, role] : r.filter((x) => x !== role)));

  return (
    <form action={action} className="glass space-y-5 rounded-3xl p-5" noValidate>
      <input type="hidden" name="next" value={next} />

      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-sm font-semibold">How old are you?</legend>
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
        {blocked ? (
          <motion.div key="under13" {...reveal} className="overflow-hidden">
            <div role="alert" className="flex gap-3 rounded-2xl border border-gold/40 bg-gold-fill/10 p-4">
              <Baby className="mt-0.5 size-6 shrink-0 text-gold" aria-hidden />
              <div className="space-y-1 text-sm">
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
                  <legend className="mb-1.5 px-1 text-sm font-semibold">What will you do here? Pick any.</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {ROLE_CHOICES.map((r) => (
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
                        <span className="text-xs font-normal text-muted-foreground">{r.hint}</span>
                      </ChoicePill>
                    ))}
                  </div>
                  {fe.roles && <p className="px-1 text-sm font-medium text-destructive">{fe.roles}</p>}
                  <AnimatePresence initial={false}>
                    {roles.includes("PARTNER") && (
                      <motion.div key="biz" {...reveal} className="overflow-hidden px-0.5 pt-2 pb-0.5">
                        <Field
                          id="businessName"
                          name="businessName"
                          label="Business name"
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
              <p className="rounded-2xl bg-emerald/10 px-4 py-3 text-sm text-foreground">
                You&apos;ll join as a member. When you join a squad we&apos;ll ask you to confirm your parent knows.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FormError message={state.error} />
      <SubmitButton pendingLabel="Making your account…" disabled={blocked}>
        Create account
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Already in?{" "}
        <Link
          href={next === "/home" ? "/login" : `/login?next=${encodeURIComponent(next)}`}
          className="font-semibold text-emerald underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
