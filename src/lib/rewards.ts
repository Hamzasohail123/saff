/**
 * Pledge rules (plan.md checkpoint 14, D19). Pure: no database, no names in, no names out
 * of the giver-facing view.
 *
 * - MILESTONE: the member's distinct jama'ah days in the challenge ≥ milestoneDays.
 * - SQUAD_NIGHT: members in the row on targetDate ≥ targetCount → everyone who showed up that night earns it.
 * - EID: on Eid, members who attended at least half of the challenge days.
 * A family pledge with a recipient can only ever be earned by that child.
 */
import type { GiverType, MealType, PledgeKind, PledgeStatus, PledgeTrigger } from "@prisma/client";

export const MILESTONE_OPTIONS = [7, 30, 40] as const;
export const EID_SHARE = 0.5;

export interface PledgeRule {
  trigger: PledgeTrigger;
  milestoneDays?: number | null;
  targetDate?: string | null;
  targetCount?: number | null;
  recipientUserId?: string | null;
}

export interface MemberAttendance {
  userId: string;
  /** Distinct days with at least one jama'ah check-in in the challenge period */
  days: number;
  /** Date keys the member stood in the row */
  dates: ReadonlySet<string>;
}

export interface RewardContext {
  members: readonly MemberAttendance[];
  /** Days that count for the Eid share (the challenge length, or days so far in a preview) */
  challengeDays: number;
  /** Eid has arrived (or a demo preview of it) */
  isEid: boolean;
}

/** Days needed for an Eid reward: half the challenge, rounded up, at least one. */
export function eidTarget(challengeDays: number) {
  return Math.max(1, Math.ceil(challengeDays * EID_SHARE));
}

/** Headcount in the row on a given night. */
export function nightHeadcount(members: readonly MemberAttendance[], date: string) {
  return members.filter((m) => m.dates.has(date)).length;
}

function eligible(rule: PledgeRule, members: readonly MemberAttendance[]) {
  return rule.recipientUserId ? members.filter((m) => m.userId === rule.recipientUserId) : members;
}

/** Who has earned this pledge right now. */
export function earnersFor(rule: PledgeRule, ctx: RewardContext): string[] {
  const pool = eligible(rule, ctx.members);
  switch (rule.trigger) {
    case "MILESTONE": {
      const need = rule.milestoneDays ?? Infinity;
      return pool.filter((m) => m.days >= need).map((m) => m.userId);
    }
    case "SQUAD_NIGHT": {
      if (!rule.targetDate || !rule.targetCount) return [];
      // The target is the squad's headcount, even when only one child can receive it
      if (nightHeadcount(ctx.members, rule.targetDate) < rule.targetCount) return [];
      return pool.filter((m) => m.dates.has(rule.targetDate!)).map((m) => m.userId);
    }
    case "EID": {
      if (!ctx.isEid) return [];
      const need = eidTarget(ctx.challengeDays);
      return pool.filter((m) => m.days >= need).map((m) => m.userId);
    }
  }
}

export interface Progress {
  current: number;
  target: number;
  /** e.g. "9 of 30 days" */
  label: string;
  done: boolean;
}

/** One member's progress towards a pledge, for their own Rewards screen. */
export function progressFor(rule: PledgeRule, member: MemberAttendance, ctx: RewardContext): Progress {
  switch (rule.trigger) {
    case "MILESTONE": {
      const target = rule.milestoneDays ?? 0;
      return { current: Math.min(member.days, target), target, label: `${Math.min(member.days, target)} of ${target} days`, done: member.days >= target };
    }
    case "SQUAD_NIGHT": {
      const target = rule.targetCount ?? 0;
      const current = rule.targetDate ? nightHeadcount(ctx.members, rule.targetDate) : 0;
      const done = current >= target && !!rule.targetDate && member.dates.has(rule.targetDate);
      return { current: Math.min(current, target), target, label: `${Math.min(current, target)} of ${target} in the row`, done };
    }
    case "EID": {
      const target = eidTarget(ctx.challengeDays);
      return {
        current: Math.min(member.days, target),
        target,
        label: `${Math.min(member.days, target)} of ${target} days by Eid`,
        done: ctx.isEid && member.days >= target,
      };
    }
  }
}

export const KIND_LABELS: Record<PledgeKind, { label: string; emoji: string }> = {
  EIDI: { label: "Eidi", emoji: "💷" },
  MEAL: { label: "Meal", emoji: "🍲" },
  ITEM: { label: "Gift", emoji: "🎁" },
};

export const MEAL_LABELS: Record<MealType, string> = {
  IFTAR: "Iftar",
  AFTER_TARAWEEH: "After taraweeh",
  SUHOOR: "Suhoor",
  EID_BREAKFAST: "Eid breakfast",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** A date key (YYYY-MM-DD) as "Sat 12 Dec". */
export function shortDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return SHORT_DATE.format(new Date(Date.UTC(y, m - 1, d)));
}

/** "At 30 days", "Squad night: 8+ on Sat 12 Dec", "On Eid". */
export function triggerLabel(rule: PledgeRule) {
  switch (rule.trigger) {
    case "MILESTONE":
      return `At ${rule.milestoneDays} days of praying together`;
    case "SQUAD_NIGHT":
      return `Squad night: ${rule.targetCount}+ in the row${rule.targetDate ? ` on ${shortDate(rule.targetDate)}` : ""}`;
    case "EID":
      return "On Eid, for youth who make half the challenge or more";
  }
}

export const ANONYMOUS_GIVER = "A generous supporter";

/** The name the youth see: business name for partners, nothing at all when anonymous. */
export function giverDisplayName(p: { anonymous: boolean; giverType: GiverType; giver: { name: string; businessName: string | null } }) {
  if (p.anonymous) return ANONYMOUS_GIVER;
  if (p.giverType === "PARTNER") return p.giver.businessName ?? p.giver.name;
  return p.giver.name;
}

/** What a giver (Ansar, Partner, family) sees about their pledge: squad name and headcounts only (SAFF_PLAN §4). */
export interface GiverPledgeView {
  id: string;
  kind: PledgeKind;
  mealType: MealType | null;
  description: string;
  trigger: string;
  status: PledgeStatus;
  anonymous: boolean;
  squadName: string;
  earned: number;
  eligible: number;
  givenAt: string | null;
}

export function giverPledgeView(
  pledge: {
    id: string;
    kind: PledgeKind;
    mealType: MealType | null;
    description: string;
    status: PledgeStatus;
    anonymous: boolean;
    givenAt: Date | null;
  } & PledgeRule,
  squadName: string,
  counts: { earned: number; eligible: number },
): GiverPledgeView {
  return {
    id: pledge.id,
    kind: pledge.kind,
    mealType: pledge.mealType,
    description: pledge.description,
    trigger: triggerLabel(pledge),
    status: pledge.status,
    anonymous: pledge.anonymous,
    squadName,
    earned: counts.earned,
    eligible: pledge.recipientUserId ? 1 : counts.eligible,
    givenAt: pledge.givenAt?.toISOString() ?? null,
  };
}
