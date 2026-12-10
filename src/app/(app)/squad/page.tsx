import { BadgeCheck, ClipboardCheck, HeartHandshake, TrendingUp, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CodeEntry } from "@/components/saff/code-entry";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { NiyyahLine } from "@/components/saff/niyyah-line";
import { PageTransition } from "@/components/saff/page-transition";
import { SaffRow } from "@/components/saff/saff-row";
import { SegmentedTabs } from "@/components/saff/segmented-tabs";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser } from "@/lib/auth/current-user";
import { currentSlot, rowMembers, slotRow } from "@/lib/checkin";
import { loadFeatures } from "@/lib/features";
import { formatTime } from "@/lib/format";
import { niyyahFor } from "@/lib/niyyah";
import { PRAYER_LABELS, dateKeyIn } from "@/lib/schedule";
import { loadBoard, loadSquadVsSquad } from "@/lib/squad-stats";
import { getMySquad } from "@/lib/squads";
import { cn } from "@/lib/utils";
import { LeaderboardList } from "./leaderboard-list";
import { PageHeader } from "./page-header";

export const metadata: Metadata = { title: "Squad" };

export default async function SquadPage({ searchParams }: PageProps<"/squad">) {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  const [squad, sp] = await Promise.all([getMySquad(user), searchParams]);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Squad" />
        <EmptyState
          icon={<UsersRound />}
          title={user.activeRole === "LEADER" ? "Start your squad" : "No squad yet"}
          body={
            user.activeRole === "LEADER"
              ? "Pick the masjid and a meeting point, then invite your squad."
              : "Your row (saff) and the leaderboard show up once you join."
          }
          action={
            user.activeRole === "LEADER" ? (
              <Link href="/squad/new" className="inline-flex min-h-12 items-center rounded-full bg-emerald px-5 font-semibold text-primary-foreground">
                Start a squad
              </Link>
            ) : undefined
          }
        />
        {user.activeRole !== "LEADER" && (
          <GlassCard>
            <CodeEntry />
          </GlassCard>
        )}
      </PageTransition>
    );
  }

  const now = new Date();
  const isLeader = squad.leaderId === user.id && user.activeRole === "LEADER";
  const [board, current, members] = await Promise.all([
    loadBoard(squad, user.id, now, { includeBonus: f.bonusPoints, comeback: f.comeback }),
    currentSlot(squad, now),
    rowMembers(squad.id),
  ]);
  const [row, versus] = await Promise.all([
    current ? slotRow(current.slot.id) : [],
    f.squadVsSquad ? loadSquadVsSquad(squad, board.period, f.bonusPoints) : [],
  ]);
  const today = dateKeyIn(squad.timezone, now);
  const niyyah = niyyahFor(`${squad.id}:${today}`);
  const t = (d: Date) => formatTime(d, squad.timezone, squad.country);
  const tab = typeof sp.tab === "string" ? sp.tab : undefined;

  const saff = (
    <div className="space-y-4">
      <GlassCard className="space-y-4" data-testid="saff-row">
        {current ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
                  {current.open ? "In the row now" : current.slot.date === today ? "Up next" : "Tomorrow"}
                </p>
                <h2 className="font-heading text-2xl font-extrabold">{PRAYER_LABELS[current.slot.prayer]}</h2>
              </div>
              <p data-small-label className="text-sm font-semibold text-muted-foreground tabular-nums">
                {row.length}/{members.length} · iqamah {t(current.slot.iqamahAt)}
              </p>
            </div>
            <SaffRow
              members={row.map((r) => ({ id: r.user.id, name: r.user.name, avatarSeed: r.user.avatarSeed, isYou: r.user.id === user.id }))}
              capacity={Math.min(members.length, 10)}
            />
            <p className="text-center text-base text-muted-foreground">Every check-in fills a spot. An empty spot means “save their place”.</p>
          </>
        ) : (
          <p className="text-base text-muted-foreground">Prayer times are on their way.</p>
        )}
      </GlassCard>
      <GlassCard className="flex items-center gap-4">
        <LanternStreak streak={board.squadStreak} size={56} showLabel={false} />
        <div className="min-w-0 flex-1">
          <p className="font-heading text-lg font-bold" data-testid="squad-streak">
            {board.squadStreak > 0 ? `${board.squadStreak} day squad streak` : "Light the squad lantern"}
          </p>
          <p className="text-base text-muted-foreground">A day counts when most of the squad (60%) prays together.</p>
        </div>
      </GlassCard>
    </div>
  );

  const leaderboard = (
    <div className="space-y-4">
      <p data-small-label className="glass flex items-center justify-between rounded-full px-4 py-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{board.period.label}</span>
        <span>{f.bonusPoints ? "Prayer + bonus points" : "Prayer points"}</span>
      </p>
      {board.rows.length === 0 ? (
        <EmptyState icon={<UsersRound />} title="Nobody here yet" body="Share the invite and the board fills up." />
      ) : (
        <LeaderboardList rows={board.rows} />
      )}
      <GlassCard tone="gold">
        <NiyyahLine arabic={niyyah.arabic} english={niyyah.english} source={niyyah.source} />
      </GlassCard>
    </div>
  );

  const vs = (
    <div className="space-y-3">
      <p data-small-label className="glass rounded-full px-4 py-2 text-center text-sm text-muted-foreground">Squad totals only. No names ever leave your squad.</p>
      <ol className="space-y-2" aria-label="Squad vs squad" data-testid="squad-vs-squad">
        {versus.map((s) => (
          <li
            key={s.id}
            className={cn(
              "glass flex min-h-16 items-center gap-3 rounded-2xl px-3 py-2",
              s.isMine && "shadow-[0_0_0_1.5px_rgb(250_204_21/0.7),0_12px_30px_-14px_rgb(250_204_21/0.6)]",
            )}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/8 text-sm font-extrabold tabular-nums" aria-label={`Rank ${s.rank}`}>
              {s.rank}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-semibold">
                {s.name}
                {s.isMine && <span className="ml-1.5 text-xs font-bold whitespace-nowrap text-gold">Your squad</span>}
              </span>
              <span className="block truncate text-xs text-muted-foreground tabular-nums">
                {s.city} · {s.total.toLocaleString("en-GB")} pts total
              </span>
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block font-heading text-xl leading-none font-extrabold">{s.perMember}</span>
              <span className="text-[11px] text-muted-foreground">per member</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <PageTransition className="space-y-5">
      <AutoRefresh />
      <PageHeader
        title={squad.name}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            {squad.masjidName} · led by {squad.leader.name}
            {squad.leader.masjidApproved && (
              <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-semibold text-sky-ink">
                <BadgeCheck className="size-3.5" aria-hidden />
                masjid-approved
              </span>
            )}
          </span>
        }
      />

      {f.comeback && board.comeback && (
        <GlassCard tone="emerald" className="space-y-2" data-testid="comeback">
          <p data-small-label className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-emerald uppercase">
            <TrendingUp className="size-4" aria-hidden />
            Only you see this
          </p>
          <p className="font-heading text-lg leading-snug font-bold">Don&apos;t lose hope. You can still go above them.</p>
          <p className="text-base font-semibold" data-testid="comeback-text">
            {board.comeback.text}
          </p>
        </GlassCard>
      )}

      {isLeader && (
        <Link
          href="/squad/leader"
          className="glass flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
        >
          <ClipboardCheck className="size-5 text-gold" aria-hidden />
          <span className="flex-1">Leader dashboard</span>
          <span className="text-sm text-muted-foreground">{f.bonusPoints ? "bonus · approvals · roll call" : "approvals · roll call"}</span>
        </Link>
      )}

      <SegmentedTabs
        label="Squad views"
        defaultValue={tab}
        tabs={[
          { value: "saff", label: "Your row (saff)", content: saff },
          { value: "leaderboard", label: "Leaderboard", content: leaderboard },
          ...(f.squadVsSquad
            ? [
                {
                  value: "versus",
                  label: (
                    <>
                      <HeartHandshake className="size-4" aria-hidden />
                      vs squads
                    </>
                  ),
                  content: vs,
                },
              ]
            : []),
        ]}
      />
    </PageTransition>
  );
}
