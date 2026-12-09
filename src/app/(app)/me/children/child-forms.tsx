"use client";

import { CheckCircle2 } from "lucide-react";
import { useActionState, useState } from "react";
import { ChoicePill, Field, FormError, SubmitButton } from "@/app/(auth)/auth-ui";
import { addChild, joinChildToSquad, type MembershipState } from "@/server/actions/membership";

function Success({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="flex items-start gap-2 rounded-2xl bg-emerald/12 px-4 py-3 text-sm font-semibold text-foreground">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
      {message}
    </p>
  );
}

export function AddChildForm() {
  const [state, action] = useActionState<MembershipState, FormData>(addChild, {});
  const [age, setAge] = useState<"UNDER_13" | "TEEN_13_17">("UNDER_13");
  const fe = state.fieldErrors ?? {};
  // A fresh key after success clears the fields for the next child
  return (
    <form key={state.ok} action={action} className="glass space-y-4 rounded-3xl p-5" noValidate>
      <h2 className="font-heading text-lg font-bold">Add a child</h2>
      <Field id="child-name" name="name" label="Their name" autoComplete="off" defaultValue={state.ok ? "" : state.values?.name} error={fe.name} placeholder="First name is fine" />
      <fieldset className="space-y-2">
        <legend className="mb-1.5 px-1 text-sm font-semibold">Age</legend>
        <div className="grid grid-cols-2 gap-2">
          <ChoicePill type="radio" name="ageBand" value="UNDER_13" checked={age === "UNDER_13"} onChange={() => setAge("UNDER_13")}>
            Under 13
          </ChoicePill>
          <ChoicePill type="radio" name="ageBand" value="TEEN_13_17" checked={age === "TEEN_13_17"} onChange={() => setAge("TEEN_13_17")}>
            13–17
          </ChoicePill>
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="child-username"
          name="username"
          label="Username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state.ok ? "" : state.values?.username}
          error={fe.username}
          placeholder="omar.k"
        />
        <Field id="child-password" name="password" type="password" label="Password" autoComplete="new-password" error={fe.password} hint="8+ characters" />
      </div>
      <Field
        id="child-code"
        name="code"
        label="Squad code (optional)"
        autoComplete="off"
        autoCapitalize="characters"
        defaultValue={state.ok ? "" : state.values?.code}
        error={fe.code}
        placeholder="ELFAJR"
        hint="Joining through you counts as your consent"
      />
      <FormError message={state.error} />
      <Success message={state.ok} />
      <SubmitButton pendingLabel="Adding…">Add child</SubmitButton>
    </form>
  );
}

export function JoinChildForm({ childId, name }: { childId: string; name: string }) {
  const [state, action] = useActionState<MembershipState, FormData>(joinChildToSquad.bind(null, childId), {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <label htmlFor={`code-${childId}`} className="sr-only">
          Squad code for {name}
        </label>
        <input
          id={`code-${childId}`}
          name="code"
          placeholder="Squad code"
          autoComplete="off"
          autoCapitalize="characters"
          className="h-11 min-w-0 flex-1 rounded-2xl border border-input bg-background/70 px-4 text-sm font-semibold tracking-[0.15em] uppercase outline-none placeholder:tracking-normal placeholder:normal-case placeholder:font-normal placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-2xl bg-emerald px-4 text-sm font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
        >
          Join
        </button>
      </div>
      {state.error && <p className="px-1 text-sm font-medium text-destructive">{state.error}</p>}
      {state.ok && <p className="px-1 text-sm font-semibold text-emerald">{state.ok}</p>}
    </form>
  );
}
