"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type FormState } from "@/server/actions/auth";
import { Field, FormError, SubmitButton } from "../auth-ui";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="glass space-y-4 rounded-3xl p-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        id="identifier"
        name="identifier"
        label="Email or username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state.values?.identifier}
        placeholder="you@example.com"
      />
      <Field id="password" name="password" type="password" label="Password" autoComplete="current-password" required />
      <FormError message={state.error} />
      <SubmitButton pendingLabel="Signing you in…">Log in</SubmitButton>
      <p className="text-center text-base text-muted-foreground">
        New here?{" "}
        <Link
          href={next === "/home" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`}
          data-tap-exempt
          className="font-semibold text-emerald underline-offset-4 hover:underline"
        >
          Make an account
        </Link>
      </p>
    </form>
  );
}
