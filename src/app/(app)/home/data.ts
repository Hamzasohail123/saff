import type { Prayer, PrayerSlot } from "@prisma/client";
import { getPrayerDay } from "@/lib/aladhan";
import type { CurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import type { Features } from "@/lib/features";
import { formatTime } from "@/lib/format";
import {
  activeChallenge,
  addDays,
  challengeDay,
  dateKeyIn,
  daysBetween,
  ensureSlots,
  PRAYER_LABELS,
  slotClosesAt,
  upcomingChallenge,
  weekdayOf,
} from "@/lib/schedule";
import { loadSquadRewards, waitingCount } from "@/lib/rewards-data";
import { memberMisses } from "@/lib/squad-stats";
import type { MySquad } from "@/lib/squads";
import { personalStreak } from "@/lib/streaks";
import type { ForfeitCardData } from "./forfeit-card";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const STREAK_LOOKBACK_DAYS = 120;

export { formatTime };

async function safeEnsure(squadId: string, dateKey: string) {
  try {
    return await ensureSlots(squadId, dateKey);
  } catch (e) {
    console.warn("ensureSlots failed:", e);
    return db.prayerSlot.findMany({ where: { squadId, date: dateKey }, orderBy: { adhanAt: "asc" } });
  }
}

export interface NextPrayer {
  slot: PrayerSlot;
  label: string;
  day: "today" | "tomorrow";
  adhan: string;
  iqamah: string;
  phase: "upcoming" | "adhan" | "jamaah";
}

/** The first slot whose check-in window is still open today, else tomorrow's first. */
async function nextPrayer(squad: MySquad, today: string, now: Date): Promise<NextPrayer | null> {
  const todays = await safeEnsure(squad.id, today);
  let slot = todays.find((s) => slotClosesAt(s) > now);
  let day: NextPrayer["day"] = "today";
  if (!slot) {
    slot = (await safeEnsure(squad.id, addDays(today, 1)))[0];
    day = "tomorrow";
  }
  if (!slot) return null;
  const phase = now < slot.adhanAt ? "upcoming" : now < slot.iqamahAt ? "adhan" : "jamaah";
  return {
    slot,
    label: PRAYER_LABELS[slot.prayer as Prayer],
    day,
    adhan: formatTime(slot.adhanAt, squad.timezone, squad.country),
    iqamah: formatTime(slot.iqamahAt, squad.timezone, squad.country),
    phase,
  };
}

export async function loadSquadHome(user: CurrentUser, squad: MySquad, features: Features) {
  const now = new Date();
  const today = dateKeyIn(squad.timezone, now);
  // Rewards don't depend on anything below, so they load alongside the rest
  const rewardsP = squad.membership.isLeader ? null : loadSquadRewards(squad, { now });
  const next = await nextPrayer(squad, today, now);
  const since = dateKeyIn(squad.timezone, squad.membership.joinedAt);
  const lookback = addDays(today, -STREAK_LOOKBACK_DAYS);
  const from = since > lookback ? since : lookback;

  const [memberCount, pings, myCheckIns, excuses, scheduledDays, bonusToday, prayerDay, approvals] = await Promise.all([
    db.squadMember.count({ where: { squadId: squad.id } }),
    next
      ? db.goingPing.findMany({
          where: { slotId: next.slot.id },
          orderBy: { createdAt: "asc" },
          select: { mode: true, user: { select: { id: true, name: true, avatarSeed: true } } },
        })
      : [],
    db.checkIn.findMany({
      where: { userId: user.id, removedAt: null, slot: { squadId: squad.id, date: { gte: from } } },
      select: { points: true, slot: { select: { date: true } } },
    }),
    db.excuse.findMany({ where: { squadId: squad.id, userId: user.id, date: { gte: from } }, select: { date: true } }),
    db.prayerSlot.findMany({ where: { squadId: squad.id, date: { gte: from, lte: today } }, distinct: ["date"], select: { date: true } }),
    features.bonusPoints
      ? db.bonusAward.aggregate({ where: { squadId: squad.id, userId: user.id, date: today }, _sum: { points: true } })
      : null,
    getPrayerDay(squad, today),
    user.activeRole === "LEADER" && squad.leaderId === user.id
      ? Promise.all([
          features.forfeits ? db.forfeit.count({ where: { squadId: squad.id, status: "DONE_BY_MEMBER" } }) : 0,
          features.schoolCheckin ? db.schoolCheckInRequest.count({ where: { squadId: squad.id, status: "PENDING" } }) : 0,
          db.pledge.count({ where: { squadId: squad.id, status: "PENDING_APPROVAL" } }),
        ]).then((counts) => counts.reduce((a, b) => a + b, 0))
      : null,
  ]);

  const streak = personalStreak({
    today,
    since: from,
    attended: new Set(myCheckIns.map((c) => c.slot.date)),
    excused: new Set(excuses.map((e) => e.date)),
    scheduled: new Set(scheduledDays.map((d) => d.date)),
  });
  const todayPoints =
    myCheckIns.filter((c) => c.slot.date === today).reduce((sum, c) => sum + c.points, 0) + (bonusToday?._sum.points ?? 0);

  const mine = pings.find((p) => p.user.id === user.id);
  const challenge = activeChallenge(squad.challenges, today);
  const upcoming = upcomingChallenge(squad.challenges, today);
  const challengeCard = challenge
    ? {
        title: challenge.title,
        day: challengeDay(challenge, today),
        total: challenge.days,
        countdown: challenge.eidDate
          ? { days: daysBetween(today, challenge.eidDate), to: "Eid" }
          : upcoming
            ? { days: daysBetween(today, upcoming.startDate), to: upcoming.title.toLowerCase().includes("ramadan") ? "Ramadan" : upcoming.title }
            : { days: challenge.days - challengeDay(challenge, today), to: "the finish" },
      }
    : upcoming
      ? {
          title: upcoming.title,
          day: 0,
          total: upcoming.days,
          countdown: { days: daysBetween(today, upcoming.startDate), to: upcoming.title.toLowerCase().includes("ramadan") ? "Ramadan" : "the start" },
        }
      : null;

  const hijri = prayerDay?.hijri && next?.day === "today" ? prayerDay.hijri : null;

  // Private khidmah card: computed only for the member themself (D16)
  let forfeit: ForfeitCardData | null = null;
  if (features.forfeits && !squad.membership.isLeader) {
    const misses = await memberMisses(squad, user.id, now, 3);
    const when = (date: string) =>
      date === today ? "today's" : date === addDays(today, -1) ? "yesterday's" : `${WEEKDAYS[weekdayOf(date)]}'s`;
    const leaderName = squad.leader.name.split(" ").find((p) => !/^(ustadh|imam|br\.?|brother|shaykh|sheikh|uncle)$/i.test(p)) ?? "your leader";
    const active = misses.find((m) => m.forfeit && m.forfeit.status !== "CONFIRMED");
    const open = misses.find((m) => m.missed && !m.forfeit);
    if (active?.forfeit) {
      forfeit = {
        kind: "active",
        forfeitId: active.forfeit.id,
        task: active.forfeit.task,
        status: active.forfeit.status as "PICKED" | "DONE_BY_MEMBER",
        prayer: active.label,
        when: when(active.slot.date),
        leader: leaderName,
      };
    } else if (open) {
      forfeit = { kind: "pick", slotId: open.slot.id, prayer: open.label, when: when(open.slot.date) };
    }
  }

  const rewards = rewardsP ? await rewardsP : null;
  const rewardsWaiting = rewards ? waitingCount(rewards, user.id) : 0;

  return {
    today,
    next,
    rewardsWaiting,
    memberCount,
    myMode: mine?.mode ?? null,
    others: pings.filter((p) => p.user.id !== user.id).map((p) => p.user),
    streak,
    todayPoints,
    challengeCard,
    hijri,
    approvals,
    forfeit,
  };
}
