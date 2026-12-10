/**
 * Server-side loaders for points, ranks, streaks and misses. Misses are computed,
 * never stored, and only ever loaded for the member themself or their leader (D16).
 */
import type { Challenge, Prayer, Squad } from "@prisma/client";
import { isDemoOpen } from "@/lib/checkin-window";
import { comebackMessage, type Comeback } from "@/lib/comeback";
import { db } from "@/lib/db";
import { rankRows, squadVsSquad, sumPoints } from "@/lib/leaderboard";
import { activeChallenge, addDays, dateKeyIn, PRAYER_LABELS, scheduledPrayers, slotClosesAt } from "@/lib/schedule";
import { personalStreak, squadStreak, type SquadDay } from "@/lib/streaks";

type SquadWithChallenges = Squad & { challenges: Challenge[] };

const LOOKBACK_DAYS = 60;

export interface Period {
  from: string;
  to: string;
  label: string;
}

/** Active challenge, else the last 7 days (D14). */
export function leaderboardPeriod(challenges: readonly Challenge[], today: string): Period {
  const c = activeChallenge(challenges, today);
  if (c) return { from: c.startDate, to: addDays(c.startDate, c.days - 1), label: c.title };
  return { from: addDays(today, -6), to: today, label: "Last 7 days" };
}

function isScheduled(squad: SquadWithChallenges, date: string, prayer: Prayer) {
  return scheduledPrayers(squad, activeChallenge(squad.challenges, date), date).includes(prayer);
}

/** Points per member between two date keys (check-ins, plus leader bonuses when that switch is on). */
async function scores(squadId: string, from: string, to: string, includeBonus: boolean): Promise<Map<string, number>> {
  if (to < from) return new Map();
  const [checkIns, bonuses] = await Promise.all([
    db.checkIn.groupBy({
      by: ["userId"],
      where: { removedAt: null, slot: { squadId, date: { gte: from, lte: to } } },
      _sum: { points: true },
    }),
    includeBonus
      ? db.bonusAward.groupBy({ by: ["userId"], where: { squadId, date: { gte: from, lte: to } }, _sum: { points: true } })
      : [],
  ]);
  const rows = (list: { userId: string; _sum: { points: number | null } }[]) => list.map((r) => ({ key: r.userId, points: r._sum.points ?? 0 }));
  return sumPoints(rows(checkIns), rows(bonuses), includeBonus);
}

export interface BoardRow {
  id: string;
  name: string;
  avatarSeed: string;
  points: number;
  rank: number;
  streak: number;
  isYou: boolean;
}

export interface BoardOptions {
  /** FEATURE_BONUS_POINTS: add leader bonuses to the totals. */
  includeBonus: boolean;
  /** FEATURE_COMEBACK: compute the viewer's comeback card. */
  comeback: boolean;
}

/** The in-squad leaderboard, squad streak and (for the viewer only, when switched on) their comeback card. */
export async function loadBoard(squad: SquadWithChallenges, viewerId: string, now: Date, opts: BoardOptions) {
  const today = dateKeyIn(squad.timezone, now);
  const period = leaderboardPeriod(squad.challenges, today);
  const yesterday = addDays(today, -1);
  const since = addDays(today, -LOOKBACK_DAYS);

  const [members, nowScores, yScores, attended, excuses, slots] = await Promise.all([
    db.squadMember.findMany({
      where: { squadId: squad.id, isLeader: false },
      select: { joinedAt: true, user: { select: { id: true, name: true, avatarSeed: true } } },
    }),
    scores(squad.id, period.from, period.to, opts.includeBonus),
    opts.comeback ? scores(squad.id, period.from, yesterday < period.to ? yesterday : period.to, opts.includeBonus) : new Map<string, number>(),
    db.checkIn.findMany({
      where: { removedAt: null, slot: { squadId: squad.id, date: { gte: since, lte: today } } },
      select: { userId: true, slot: { select: { date: true, prayer: true } } },
    }),
    db.excuse.findMany({ where: { squadId: squad.id, date: { gte: since } }, select: { userId: true, date: true } }),
    db.prayerSlot.findMany({ where: { squadId: squad.id, date: { gte: since, lte: today } }, select: { date: true, prayer: true } }),
  ]);

  const scheduledSlots = slots.filter((s) => isScheduled(squad, s.date, s.prayer));
  const scheduledDays = new Set(scheduledSlots.map((s) => s.date));
  const byUser = (rows: { userId: string; date: string }[]) => {
    const m = new Map<string, Set<string>>();
    for (const r of rows) (m.get(r.userId) ?? m.set(r.userId, new Set()).get(r.userId)!).add(r.date);
    return m;
  };
  const attendedBy = byUser(attended.map((a) => ({ userId: a.userId, date: a.slot.date })));
  const excusedBy = byUser(excuses);

  const rows = rankRows(
    members.map((m) => {
      const joined = dateKeyIn(squad.timezone, m.joinedAt);
      return {
        id: m.user.id,
        name: m.user.name,
        avatarSeed: m.user.avatarSeed,
        points: nowScores.get(m.user.id) ?? 0,
        streak: personalStreak({
          today,
          since: joined > since ? joined : since,
          attended: attendedBy.get(m.user.id) ?? new Set(),
          excused: excusedBy.get(m.user.id) ?? new Set(),
          scheduled: scheduledDays,
        }),
        isYou: m.user.id === viewerId,
        joined,
      };
    }),
  );

  // Squad streak: check-ins vs (active, non-excused members × scheduled prayers) per day
  const days = new Map<string, SquadDay>();
  const memberIds = new Set(members.map((m) => m.user.id));
  for (let d = since; d <= today; d = addDays(d, 1)) {
    const prayers = scheduledSlots.filter((s) => s.date === d).length;
    const active = rows.filter((r) => r.joined <= d && !excusedBy.get(r.id)?.has(d)).length;
    const hits = attended.filter((a) => a.slot.date === d && memberIds.has(a.userId) && isScheduled(squad, d, a.slot.prayer)).length;
    days.set(d, { checkIns: hits, expected: prayers * active });
  }
  const squadStreakDays = squadStreak({ today, since, days });

  // Comeback: only computed for the viewer, from numbers only
  let comeback: Comeback | null = null;
  const me = rows.find((r) => r.isYou);
  if (me && opts.comeback) {
    const yRanked = yesterday >= period.from ? rankRows(rows.map((r) => ({ id: r.id, name: r.name, points: yScores.get(r.id) ?? 0 }))) : null;
    const missedLast = await missedMostRecent(squad, viewerId, now);
    comeback = comebackMessage({
      myPoints: me.points,
      myRank: me.rank,
      rankYesterday: yRanked?.find((r) => r.id === viewerId)?.rank ?? null,
      pointsAbove: rows.filter((r) => r.points > me.points).map((r) => r.points),
      missedLast,
    });
  }

  return {
    period,
    rows: rows.map((r) => ({ id: r.id, name: r.name, avatarSeed: r.avatarSeed, points: r.points, rank: r.rank, streak: r.streak, isYou: r.isYou })),
    squadStreak: squadStreakDays,
    comeback,
  };
}

/** Closed, scheduled slots since joining, newest first, that the member missed (no check-in, not excused). */
export async function memberMisses(squad: SquadWithChallenges, userId: string, now: Date, days = 3) {
  const today = dateKeyIn(squad.timezone, now);
  const membership = await db.squadMember.findUnique({ where: { squadId_userId: { squadId: squad.id, userId } }, select: { joinedAt: true } });
  if (!membership) return [];
  const joined = dateKeyIn(squad.timezone, membership.joinedAt);
  const from = addDays(today, -days) > joined ? addDays(today, -days) : joined;
  const [slots, excuses] = await Promise.all([
    db.prayerSlot.findMany({
      where: { squadId: squad.id, date: { gte: from, lte: today }, adhanAt: { lte: now } },
      orderBy: { adhanAt: "desc" },
      include: { checkIns: { where: { userId, removedAt: null }, select: { id: true } }, forfeits: { where: { userId } } },
    }),
    db.excuse.findMany({ where: { squadId: squad.id, userId, date: { gte: from } }, select: { date: true } }),
  ]);
  const excused = new Set(excuses.map((e) => e.date));
  return slots
    .filter((s) => slotClosesAt(s) < now && !isDemoOpen(s, squad, now) && isScheduled(squad, s.date, s.prayer) && !excused.has(s.date))
    .map((s) => ({ slot: s, label: PRAYER_LABELS[s.prayer], missed: s.checkIns.length === 0, forfeit: s.forfeits[0] ?? null }));
}

async function missedMostRecent(squad: SquadWithChallenges, userId: string, now: Date) {
  const recent = await memberMisses(squad, userId, now, 2);
  return recent[0]?.missed ?? false;
}

/** Squad vs squad over the viewer's period: totals and per-member only, never names. */
export async function loadSquadVsSquad(squad: SquadWithChallenges, period: Period, includeBonus: boolean) {
  const squads = await db.squad.findMany({
    where: { isDemo: squad.isDemo },
    select: { id: true, name: true, city: true, _count: { select: { members: { where: { isLeader: false } } } } },
  });
  const ids = squads.map((s) => s.id);
  const [slots, bonuses] = await Promise.all([
    db.prayerSlot.findMany({
      where: { squadId: { in: ids }, date: { gte: period.from, lte: period.to } },
      select: { squadId: true, checkIns: { where: { removedAt: null }, select: { points: true } } },
    }),
    includeBonus
      ? db.bonusAward.groupBy({ by: ["squadId"], where: { squadId: { in: ids }, date: { gte: period.from, lte: period.to } }, _sum: { points: true } })
      : [],
  ]);
  const totals = sumPoints(
    slots.map((s) => ({ key: s.squadId, points: s.checkIns.reduce((a, c) => a + c.points, 0) })),
    bonuses.map((b) => ({ key: b.squadId, points: b._sum.points ?? 0 })),
    includeBonus,
  );
  return squadVsSquad(
    squads.filter((s) => s._count.members > 0).map((s) => ({ id: s.id, name: s.name, city: s.city, total: totals.get(s.id) ?? 0, members: s._count.members })),
    squad.id,
  );
}
