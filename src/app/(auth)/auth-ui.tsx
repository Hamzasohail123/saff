"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-12 w-full rounded-2xl border border-input bg-background/70 px-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive";

export function Field({
  id,
  label,
  error,
  hint,
  ...props
}: ComponentProps<"input"> & { id: string; label: string; error?: string; hint?: string }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block px-1 text-sm font-semibold">
        {label}
      </label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={inputClass} {...props} />
      {error ? (
        <p id={`${id}-error`} className="px-1 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Primary submit with a pending label. No spinners in Saff: the label changes and the button dims. */
export function SubmitButton({ children, pendingLabel, disabled }: { children: ReactNode; pendingLabel: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-disabled={pending || disabled}
      className="group inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] transition-[transform,opacity] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:opacity-60"
    >
      {pending ? pendingLabel : children}
      {!pending && <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden />}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/** Selectable pill used for age band and role picks (radio or checkbox underneath). */
export function ChoicePill({
  type,
  name,
  value,
  checked,
  onChange,
  children,
  className,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
        checked
          ? "border-emerald bg-emerald/15 text-foreground"
          : "border-input bg-background/50 text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      {children}
    </label>
  );
}

export function BrandMark({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="flex flex-col items-center gap-2 pt-6 pb-6 text-center text-sky-ink">
      <span lang="ar" className="font-arabic text-6xl leading-none font-bold text-sky-accent drop-shadow-[0_4px_24px_var(--sky-accent)]">
        صف
      </span>
      <h1 className="font-heading text-[28px] leading-tight font-extrabold">{title}</h1>
      <p className="max-w-xs text-sm text-sky-ink-muted">{subtitle}</p>
    </header>
  );
}
