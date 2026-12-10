import { ClipboardList, Gift, GraduationCap, Plus, ScanLine, Settings, Sparkles, UserPlus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/saff/avatar";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser } from "@/lib/auth/current-user";
import { rowMembers } from "@/lib/checkin";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { forfeitByTitle } from "@/lib/forfeits";
import { dailyBonusCap } from "@/lib/points";
import { triggerLabel } from "@/lib/rewards";
import { PRAYER_LABELS, activeChallenge, dateKeyIn, scheduledPrayers, weekdayOf } from "@/lib/schedule";
import { getLedSquad } from "@/lib/squads";
import { DecideButtons } from "../../checkin/school/school-controls";
import { DecidePledgeButtons } from "../../rewards/controls";
import { PageHeader } from "../page-header";
import { BonusRoster, ConfirmForfeitButton } from "./leader-controls";

export const metadata: Metadata = { title: "Leader dashboard" };

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function LeaderDashboardPage() {
  const [user, f] = await Promise.all([requireUser("LEADER"), loadFeatures()]);
  const squad = await getLedSquad(user.id);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Leader dashboard" back={{ href: "/home", label: "Home" }} />
        <EmptyState
          icon={<UsersRound />}
          title="Start a squad first"
          body="Approvals and roll call live here once your squad is set up."
          action={
            <Link href="/squad/new" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald px-5 font-semibold text-primary-foreground">
              <Plus className="size-4" aria-hidden />
              Start a squad
            </Link>
          }
        />
      </PageTransition>
    );
  }

  const today = dateKeyIn(squad.timezone);
  const cap = dailyBonusCap(scheduledPrayers(squad, activeChallenge(squad.challenges, today), today));
  const [members, bonusToday, excusedToday, forfeits, school, pledges] = await Promise.all([
    rowMembers(squad.id),
    f.bonusPoints ? db.bonusAward.groupBy({ by: ["userId"], where: { squadId: squad.id, date: today }, _sum: { points: true } }) : [],
    db.excuse.findMany({ where: { squadId: squad.id, date: today }, select: { userId: true } }),
    f.forfeits
      ? db.forfeit.findMany({
          where: { squadId: squad.id, status: "DONE_BY_MEMBER" },
          include: { user: { select: { name: true, avatarSeed: true } }, slot: { select: { date: true, prayer: true } } },
          orderBy: { slot: { adhanAt: "desc" } },
        })
      : [],
    f.schoolCheckin
      ? db.schoolCheckInRequest.findMany({
          where: { squadId: squad.id, status: "PENDING", date: today },
          include: { user: { select: { name: true, avatarSeed: true } } },
          orderBy: { createdAt: "asc" },
        })
      : [],
    db.pledge.findMany({
      where: { squadId: squad.id, status: "PENDING_APPROVAL" },
      include: { giver: { select: { name: true, businessName: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const bonusBy = new Map(bonusToday.map((b) => [b.userId, b._sum.points ?? 0]));
  const excused = new Set(excusedToday.map((e) => e.userId));
  const approvals = forfeits.length + school.length + pledges.length;
  const approvalsTitle = f.forfeits || f.schoolCheckin ? "Approvals" : "Gifts to approve";

  return (
    <PageTransition className="space-y-6">
      <AutoRefresh intervalMs={10_000} />
      <PageHeader title="Leader dashboard" subtitle={squad.name} back={{ href: "/home", label: "Home" }} />

      <div className="grid grid-cols-4 gap-2">
        <Tool href="/checkin?tab=rollcall" icon={<ClipboardList className="size-5" aria-hidden />} label="Roll call" />
        <Tool href="/checkin" icon={<ScanLine className="size-5" aria-hidden />} label="Live code" />
        <Tool href="/squad/invite" icon={<UserPlus className="size-5" aria-hidden />} label="Invite" />
        <Tool href="/squad/settings" icon={<Settings className="size-5" aria-hidden />} label="Schedule" />
      </div>

      <section className="space-y-3" aria-labelledby="approvals">
        {approvals === 0 ? (
          <GlassCard className="space-y-1">
            <SectionTitle id="approvals">{approvalsTitle}</SectionTitle>
            <p className="text-base text-muted-foreground">All clear. Nothing waiting on you.</p>
          </GlassCard>
        ) : (
          <GlassCard className="space-y-3 p-3" data-testid="approvals">
            <div className="px-2 pt-1">
              <SectionTitle id="approvals" count={approvals}>
                {approvalsTitle}
              </SectionTitle>
            </div>
            <ul className="space-y-2">
              {forfeits.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-background/50 px-3 py-2.5">
                  <Avatar seed={f.user.avatarSeed} name="" size="sm" />
                  <span className="min-w-0 flex-1 basis-52">
                    <span className="block truncate font-semibold">
                      {forfeitByTitle(f.task)?.emoji ?? "🤲"} {f.task}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {f.user.name} · khidmah for {DAY[weekdayOf(f.slot.date)]} {PRAYER_LABELS[f.slot.prayer]}
                    </span>
                  </span>
                  <div className="ml-auto">
                    <ConfirmForfeitButton forfeitId={f.id} name={f.user.name} />
                  </div>
                </li>
              ))}
              {school.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-background/50 px-3 py-2.5">
                  <Avatar seed={r.user.avatarSeed} name="" size="sm" />
                  <span className="min-w-0 flex-1 basis-52">
                    <span className="flex items-center gap-1.5 truncate font-semibold">
                      <GraduationCap className="size-4 shrink-0 text-emerald" aria-hidden />
                      {PRAYER_LABELS[r.prayer]} at school
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{r.user.name} · +5 if you confirm</span>
                  </span>
                  <div className="ml-auto">
                    <DecideButtons requestId={r.id} name={r.user.name} />
                  </div>
                </li>
              ))}
              {pledges.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-background/50 px-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold/15 text-gold" aria-hidden>
                    <Gift className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 basis-52">
                    <span className="block leading-snug font-semibold">{p.description}</span>
                    <span className="block text-sm text-muted-foreground">
                      {p.giver.businessName ?? p.giver.name}
                      {p.anonymous ? " (anonymous)" : ""} · {triggerLabel(p)}
                    </span>
                  </span>
                  <div className="ml-auto">
                    <DecidePledgeButtons pledgeId={p.id} label={`gift: ${p.description}`} />
                  </div>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="bonus">
        <div className="space-y-1 px-1">
          <SectionTitle id="bonus" icon={<Sparkles className="size-4 text-gold" aria-hidden />}>
            {f.bonusPoints ? "Award a bonus" : "Excuse a day (private)"}
          </SectionTitle>
          <p className="text-base text-muted-foreground">
            {f.bonusPoints
              ? `Quran, helping out, a friend brought along. Up to ${cap} bonus pts each today, so praying together stays the main thing.`
              : "Ill, travelling or exams? An excused day keeps their streak. Only you see why."}
          </p>
        </div>
        <BonusRoster
          bonusEnabled={f.bonusPoints}
          cap={cap}
          members={members.map((m) => ({
            id: m.user.id,
            name: m.user.name,
            avatarSeed: m.user.avatarSeed,
            bonusToday: bonusBy.get(m.user.id) ?? 0,
            excusedToday: excused.has(m.user.id),
          }))}
        />
      </section>
    </PageTransition>
  );
}

function SectionTitle({ id, children, count, icon }: { id: string; children: ReactNode; count?: number; icon?: ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2 font-heading text-lg font-bold">
      {icon}
      {children}
      {count ? (
        <span className="grid min-w-6 place-items-center rounded-full bg-gold-fill px-2 text-xs font-bold text-midnight tabular-nums" data-testid="approvals-total">
          {count}
        </span>
      ) : null}
    </h2>
  );
}

function Tool({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="glass flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2 text-center text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
    >
      {icon}
      {label}
    </Link>
  );
}
