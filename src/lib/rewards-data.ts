/**
 * Server-side loaders for pledges and rewards. Earned rewards are derived from check-ins
 * and stored as PledgeFulfilment rows (idempotent), so the leader can tick them off on Eid.
 */
import type { Challenge, Squad } from "@prisma/client";
import { db } from "@/lib/db";
import { earnersFor, type MemberAttendance, type RewardContext } from "@/lib/rewards";
import { activeChallenge, addDays, daysBetween, dateKeyIn } from "@/lib/schedule";

type SquadWithChallenges = Pick<Squad, "id" | "timezone" | "isDemo"> & { challenges: Challenge[] };

/** Days an Eid celebration lasts on the Eid screen. */
const EID_DAYS = 3;

export interface RewardPeriod {
  from: string;
  to: string;
  title: string;
  /** Total days of the challenge (30 by default) */
  days: number;
  /** Days so far (today included), never more than `days` */
  elapsed: number;
}

/** The challenge rewards count towards: the running one, else the latest finished one, else the last 30 days. */
export function rewardPeriod(challenges: readonly Challenge[], today: string): RewardPeriod {
  const c =
    activeChallenge(challenges, today) ??
    [...challenges].filter((x) => x.startDate <= today).sort((a, b) => b.startDate.localeCompare(a.startDate))[0] ??
    null;
  if (!c) return { from: addDays(today, -29), to: today, title: "Last 30 days", days: 30, elapsed: 30 };
  const to = addDays(c.startDate, c.days - 1);
  const elapsed = Math.min(c.days, daysBetween(c.startDate, today < to ? today : to) + 1);
  return { from: c.startDate, to, title: c.title, days: c.days, elapsed };
}

export interface EidInfo {
  date: string;
  daysLeft: number;
  isEid: boolean;
  title: string;
}

/** The next (or current) Eid of any squad challenge. */
export function eidInfo(challenges: readonly Challenge[], today: string): EidInfo | null {
  const withEid = challenges
    .filter((c) => c.eidDate && addDays(c.eidDate, EID_DAYS - 1) >= today)
    .sort((a, b) => a.eidDate!.localeCompare(b.eidDate!));
  const c = withEid[0] ?? null;
  if (!c?.eidDate) return null;
  const daysLeft = daysBetween(today, c.eidDate);
  return { date: c.eidDate, daysLeft: Math.max(0, daysLeft), isEid: daysLeft <= 0, title: c.title };
}

/** Distinct jama'ah days per (non-leader) member between two date keys. */
export async function squadAttendance(squadId: string, from: string, to: string): Promise<MemberAttendance[]> {
  const [members, checkIns] = await Promise.all([
    db.squadMember.findMany({ where: { squadId, isLeader: false }, select: { userId: true } }),
    db.checkIn.findMany({
      where: { removedAt: null, slot: { squadId, date: { gte: from, lte: to } } },
      select: { userId: true, slot: { select: { date: true } } },
    }),
  ]);
  const dates = new Map<string, Set<string>>();
  for (const c of checkIns) (dates.get(c.userId) ?? dates.set(c.userId, new Set()).get(c.userId)!).add(c.slot.date);
  return members.map((m) => {
    const d = dates.get(m.userId) ?? new Set<string>();
    return { userId: m.userId, days: d.size, dates: d };
  });
}

const PLEDGE_INCLUDE = {
  giver: { select: { id: true, name: true, businessName: true } },
  fulfilments: { select: { id: true, userId: true, earnedAt: true, handedOverAt: true } },
} as const;

/**
 * Every live (approved or given) pledge for a squad with who has earned it.
 * New earners are saved as fulfilments. A demo "Preview Eid Day" counts the days so far
 * and never saves Eid rewards, so the real Eid still decides.
 */
export async function loadSquadRewards(squad: SquadWithChallenges, opts: { now?: Date; preview?: boolean } = {}) {
  const now = opts.now ?? new Date();
  const today = dateKeyIn(squad.timezone, now);
  const period = rewardPeriod(squad.challenges, today);
  const eid = eidInfo(squad.challenges, today);
  const preview = !!opts.preview && squad.isDemo;
  const realEid = !!eid?.isEid;
  const members = await squadAttendance(squad.id, period.from, today < period.to ? today : period.to);

  const live = await db.pledge.findMany({
    where: { squadId: squad.id, status: { in: ["APPROVED", "GIVEN"] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, trigger: true, milestoneDays: true, targetDate: true, targetCount: true, recipientUserId: true },
  });
  const realCtx: RewardContext = { members, challengeDays: period.days, isEid: realEid };
  const fresh = live.flatMap((p) => earnersFor(p, realCtx).map((userId) => ({ pledgeId: p.id, userId })));
  if (fresh.length) await db.pledgeFulfilment.createMany({ data: fresh, skipDuplicates: true });

  const pledges = await db.pledge.findMany({
    where: { squadId: squad.id, status: { in: ["APPROVED", "GIVEN"] } },
    orderBy: { createdAt: "asc" },
    include: PLEDGE_INCLUDE,
  });
  // In a preview, Eid rewards are shown as earned for whoever is on track today
  const previewCtx: RewardContext = { members, challengeDays: period.elapsed, isEid: true };
  const withEarners = pledges.map((p) => {
    const saved = new Set(p.fulfilments.map((f) => f.userId));
    const previewed = preview && p.trigger === "EID" ? earnersFor(p, previewCtx).filter((u) => !saved.has(u)) : [];
    return { ...p, earners: [...saved, ...previewed], previewed: new Set(previewed) };
  });

  return {
    today,
    period,
    eid,
    isEid: realEid || preview,
    preview,
    members,
    ctx: preview ? previewCtx : realCtx,
    pledges: withEarners,
  };
}

export type SquadRewards = Awaited<ReturnType<typeof loadSquadRewards>>;

/** Rewards that apply to one member: open to the squad or set aside for them. */
export function rewardsFor(rewards: SquadRewards, userId: string) {
  return rewards.pledges.filter((p) => !p.recipientUserId || p.recipientUserId === userId);
}

/** "🎁 N rewards waiting": live rewards this member can still earn or collect. */
export function waitingCount(rewards: SquadRewards, userId: string) {
  return rewardsFor(rewards, userId).filter((p) => !p.fulfilments.find((f) => f.userId === userId)?.handedOverAt).length;
}
