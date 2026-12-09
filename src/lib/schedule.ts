/**
 * Which prayers count on a given day, and when their slots open (plan.md D7, D17).
 * Date keys are YYYY-MM-DD in the squad's timezone; slot instants are UTC.
 */
import { TZDate } from "@date-fns/tz";
import type { Challenge, Prayer, PrayerSlot, Squad } from "@prisma/client";
import { getPrayerDay, type DailyPrayer, type Timings } from "@/lib/aladhan";
import { db } from "@/lib/db";

export const DAILY_PRAYERS: DailyPrayer[] = ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"];
const ORDER: Prayer[] = ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA", "TARAWEEH"];

export type IqamahOffsets = Record<DailyPrayer, number>;
export const DEFAULT_OFFSETS: IqamahOffsets = { FAJR: 20, DHUHR: 15, ASR: 10, MAGHRIB: 5, ISHA: 15 };

/** Taraweeh (D17): starts 10 min after Isha iqamah, "iqamah" 5 min later, window to +90 min. */
export const TARAWEEH_AFTER_ISHA_MIN = 10;
export const TARAWEEH_IQAMAH_MIN = 5;
export const TARAWEEH_WINDOW_MIN = 90;
/** Check-in stays open until iqamah + 20 min (D10). */
export const CHECKIN_GRACE_MIN = 20;

/** When a slot's check-in window closes (ignores the demo override). */
export function slotClosesAt(slot: { prayer: Prayer; iqamahAt: Date }): Date {
  const grace = slot.prayer === "TARAWEEH" ? TARAWEEH_WINDOW_MIN : CHECKIN_GRACE_MIN;
  return new Date(slot.iqamahAt.getTime() + grace * 60_000);
}

export const PRAYER_LABELS: Record<Prayer, string> = {
  FAJR: "Fajr",
  DHUHR: "Dhuhr",
  ASR: "Asr",
  MAGHRIB: "Maghrib",
  ISHA: "Isha",
  TARAWEEH: "Taraweeh",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date key in a timezone. */
export function dateKeyIn(tz: string, now: Date = new Date()): string {
  const d = new TZDate(now.getTime(), tz);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Shift a date key by whole calendar days. */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (b - a). */
export function daysBetween(a: string, b: string): number {
  const toMs = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toMs(b) - toMs(a)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday, for the calendar date itself. */
export function weekdayOf(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** A wall-clock "HH:MM" on a date in a timezone, as a UTC instant. DST-safe via TZDate. */
export function wallTimeToUtc(key: string, hhmm: string, tz: string, plusMinutes = 0): Date {
  const [y, m, d] = key.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm + plusMinutes, tz).getTime());
}

type ChallengeLike = Pick<Challenge, "startDate" | "days" | "taraweeh"> & Partial<Pick<Challenge, "id" | "title" | "eidDate">>;

/** The challenge running on `dateKey`, if any (start ≤ date < start + days). */
export function activeChallenge<T extends ChallengeLike>(challenges: readonly T[], dateKey: string): T | null {
  return (
    challenges.find((c) => {
      const offset = daysBetween(c.startDate, dateKey);
      return offset >= 0 && offset < c.days;
    }) ?? null
  );
}

/** The next challenge that hasn't started yet. */
export function upcomingChallenge<T extends ChallengeLike>(challenges: readonly T[], dateKey: string): T | null {
  return [...challenges].filter((c) => c.startDate > dateKey).sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null;
}

/** 1-based day number of a running challenge. */
export function challengeDay(challenge: Pick<Challenge, "startDate" | "days">, dateKey: string): number {
  return Math.min(challenge.days, Math.max(0, daysBetween(challenge.startDate, dateKey) + 1));
}

type ScheduleLike = Pick<Squad, "weekdayPrayers" | "weekendPrayers" | "weekendDays">;

/** Prayers that count for the squad on `dateKey`, in prayer order. Taraweeh only inside a taraweeh challenge. */
export function scheduledPrayers(squad: ScheduleLike, challenge: ChallengeLike | null, dateKey: string): Prayer[] {
  const weekend = squad.weekendDays.includes(weekdayOf(dateKey));
  const list = new Set<Prayer>((weekend ? squad.weekendPrayers : squad.weekdayPrayers).filter((p) => p !== "TARAWEEH"));
  if (challenge?.taraweeh && activeChallenge([challenge], dateKey)) list.add("TARAWEEH");
  return ORDER.filter((p) => list.has(p));
}

export interface SlotTimes {
  prayer: Prayer;
  adhanAt: Date;
  iqamahAt: Date;
}

/** Normalise stored offsets (JSON) to whole minutes, falling back to defaults. */
export function readOffsets(value: unknown): IqamahOffsets {
  const v = (value ?? {}) as Partial<Record<DailyPrayer, unknown>>;
  const out = { ...DEFAULT_OFFSETS };
  for (const p of DAILY_PRAYERS) {
    const n = Number(v[p]);
    if (Number.isFinite(n) && n >= 0) out[p] = Math.round(n);
  }
  return out;
}

/** Turn a day's adhan times into UTC slots for the scheduled prayers. */
export function buildSlots(timings: Timings, offsets: IqamahOffsets, scheduled: readonly Prayer[], tz: string, dateKey: string): SlotTimes[] {
  const slots: SlotTimes[] = [];
  for (const prayer of ORDER) {
    if (!scheduled.includes(prayer)) continue;
    if (prayer === "TARAWEEH") {
      const ishaIqamah = wallTimeToUtc(dateKey, timings.ISHA, tz, offsets.ISHA);
      const adhanAt = new Date(ishaIqamah.getTime() + TARAWEEH_AFTER_ISHA_MIN * 60_000);
      slots.push({ prayer, adhanAt, iqamahAt: new Date(adhanAt.getTime() + TARAWEEH_IQAMAH_MIN * 60_000) });
      continue;
    }
    const adhanAt = wallTimeToUtc(dateKey, timings[prayer], tz);
    slots.push({ prayer, adhanAt, iqamahAt: new Date(adhanAt.getTime() + offsets[prayer] * 60_000) });
  }
  return slots;
}

/**
 * Make sure the squad has a PrayerSlot for every prayer scheduled on `dateKey`.
 * Existing slots are left alone unless `refresh` is set (after a settings change),
 * which re-times them and drops slots that are no longer scheduled and have no check-ins.
 * Aladhan is only called when a slot is missing (or on refresh) and the day isn't cached.
 */
export async function ensureSlots(squadId: string, dateKey: string, opts: { refresh?: boolean } = {}): Promise<PrayerSlot[]> {
  const squad = await db.squad.findUniqueOrThrow({ where: { id: squadId }, include: { challenges: true } });
  const scheduled = scheduledPrayers(squad, activeChallenge(squad.challenges, dateKey), dateKey);
  const existing = await db.prayerSlot.findMany({ where: { squadId, date: dateKey } });
  const have = new Set(existing.map((s) => s.prayer));
  const missing = scheduled.filter((p) => !have.has(p));

  if (missing.length > 0 || opts.refresh) {
    const day = await getPrayerDay(squad, dateKey);
    if (day) {
      const times = buildSlots(day.timings, readOffsets(squad.iqamahOffsets), scheduled, squad.timezone, dateKey);
      for (const t of times) {
        if (!opts.refresh && have.has(t.prayer)) continue;
        await db.prayerSlot.upsert({
          where: { squadId_date_prayer: { squadId, date: dateKey, prayer: t.prayer } },
          create: { squadId, date: dateKey, prayer: t.prayer, adhanAt: t.adhanAt, iqamahAt: t.iqamahAt },
          update: { adhanAt: t.adhanAt, iqamahAt: t.iqamahAt },
        });
      }
    }
    if (opts.refresh) {
      await db.prayerSlot.deleteMany({
        where: { squadId, date: dateKey, prayer: { notIn: scheduled }, checkIns: { none: {} } },
      });
    }
  }

  return db.prayerSlot.findMany({ where: { squadId, date: dateKey, prayer: { in: scheduled } }, orderBy: { adhanAt: "asc" } });
}
