import { ArrowLeftRight, LogOut, MoonStar } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/saff/avatar";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { ROLE_LABELS } from "@/lib/roles";
import { logout } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Home" };

// Placeholder home: the real one (next prayer, I'm going, streak) lands in plan.md checkpoint 10.
export default async function HomePage() {
  const user = await requireUser();
  const first = user.name.split(" ")[0];
  const role = ROLE_LABELS[user.activeRole];
  return (
    <PageTransition className="space-y-5">
      <header className="flex items-center gap-4 pt-2 text-sky-ink">
        <Avatar seed={user.avatarSeed} name="" size="lg" ring />
        <div className="min-w-0">
          <p className="text-sm text-sky-ink-muted">Salaam,</p>
          <h1 className="truncate font-heading text-[28px] leading-tight font-extrabold">{first}</h1>
        </div>
      </header>

      <GlassCard tone="sky" className="space-y-1">
        <p className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">You&apos;re here as</p>
        <p className="font-heading text-2xl font-extrabold text-emerald" data-testid="active-role">
          {role.label}
        </p>
        <p className="text-sm text-muted-foreground">{role.blurb}</p>
      </GlassCard>

      <EmptyState
        icon={<MoonStar />}
        title="Your squad screen is on its way"
        body="Prayer times, who's heading to the masjid and your lantern streak will live right here."
      />

      <div className="grid grid-cols-2 gap-3">
        {user.roles.length > 1 ? (
          <Link
            href="/me/role"
            className="glass flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            <ArrowLeftRight className="size-4" aria-hidden />
            Switch role
          </Link>
        ) : (
          <span />
        )}
        <form action={logout}>
          <button
            type="submit"
            className="glass flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            <LogOut className="size-4" aria-hidden />
            Log out
          </button>
        </form>
      </div>
    </PageTransition>
  );
}
