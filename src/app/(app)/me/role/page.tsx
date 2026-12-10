import type { Role } from "@prisma/client";
import { Car, Check, HandHeart, LogOut, MoonStar, Store, UserRound, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures } from "@/lib/features";
import { ROLE_LABELS, visibleRole, visibleRoles } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { logout, switchRole } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Switch role" };

const ICONS: Record<Role, LucideIcon> = { LEADER: MoonStar, MEMBER: UserRound, PARENT: Car, ANSAR: HandHeart, PARTNER: Store };
export default async function RolePage() {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  const current = visibleRole(user.activeRole, f);
  // A shown role submits a role the user really holds (e.g. Supporter shown for a Parent account)
  const held = (shown: Role): Role => (user.roles.includes(shown) ? shown : user.roles.find((r) => visibleRole(r, f) === shown)!);
  const roles = visibleRoles(user.roles, f);
  return (
    <PageTransition className="space-y-5">
      <header className="pt-2 text-sky-ink">
        <h1 className="font-heading text-[28px] leading-tight font-extrabold">Switch role</h1>
        <p className="text-base text-sky-ink-muted">One account, many hats. Pick the one you&apos;re wearing now.</p>
      </header>

      <ul className="space-y-2.5">
        {roles.map((role) => {
          const Icon = ICONS[role];
          const active = role === current;
          return (
            <li key={role}>
              <form action={switchRole.bind(null, held(role))}>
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
                    <span className="block font-heading text-base font-bold">
                      {ROLE_LABELS[role].label}
                      {ROLE_LABELS[role].sub && " "}
                      {ROLE_LABELS[role].sub && <span className="text-sm font-semibold text-muted-foreground">({ROLE_LABELS[role].sub})</span>}
                    </span>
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
          className="glass flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </form>
    </PageTransition>
  );
}
