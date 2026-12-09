import { addDays } from "@/lib/schedule";

/**
 * Personal streak (plan.md D13): consecutive squad days with at least one jama'ah check-in.
 * - Today never breaks the streak: it only adds once the member has checked in.
 * - Excused days (set privately by the leader) are skipped, not broken.
 * - Days with no scheduled prayers are skipped.
 * Walks back from `today` to `since` (the day the member joined).
 */
export function personalStreak({
  today,
  since,
  attended,
  excused,
  scheduled,
}: {
  today: string;
  since: string;
  attended: ReadonlySet<string>;
  excused: ReadonlySet<string>;
  /** Days that had at least one scheduled prayer */
  scheduled: ReadonlySet<string>;
}): number {
  let streak = 0;
  for (let day = today; day >= since; day = addDays(day, -1)) {
    if (attended.has(day)) {
      streak++;
      continue;
    }
    if (day === today || excused.has(day) || !scheduled.has(day)) continue;
    break;
  }
  return streak;
}

/** A squad day counts when check-ins reach 60% of what was possible (D13). */
export const SQUAD_DAY_THRESHOLD = 0.6;

export interface SquadDay {
  /** Active (non-removed) check-ins on scheduled prayers */
  checkIns: number;
  /** Active, non-excused members × scheduled prayers */
  expected: number;
}

export function squadDayHit(day: SquadDay | undefined): boolean {
  return !!day && day.expected > 0 && day.checkIns >= SQUAD_DAY_THRESHOLD * day.expected;
}

/**
 * Squad streak: consecutive days where the squad hit the 60% bar.
 * Days with nothing expected (no prayers, everyone excused) are skipped, and
 * today only adds once it's hit, never breaks.
 */
export function squadStreak({ today, since, days }: { today: string; since: string; days: ReadonlyMap<string, SquadDay> }): number {
  let streak = 0;
  for (let day = today; day >= since; day = addDays(day, -1)) {
    const d = days.get(day);
    if (squadDayHit(d)) {
      streak++;
      continue;
    }
    if (day === today || !d || d.expected === 0) continue;
    break;
  }
  return streak;
}
