import type { Prayer } from "@prisma/client";
import { CheckCircle2, ChevronRight, Clock3, GraduationCap, HandHeart, Lock, Plus, ScanLine, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/saff/avatar";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { PointsPill } from "@/components/saff/points-pill";
import { SaffRow } from "@/components/saff/saff-row";
import { SegmentedTabs } from "@/components/saff/segmented-tabs";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser, type CurrentUser } from "@/lib/auth/current-user";
import { currentSlot, rowMembers, slotRow, type CurrentSlot } from "@/lib/checkin";
import { isWindowOpen } from "@/lib/checkin-window";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { formatTime } from "@/lib/format";
import { checkInPoints } from "@/lib/points";
import { PRAYER_LABELS, activeChallenge, dateKeyIn, scheduledPrayers, slotClosesAt } from "@/lib/schedule";
import { getLedSquad, getMySquad } from "@/lib/squads";
import { cn } from "@/lib/utils";
import { PageHeader } from "../squad/page-header";
import { DemoScanButton, DemoWindowSwitch, RemoveButton, RollCall } from "./checkin-controls";
import { LiveQr } from "./live-qr";
import { ScanIllustration } from "./scan-illustration";

export const metadata: Metadata = { title: "Check-in" };

export default async function CheckInPage({ searchParams }: PageProps<"/checkin">) {
  const [user, sp, f] = await Promise.all([requireUser(), searchParams, loadFeatures()]);
  if (user.activeRole === "LEADER") return <LeaderCheckIn user={user} tab={typeof sp.tab === "string" ? sp.tab : undefined} />;
  if (user.activeRole === "MEMBER") return <MemberCheckIn user={user} school={f.schoolCheckin} />;
  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Check-in" />
      <EmptyState
        icon={<HandHeart />}
        title="Check-in is for the squad"
        body="Youth scan their leader's code at the masjid. Switch role if you're also in a squad."
      />
    </PageTransition>
  );
}

type Squadish = { timezone: string; country: string; isDemo: boolean };

function SlotStatus({ current, squad, now }: { current: CurrentSlot; squad: Squadish; now: Date }) {
  const { slot } = current;
  const t = (d: Date) => formatTime(d, squad.timezone, squad.country);
  const tomorrow = slot.date !== dateKeyIn(squad.timezone, now);
  const label = PRAYER_LABELS[slot.prayer];
  return (
    <GlassCard tone={current.open ? "emerald" : "sky"} className="space-y-3" data-testid="slot-status">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">{tomorrow ? "Tomorrow" : "Today"}</p>
          <h2 className="font-heading text-[34px] leading-none font-extrabold">{label}</h2>
        </div>
        <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-1 text-right text-sm tabular-nums">
          <dt className="text-muted-foreground">Adhan</dt>
          <dd className="font-semibold">{t(slot.adhanAt)}</dd>
          <dt className="text-muted-foreground">Iqamah</dt>
          <dd className="font-bold text-emerald">{t(slot.iqamahAt)}</dd>
        </dl>
      </div>
      <p
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-base font-semibold",
          current.demoOpen
            ? "bg-gold/15 text-gold ring-1 ring-gold/35 light:bg-gold-fill light:text-midnight"
            : current.open
              ? "bg-emerald/12 text-emerald ring-1 ring-emerald/30"
              : "bg-foreground/8 text-muted-foreground",
        )}
        data-testid="window-state"
      >
        {current.open ? (
          <span className="relative flex size-2.5" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-current" />
          </span>
        ) : (
          <Clock3 className="size-4" aria-hidden />
        )}
        {current.demoOpen && slot.demoOpenUntil
          ? `Demo window · open till ${t(slot.demoOpenUntil)}`
          : current.open
            ? `Check-in open · closes ${t(slotClosesAt(slot))}`
            : `Opens at adhan · ${t(slot.adhanAt)}`}
      </p>
    </GlassCard>
  );
}

async function LeaderCheckIn({ user, tab }: { user: CurrentUser; tab?: string }) {
  const squad = await getLedSquad(user.id);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Check-in" />
        <EmptyState
          icon={<UsersRound />}
          title="Start a squad first"
          body="Your live code shows up here at every adhan."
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
  const now = new Date();
  const current = await currentSlot(squad, now);
  if (!current) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Check-in" subtitle={squad.name} />
        <EmptyState icon={<Clock3 />} title="No prayer times yet" body="We couldn't reach the prayer times service. Try again in a minute." />
      </PageTransition>
    );
  }
  const [row, members] = await Promise.all([slotRow(current.slot.id), rowMembers(squad.id)]);
  const label = PRAYER_LABELS[current.slot.prayer];
  const people = members.map((m) => m.user);

  const live = (
    <div className="space-y-4">
      {current.open ? (
        <GlassCard className="space-y-1 pt-6">
          <LiveQr squadId={squad.id} prayer={label} />
          <p className="pt-2 text-center text-base text-muted-foreground">Your squad scans this with their camera app.</p>
        </GlassCard>
      ) : (
        <GlassCard className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="grid size-16 place-items-center rounded-2xl bg-foreground/8 text-muted-foreground" aria-hidden>
            <Lock className="size-7" />
          </div>
          <p className="font-heading text-lg font-bold">The code appears at {label} adhan</p>
          <p className="max-w-xs text-base text-muted-foreground">It changes every 30 seconds and works until 20 minutes after iqamah.</p>
        </GlassCard>
      )}
      <LiveList row={row} capacity={people.length} />
    </div>
  );

  return (
    <PageTransition className="space-y-5">
      <AutoRefresh />
      <PageHeader title="Check-in" subtitle={squad.name} back={{ href: "/home", label: "Home" }} />
      <SlotStatus current={current} squad={squad} now={now} />
      <SegmentedTabs
        label="Check-in mode"
        defaultValue={tab}
        tabs={[
          { value: "code", label: "Live code", content: live },
          {
            value: "rollcall",
            label: (
              <>
                Roll call{" "}
                <span className="tabular-nums opacity-80">
                  · {row.length}/{people.length}
                </span>
              </>
            ),
            content: (
              <div className="space-y-3">
                <p className="glass rounded-2xl px-4 py-2.5 text-base text-muted-foreground">
                  {current.open || current.started ? `No phone? Tick who's standing in the row for ${label}.` : `Roll call opens at ${label} adhan.`}
                </p>
                <RollCall slotId={current.slot.id} members={people} present={row.map((r) => r.user.id)} enabled={current.open || current.started} />
              </div>
            ),
          },
        ]}
      />
      {squad.isDemo && (
        <GlassCard tone="gold" className="p-4">
          <DemoWindowSwitch on={current.demoOpen} prayer={label} />
        </GlassCard>
      )}
    </PageTransition>
  );
}

function LiveList({ row, capacity }: { row: Awaited<ReturnType<typeof slotRow>>; capacity: number }) {
  return (
    <GlassCard className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-heading text-base font-bold">In the row</h3>
        <p data-small-label className="text-sm font-semibold text-muted-foreground tabular-nums" data-testid="row-count">
          {row.length}/{capacity}
        </p>
      </div>
      <SaffRow members={row.map((r) => ({ id: r.user.id, name: r.user.name, avatarSeed: r.user.avatarSeed }))} capacity={Math.min(capacity, 10)} />
      {row.length > 0 && (
        <ul className="divide-y divide-border" aria-label="Checked in" data-testid="live-list">
          {row.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <Avatar seed={r.user.avatarSeed} name="" size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.user.name}</span>
                <span className="block text-xs text-muted-foreground">{r.method === "ROLLCALL" ? "Roll call" : "Scanned the code"}</span>
              </span>
              <PointsPill points={r.points} variant="delta" size="sm" />
              <RemoveButton checkInId={r.id} name={r.user.name} />
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}

async function MemberCheckIn({ user, school }: { user: CurrentUser; school: boolean }) {
  const squad = await getMySquad(user);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Check-in" />
        <EmptyState
          icon={<UsersRound />}
          title="Join a squad first"
          body="Get the code from your squad leader. Then you scan in at the masjid."
          action={
            <Link href="/home" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald px-5 font-semibold text-primary-foreground">
              Enter a code
            </Link>
          }
        />
      </PageTransition>
    );
  }
  const now = new Date();
  const current = await currentSlot(squad, now);
  const today = dateKeyIn(squad.timezone, now);
  const todays = await db.prayerSlot.findMany({
    where: { squadId: squad.id, date: today, prayer: { in: scheduledPrayers(squad, activeChallenge(squad.challenges, today), today) } },
    orderBy: { adhanAt: "asc" },
    include: { checkIns: { where: { userId: user.id }, select: { points: true, removedAt: true } } },
  });
  const mineNow = current ? await db.checkIn.findUnique({ where: { slotId_userId: { slotId: current.slot.id, userId: user.id } } }) : null;
  const t = (d: Date) => formatTime(d, squad.timezone, squad.country);

  return (
    <PageTransition className="space-y-5">
      <AutoRefresh intervalMs={10_000} />
      <PageHeader title="Check-in" subtitle={squad.name} />
      {current && <SlotStatus current={current} squad={squad} now={now} />}

      <GlassCard className="space-y-4 text-center">
        <ScanIllustration className="mx-auto h-36 w-auto" />
        {mineNow && !mineNow.removedAt ? (
          <div className="space-y-1">
            <p className="inline-flex items-center gap-2 font-heading text-lg font-bold text-emerald">
              <CheckCircle2 className="size-5" aria-hidden />
              You&apos;re in the row for {PRAYER_LABELS[current!.slot.prayer]}
            </p>
            <p className="text-base text-muted-foreground">+{mineNow.points} points. See you at the next one.</p>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="font-heading text-lg font-bold">Check in: scan the code on your leader&apos;s phone</p>
            <p className="text-base text-muted-foreground">Open your camera app and point it at the code. The link brings you back here.</p>
          </div>
        )}
        {squad.isDemo && !(mineNow && !mineNow.removedAt) && (
          <div className="space-y-2 border-t border-border pt-4">
            <DemoScanButton enabled={!!current?.open} />
            <p data-small-label className="text-xs text-muted-foreground">
              {current?.open ? "Testing on one phone? This fetches the leader's live code for you." : "Ask the leader to open the demo window first."}
            </p>
          </div>
        )}
      </GlassCard>

      <GlassCard className="space-y-3 p-4">
        <h3 className="px-1 font-heading text-base font-bold">Today</h3>
        {todays.length === 0 ? (
          <p className="px-1 text-base text-muted-foreground">No squad prayers on the schedule today.</p>
        ) : (
          <ul className="space-y-2" aria-label="Today's prayers">
            {todays.map((s) => {
              const mine = s.checkIns[0] && !s.checkIns[0].removedAt ? s.checkIns[0] : null;
              const open = isWindowOpen(s, squad, now);
              const past = !open && slotClosesAt(s) < now;
              return (
                <li key={s.id} className="flex min-h-12 items-center gap-3 rounded-2xl bg-background/50 px-3 py-2">
                  <PrayerDot prayer={s.prayer} done={!!mine} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{PRAYER_LABELS[s.prayer]}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">Iqamah {t(s.iqamahAt)}</span>
                  </span>
                  {mine ? (
                    <PointsPill points={mine.points} variant="delta" size="sm" label="prayed together" />
                  ) : open ? (
                    <span className="text-xs font-bold text-emerald">Open now</span>
                  ) : past ? (
                    <span className="text-xs text-muted-foreground">Closed</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">+{checkInPoints(s.prayer, "QR")} pts</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      {school && (
        <Link
          href="/checkin/school"
          className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald/12 text-emerald" aria-hidden>
            <GraduationCap className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Prayed at school or uni?</span>
            <span className="block text-xs text-muted-foreground">Dhuhr or Asr in your prayer room · +5, confirmed by your MSA lead</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </PageTransition>
  );
}

function PrayerDot({ prayer, done }: { prayer: Prayer; done: boolean }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold",
        done ? "bg-emerald text-primary-foreground" : "bg-foreground/8 text-muted-foreground",
      )}
      aria-hidden
    >
      {done ? <ScanLine className="size-4" /> : PRAYER_LABELS[prayer].slice(0, 1)}
    </span>
  );
}
