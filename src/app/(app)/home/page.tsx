import {
  ArrowLeftRight,
  BadgeCheck,
  Baby,
  Car,
  ChevronRight,
  ClipboardCheck,
  Gift,
  HandHeart,
  LogOut,
  MapPin,
  MoonStar,
  Plus,
  ScanLine,
  Settings,
  UserPlus,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/saff/avatar";
import { CodeEntry } from "@/components/saff/code-entry";
import { Countdown } from "@/components/saff/countdown";
import { CrescentProgress } from "@/components/saff/crescent-progress";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { PageTransition } from "@/components/saff/page-transition";
import { RewardChest } from "@/components/saff/reward-chest";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser, type CurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures, type Features } from "@/lib/features";
import { ROLE_LABELS, visibleRole, visibleRoles } from "@/lib/roles";
import { mapsLink } from "@/lib/squad-options";
import { getMySquad, type MySquad } from "@/lib/squads";
import { cn } from "@/lib/utils";
import { logout } from "@/server/actions/auth";
import { loadSquadHome } from "./data";
import { ForfeitCard } from "./forfeit-card";
import { GoingButton } from "./going-button";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage({ searchParams }: PageProps<"/home">) {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  const role = visibleRole(user.activeRole, f);
  const squadRole = user.activeRole === "MEMBER" || user.activeRole === "LEADER";
  const [squad, sp] = await Promise.all([squadRole ? getMySquad(user) : null, searchParams]);

  return (
    <PageTransition className="space-y-5">
      <Header user={user} role={role} squadName={squad?.name} />
      {sp.joined === "1" && squad && (
        <p role="status" className="rounded-2xl bg-emerald px-4 py-3 text-base font-bold text-primary-foreground">
          You&apos;re in {squad.name}. Welcome to your row (saff) 💪
        </p>
      )}
      {squad ? (
        <SquadHome user={user} squad={squad} f={f} />
      ) : role === "PARENT" ? (
        <ParentHome user={user} rides={f.rides} />
      ) : role === "ANSAR" || role === "PARTNER" ? (
        <SupporterHome partner={role === "PARTNER"} />
      ) : (
        <NoSquad leader={user.activeRole === "LEADER"} />
      )}
      <AccountRow canSwitch={visibleRoles(user.roles, f).length > 1} />
    </PageTransition>
  );
}

const TITLES = new Set(["ustadh", "uncle", "br.", "br", "imam", "shaykh", "sheikh", "brother"]);
/** "Ustadh Bilal Ahmed" → "Bilal": greet people by name, not title. */
function firstName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.find((p) => !TITLES.has(p.toLowerCase())) ?? parts[0];
}

function Header({ user, role, squadName }: { user: CurrentUser; role: CurrentUser["activeRole"]; squadName?: string }) {
  return (
    <header className="flex items-center gap-4 pt-2 text-sky-ink">
      <Avatar seed={user.avatarSeed} name="" size="lg" ring />
      <div className="min-w-0 flex-1">
        <p className="text-base text-sky-ink-muted">Salaam,</p>
        <h1 className="truncate font-heading text-[28px] leading-tight font-extrabold">{firstName(user.name)}</h1>
        {squadName && <p className="truncate text-base font-semibold text-sky-ink-muted">{squadName}</p>}
      </div>
      <span
        data-testid="active-role"
        className="glass shrink-0 self-start rounded-full px-3 py-1 text-xs font-bold text-foreground"
      >
        {ROLE_LABELS[role].label}
        {ROLE_LABELS[role].sub && <span className="ml-1 font-semibold text-muted-foreground">({ROLE_LABELS[role].sub})</span>}
      </span>
    </header>
  );
}

const PHASE_LABEL = {
  upcoming: "iqamah in",
  adhan: "adhan called · iqamah in",
  jamaah: "prayer has started",
} as const;

async function SquadHome({ user, squad, f }: { user: CurrentUser; squad: MySquad; f: Features }) {
  const home = await loadSquadHome(user, squad, f);
  const { next } = home;
  const isLeader = user.activeRole === "LEADER" && squad.leaderId === user.id;

  return (
    <>
        <AutoRefresh />
        {next ? (
          <GlassCard tone="sky" className="space-y-5" data-testid="next-prayer">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
                  {next.day === "today" ? "Next up" : "Tomorrow"}
                </p>
                <h2 className="font-heading text-[40px] leading-none font-extrabold">{next.label}</h2>
              </div>
              <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-1 text-right text-sm tabular-nums">
                <dt className="text-muted-foreground">Adhan</dt>
                <dd className="font-semibold">{next.adhan}</dd>
                <dt className="text-muted-foreground">Iqamah</dt>
                <dd className="font-bold text-emerald">{next.iqamah}</dd>
              </dl>
            </div>

            <Countdown
              target={next.slot.iqamahAt.toISOString()}
              label={`${next.label} ${PHASE_LABEL[next.phase]}`}
              doneText="Prayer has started. Join the row"
            />

            <GoingButton
              slotId={next.slot.id}
              prayer={next.label}
              myMode={home.myMode}
              me={{ id: user.id, name: user.name, avatarSeed: user.avatarSeed }}
              others={home.others}
              squadSize={home.memberCount}
            />

            <a
              href={mapsLink(squad.meetPoint, squad.city)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center gap-3 rounded-2xl bg-background/50 px-4 py-2 outline-none transition-colors hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <MapPin className="size-5 shrink-0 text-emerald" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-muted-foreground">Meet at</span>
                <span className="line-clamp-2 block text-base font-semibold">{squad.meetPoint}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-emerald">Open in Maps</span>
            </a>
            {home.hijri && (
              <p data-small-label className="text-center text-xs text-muted-foreground">
                {home.hijri.day} {home.hijri.month} {home.hijri.year} AH · {squad.masjidName}
              </p>
            )}
          </GlassCard>
        ) : (
          <EmptyState
            icon={<MoonStar />}
            title="Prayer times are on their way"
            body="We couldn't reach the prayer times service just now. Pull to refresh in a minute."
          />
        )}

        {isLeader && <LeaderTools approvals={home.approvals ?? 0} onlyGifts={!f.forfeits && !f.schoolCheckin} />}

        {f.forfeits && home.forfeit && <ForfeitCard data={home.forfeit} />}

        <div className="grid grid-cols-2 gap-3">
          <GlassCard className="flex flex-col items-center justify-center gap-1 p-4">
            <LanternStreak streak={home.streak} size={64} />
          </GlassCard>
          <GlassCard className="flex flex-col items-center justify-center gap-1 p-4 text-center">
            <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Today</p>
            <p className="font-heading text-[40px] leading-none font-extrabold text-emerald tabular-nums" data-testid="today-points">
              {home.todayPoints}
            </p>
            <p className="text-base font-semibold text-muted-foreground">points today</p>
          </GlassCard>
        </div>

        {!isLeader && <RewardChest count={home.rewardsWaiting} href="/rewards" />}

        {home.challengeCard && (
          <GlassCard className="flex items-center gap-4">
            <CrescentProgress
              day={home.challengeCard.day}
              total={home.challengeCard.total}
              size={84}
              label={home.challengeCard.day > 0 ? undefined : "Not started"}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-heading text-base leading-snug font-bold">{home.challengeCard.title}</p>
              <p className="text-base text-muted-foreground">
                {home.challengeCard.day > 0
                  ? `${home.challengeCard.total - home.challengeCard.day} days left in the challenge`
                  : `${home.challengeCard.total} days of praying together`}
              </p>
              <p className="text-base font-semibold text-gold" data-testid="challenge-countdown">
                {home.challengeCard.countdown.days} {home.challengeCard.countdown.days === 1 ? "day" : "days"} to {home.challengeCard.countdown.to}
              </p>
            </div>
          </GlassCard>
        )}
    </>
  );
}

function LeaderTools({ approvals, onlyGifts }: { approvals: number; onlyGifts: boolean }) {
  return (
    <GlassCard tone="gold" className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <BadgeCheck className="size-5 text-gold" aria-hidden />
        <h2 className="font-heading text-base font-bold">Leader tools</h2>
      </div>
      <Link
        href="/checkin"
        className="flex h-13 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
      >
        <ScanLine className="size-5" aria-hidden />
        Open check-in
      </Link>
      <div className="grid grid-cols-3 gap-2">
        <ToolLink href="/squad/leader" icon={<ClipboardCheck className="size-5" aria-hidden />} label={onlyGifts ? "Approve gifts" : "Approvals"} badge={approvals} />
        <ToolLink href="/squad/invite" icon={<UserPlus className="size-5" aria-hidden />} label="Invite" />
        <ToolLink href="/squad/settings" icon={<Settings className="size-5" aria-hidden />} label="Settings" />
      </div>
    </GlassCard>
  );
}

function ToolLink({ href, icon, label, badge }: { href: string; icon: ReactNode; label: string; badge?: number }) {
  return (
    <Link
      href={href}
      className="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-background/50 px-2 py-2 text-center text-sm font-semibold outline-none transition-colors hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
    >
      {icon}
      {label}
      {badge ? (
        <span
          className="absolute top-1.5 right-2 grid min-w-5 place-items-center rounded-full bg-gold-fill px-1.5 text-[11px] font-bold text-midnight tabular-nums"
          aria-label={`${badge} waiting`}
          data-testid="approvals-count"
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

function NoSquad({ leader }: { leader: boolean }) {
  return (
    <div className="space-y-4">
      {leader ? (
        <EmptyState
          icon={<UsersRound />}
          title="Start your squad"
          body="Pick the masjid and a meeting point, and Saff fetches the prayer times. Then share the invite on WhatsApp."
          action={
            <Link
              href="/squad/new"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep px-6 font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
            >
              <Plus className="size-5" aria-hidden />
              Start a squad
            </Link>
          }
        />
      ) : (
        <EmptyState
          icon={<UsersRound />}
          title="Nobody walks to Fajr alone"
          body="Get the code from your squad leader, or tap the link they sent."
        />
      )}
      <GlassCard>
        <CodeEntry />
      </GlassCard>
    </div>
  );
}

async function ParentHome({ user, rides }: { user: CurrentUser; rides: boolean }) {
  const children = await db.user.findMany({
    where: { guardianId: user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, avatarSeed: true, memberships: { select: { squad: { select: { name: true } } } } },
  });
  if (children.length === 0) {
    return (
      <EmptyState
        icon={<Baby />}
        title="Add your child"
        body="Make their login and add them to a squad. Joining through you counts as your consent."
        action={
          <Link href="/me/children" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald px-6 font-bold text-primary-foreground">
            <Plus className="size-5" aria-hidden />
            Add a child
          </Link>
        }
      />
    );
  }
  return (
    <>
      {rides && (
        <Link
          href="/rides"
          className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald/12 text-emerald" aria-hidden>
            <Car className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-base font-bold">Saath Chalo rides</span>
            <span className="block text-sm text-muted-foreground">Lifts to the masjid with parents you’ve met</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}
      <GlassCard className="space-y-3 p-4">
        <h2 className="px-1 font-heading text-base font-bold">Your children</h2>
        <ul className="space-y-2">
          {children.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-background/50 px-3 py-2">
              <Avatar seed={c.avatarSeed} name={c.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {c.memberships.map((m) => m.squad.name).join(", ") || "Not in a squad yet"}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <Link
          href="/me/children"
          className="flex min-h-12 items-center justify-between rounded-2xl px-1 text-base font-semibold text-emerald outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Manage children and consent
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </GlassCard>
    </>
  );
}

function SupporterHome({ partner }: { partner: boolean }) {
  return (
    <EmptyState
      icon={<HandHeart />}
      title={partner ? "Feed the squad this Ramadan" : "Back the youth this Ramadan"}
      body="Give Eidi, an iftar or a suhoor to a squad. The leader says yes first. You only see the squad name, never the youth."
      action={
        <Link
          href="/rewards/new"
          className="inline-flex min-h-14 items-center gap-2 rounded-full bg-gold-fill px-7 text-lg font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(250_204_21/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          <Gift className="size-5" aria-hidden />
          Offer a gift
        </Link>
      }
    />
  );
}

function AccountRow({ canSwitch }: { canSwitch: boolean }) {
  const btn =
    "glass flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]";
  return (
    <div className={cn("grid gap-3", canSwitch ? "grid-cols-2" : "grid-cols-1")}>
      {canSwitch && (
        <Link href="/me/role" className={btn}>
          <ArrowLeftRight className="size-4" aria-hidden />
          Switch role
        </Link>
      )}
      <form action={logout}>
        <button type="submit" className={btn}>
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </form>
    </div>
  );
}
