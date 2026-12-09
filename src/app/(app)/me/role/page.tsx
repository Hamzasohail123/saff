import type { Role } from "@prisma/client";
import { Car, Check, HandHeart, LogOut, MoonStar, Store, UserRound, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { ROLE_LABELS } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { logout, switchRole } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Switch role" };

const ICONS: Record<Role, LucideIcon> = { LEADER: MoonStar, MEMBER: UserRound, PARENT: Car, ANSAR: HandHeart, PARTNER: Store };
const ORDER: Role[] = ["LEADER", "MEMBER", "PARENT", "ANSAR", "PARTNER"];

export default async function RolePage() {
  const user = await requireUser();
  const roles = ORDER.filter((r) => user.roles.includes(r));
  return (
    <PageTransition className="space-y-5">
      <header className="pt-2 text-sky-ink">
        <h1 className="font-heading text-[28px] leading-tight font-extrabold">Switch role</h1>
        <p className="text-sm text-sky-ink-muted">One account, many hats. Pick the one you&apos;re wearing now.</p>
      </header>

      <ul className="space-y-2.5">
        {roles.map((role) => {
          const Icon = ICONS[role];
          const active = role === user.activeRole;
          return (
            <li key={role}>
              <form action={switchRole.bind(null, role)}>
                <button
                  type="submit"
                  disabled={active}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "glass flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]",
                    active && "shadow-[0_0_0_1.5px_var(--emerald)]",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-xl",
                      active ? "bg-emerald text-primary-foreground" : "bg-muted text-foreground",
                    )}
                    aria-hidden
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading text-base font-bold">{ROLE_LABELS[role].label}</span>
                    <span className="block text-sm text-muted-foreground">{ROLE_LABELS[role].blurb}</span>
                  </span>
                  {active && <Check className="size-5 text-emerald" aria-label="Current role" />}
                </button>
              </form>
            </li>
          );
        })}
      </ul>

      <form action={logout}>
        <button
          type="submit"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border px-4 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </form>
    </PageTransition>
  );
}
