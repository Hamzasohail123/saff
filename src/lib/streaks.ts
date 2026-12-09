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
