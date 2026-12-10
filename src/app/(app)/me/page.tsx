import { ArrowLeftRight, Baby, BadgeCheck, Car, ChevronRight, ClipboardCheck, Gift, HeartHandshake, LogOut, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GlassCard } from "@/components/saff/glass-card";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { PageTransition } from "@/components/saff/page-transition";
import { ThemeToggle } from "@/components/saff/theme-toggle";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures, ridesOn } from "@/lib/features";
import { ROLE_LABELS, visibleRole, visibleRoles } from "@/lib/roles";
import { loadBoard } from "@/lib/squad-stats";
import { getMySquad } from "@/lib/squads";
import { logout } from "@/server/actions/auth";
import { AvatarReroll } from "./me-controls";

export const metadata: Metadata = { title: "Me" };

const AGE: Record<string, string> = { UNDER_13: "Under 13", TEEN_13_17: "13–17", ADULT_18_PLUS: "18+" };

export default async function MePage() {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  const role = visibleRole(user.activeRole, f);
  const roles = visibleRoles(user.roles, f);
  const squad = user.activeRole === "MEMBER" || user.activeRole === "LEADER" ? await getMySquad(user) : null;
  const inRow = squad && !squad.membership.isLeader;
  const [board, prayers] = await Promise.all([
    inRow ? loadBoard(squad, user.id, new Date(), { includeBonus: f.bonusPoints, comeback: false }) : null,
    inRow ? db.checkIn.count({ where: { userId: user.id, removedAt: null } }) : 0,
  ]);
  const me = board?.rows.find((r) => r.isYou);

  const links: { href: string; label: string; hint: string; icon: LucideIcon; show: boolean }[] = [
    { href: "/me/role", label: "Switch role", hint: roles.map((r) => ROLE_LABELS[r].label).join(" · "), icon: ArrowLeftRight, show: roles.length > 1 },
    {
      href: "/squad/leader",
      label: "Leader dashboard",
      hint: f.bonusPoints ? "Approvals, roll call, bonus" : "Approvals, roll call",
      icon: ClipboardCheck,
      show: user.activeRole === "LEADER",
    },
    { href: "/me/children", label: "Your children", hint: "Logins, squads and consent", icon: Baby, show: f.parentRole && user.roles.includes("PARENT") },
    { href: "/rides", label: "Saath Chalo rides", hint: "Lifts with parents you've met", icon: Car, show: ridesOn(f) && user.roles.includes("PARENT") },
    { href: "/rewards", label: "Rewards", hint: "Eidi, iftar, suhoor and the Eid certificate", icon: Gift, show: true },
    { href: "/wall", label: "Thank-you wall", hint: "The supporters behind the row", icon: HeartHandshake, show: true },
  ];

  return (
    <PageTransition className="space-y-5">
      <header className="flex items-center gap-4 pt-2 text-sky-ink">
        <AvatarReroll seed={user.avatarSeed} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h1 className="font-heading text-[26px] leading-tight font-extrabold">{user.name}</h1>
          <p data-small-label className="glass inline-flex flex-wrap items-center gap-x-1.5 rounded-full px-3 py-1 text-xs font-semibold text-foreground">
            <span data-testid="me-role">
              {ROLE_LABELS[role].label}
              {ROLE_LABELS[role].sub && " "}
              {ROLE_LABELS[role].sub && <span className="text-muted-foreground">({ROLE_LABELS[role].sub})</span>}
            </span>
            <span aria-hidden>·</span>
            <span>{AGE[user.ageBand]}</span>
            {user.masjidApproved && (
              <span className="inline-flex items-center gap-1 text-emerald">
                <BadgeCheck className="size-3.5" aria-hidden />
                masjid-approved
              </span>
            )}
          </p>
          {squad && <p className="truncate text-base font-semibold text-sky-ink-muted">{squad.name}</p>}
        </div>
      </header>

      {inRow && me && (
        <GlassCard className="space-y-4" data-testid="me-stats">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat value={prayers} label="prayed together" />
            <Stat value={me.points} label={`pts · ${board!.period.label === "Last 7 days" ? "7 days" : "challenge"}`} />
            <Stat value={`#${me.rank}`} label={`of ${board!.rows.length}`} />
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-background/50 p-3">
            <LanternStreak streak={me.streak} size={48} showLabel={false} />
            <p className="text-base">
              <span className="block font-heading text-base font-bold">{me.streak > 0 ? `${me.streak} day streak` : "Light your lantern"}</span>
              <span className="text-muted-foreground">One prayer in the row keeps a day alive.</span>
            </p>
          </div>
        </GlassCard>
      )}

      <nav aria-label="Your stuff" className="glass divide-y divide-border overflow-hidden rounded-3xl">
        {links
          .filter((l) => l.show)
          .map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="flex min-h-15 items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald/12 text-emerald" aria-hidden>
                <l.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{l.label}</span>
                <span className="block truncate text-sm text-muted-foreground">{l.hint}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
      </nav>

      <div className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Theme</span>
          <span className="block text-sm text-muted-foreground">Night by default, the sky still follows the prayer</span>
        </span>
        <ThemeToggle />
      </div>

      <form action={logout}>
        <button
          type="submit"
          className="glass flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </form>

      <p className="flex items-start justify-center gap-2 px-4 text-center text-base text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        Saff never asks for your location, has no chat, and keeps misses between you and your leader.
      </p>
    </PageTransition>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2xl bg-background/50 px-2 py-3">
      <p className="font-heading text-[28px] leading-none font-extrabold text-emerald tabular-nums">{value}</p>
      <p data-small-label className="mt-1 text-xs font-semibold text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
