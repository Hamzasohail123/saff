"use client";

import { ChevronRight, HandHeart, MoonStar, Store, UserRound, Car, type LucideIcon } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { DemoRole } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { demoLogin, type FormState } from "@/server/actions/auth";
import { FormError } from "../auth-ui";

const ICONS: Record<DemoRole, { icon: LucideIcon; tint: string }> = {
  LEADER: { icon: MoonStar, tint: "bg-gold-fill/15 text-gold" },
  MEMBER: { icon: UserRound, tint: "bg-emerald/15 text-emerald" },
  PARENT: { icon: Car, tint: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  ANSAR: { icon: HandHeart, tint: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  PARTNER: { icon: Store, tint: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
};

export interface DemoOption {
  role: DemoRole;
  label: string;
  /** Small secondary label, e.g. "Ansar" next to "Supporter". */
  sub?: string;
  who: string;
}

function RoleButton({ option, index }: { option: DemoOption; index: number }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("role") === option.role;
  const { icon: Icon, tint } = ICONS[option.role];
  return (
    <button
      type="submit"
      name="role"
      value={option.role}
      disabled={pending}
      style={{ animationDelay: `${0.05 * index}s` }}
      className={cn(
        "glass flex min-h-16 w-full animate-swap-in items-center gap-3.5 rounded-2xl px-4 py-3 text-left outline-none transition-[transform,opacity] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        pending && !mine && "opacity-50",
      )}
    >
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tint)} aria-hidden>
        <Icon className="size-5.5" strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-base font-bold">
          {mine ? "Opening…" : `Enter as ${option.label}`}
          {!mine && option.sub && (
            <span data-small-label className="ml-1.5 text-xs font-semibold text-muted-foreground" aria-hidden>
              ({option.sub})
            </span>
          )}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{option.who}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Judge role switcher: one-tap demo logins for the roles that are switched on. Only rendered when DEMO_MODE=true. */
export function DemoSwitcher({ options, next }: { options: DemoOption[]; next: string }) {
  const [state, action] = useActionState<FormState, FormData>(demoLogin, {});
  return (
    <section id="demo" aria-labelledby="demo-heading" className="scroll-mt-6 space-y-3">
      <div className="flex items-center gap-3 px-1">
        <span className="h-px flex-1 bg-border" aria-hidden />
        <h2 id="demo-heading" data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
          Or try the demo
        </h2>
        <span className="h-px flex-1 bg-border" aria-hidden />
      </div>
      <p className="px-1 text-center text-base text-muted-foreground">
        Pick who you are. The data is made up.
      </p>
      <form action={action} className="space-y-2.5">
        <input type="hidden" name="next" value={next} />
        {options.map((o, i) => (
          <RoleButton key={o.role} option={o} index={i} />
        ))}
      </form>
      <FormError message={state.error} />
    </section>
  );
}
