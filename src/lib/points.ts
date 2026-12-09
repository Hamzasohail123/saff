/** Points rules (SAFF_PLAN §3.10, plan.md D12). Stored on rows at creation; totals are plain sums. */
import type { BonusCategory, CheckInMethod, Prayer } from "@prisma/client";

export const JAMAAH_POINTS = 10;
/** Walking to the masjid in the dark (Abu Dawud 561) */
export const DARK_PRAYER_BONUS = 5;
export const SCHOOL_POINTS = 5;
export const TARAWEEH_POINTS = 10;
export const BONUS_VALUES = [2, 4, 6, 8, 10] as const;
export type BonusValue = (typeof BONUS_VALUES)[number];

export function checkInPoints(prayer: Prayer, method: CheckInMethod): number {
  if (method === "SCHOOL") return SCHOOL_POINTS;
  if (prayer === "TARAWEEH") return TARAWEEH_POINTS;
  return JAMAAH_POINTS + (prayer === "FAJR" || prayer === "ISHA" ? DARK_PRAYER_BONUS : 0);
}

/** A day's bonus can't exceed the jama'ah points on offer that day, so jama'ah stays the main goal. */
export function dailyBonusCap(scheduled: readonly Prayer[]): number {
  return scheduled.reduce((sum, p) => sum + checkInPoints(p, "QR"), 0);
}

export function isBonusValue(n: number): n is BonusValue {
  return (BONUS_VALUES as readonly number[]).includes(n);
}

/** Whether a bonus of `points` fits under the cap given what the member already got today. */
export function bonusFits(alreadyToday: number, points: number, cap: number): boolean {
  return isBonusValue(points) && alreadyToday + points <= cap;
}

export const BONUS_CATEGORIES: Record<BonusCategory, { label: string; emoji: string }> = {
  QURAN: { label: "Quran in the masjid", emoji: "📖" },
  MEMORISED: { label: "Memorised a surah or dua", emoji: "🧠" },
  HELPED: { label: "Helped in the masjid", emoji: "🧹" },
  BROUGHT_FRIEND: { label: "Brought a friend", emoji: "🤝" },
  HALAQAH: { label: "Stayed for the halaqah", emoji: "🕌" },
  SPECIAL: { label: "Special", emoji: "⭐" },
};
