"use client";

import { Baby, ShieldCheck } from "lucide-react";
import { useActionState, useState } from "react";
import { Field, FormError, SubmitButton } from "@/app/(auth)/auth-ui";
import { joinSquad, type MembershipState } from "@/server/actions/membership";

type AgeBand = "UNDER_13" | "TEEN_13_17" | "ADULT_18_PLUS";

export function JoinForm({ code, ageBand, squadName }: { code: string; ageBand: AgeBand; squadName: string }) {
  const [state, action] = useActionState<MembershipState, FormData>(joinSquad.bind(null, code), {});
  const [consent, setConsent] = useState(false);
  const fe = state.fieldErrors ?? {};

  if (ageBand === "UNDER_13") {
    return (
      <div role="alert" className="flex gap-3 rounded-3xl border border-gold/40 bg-gold-fill/10 p-5">
        <Baby className="mt-0.5 size-6 shrink-0 text-gold" aria-hidden />
        <div className="space-y-1 text-sm">
          <p className="font-heading text-base font-bold">Ask your parent to add you</p>
          <p className="text-muted-foreground">Under 13s join through a parent. They can add you from Me → Children with this code.</p>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="glass space-y-4 rounded-3xl p-5" noValidate>
      {ageBand === "TEEN_13_17" && (
        <>
          <label
            className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border border-input bg-background/50 p-4 has-[:checked]:border-emerald has-[:checked]:bg-emerald/10 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
          >
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              aria-describedby={fe.consent ? "consent-error" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-emerald"
            />
            <span className="space-y-0.5">
              <span className="block font-semibold">My parent/guardian knows and agrees</span>
              <span className="block text-sm text-muted-foreground">They know I&apos;m joining {squadName} to go to the masjid together.</span>
            </span>
          </label>
          {fe.consent && (
            <p id="consent-error" className="px-1 text-sm font-medium text-destructive">
              {fe.consent}
            </p>
          )}
          <Field
            id="guardianEmail"
            name="guardianEmail"
            type="email"
            label="Parent's email (optional)"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="parent@example.com"
            defaultValue={state.values?.guardianEmail}
            error={fe.guardianEmail}
            hint="Only the squad leader can see it"
          />
        </>
      )}
      {ageBand === "ADULT_18_PLUS" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0 text-emerald" aria-hidden />
          You&apos;re 18+, so you can join straight away.
        </p>
      )}
      <FormError message={state.error} />
      <SubmitButton pendingLabel="Saving your spot…" disabled={ageBand === "TEEN_13_17" && !consent}>
        Join the squad
      </SubmitButton>
    </form>
  );
}
