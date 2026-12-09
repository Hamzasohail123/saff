/**
 * "Night to Dawn": which sky mood the app shows right now.
 *
 * The mood follows the most recent prayer whose adhan has passed. Before
 * today's Fajr it is still night (isha). Taraweeh shares the Isha sky.
 * With no slots (logged out, no squad, times not loaded) we fall back to
 * rough clock bands so the app still feels alive.
 */

export const PRAYER_MOODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerMood = (typeof PRAYER_MOODS)[number];

/** Same spelling as the Prisma `Prayer` enum. */
export type PrayerName = "FAJR" | "DHUHR" | "ASR" | "MAGHRIB" | "ISHA" | "TARAWEEH";

export interface MoodSlot {
  prayer: PrayerName;
  adhanAt: Date | string | number;
}

const MOOD_BY_PRAYER: Record<PrayerName, PrayerMood> = {
  FAJR: "fajr",
  DHUHR: "dhuhr",
  ASR: "asr",
  MAGHRIB: "maghrib",
  ISHA: "isha",
  TARAWEEH: "isha",
};

/** Clock fallback: [startHour, mood], in order. Hours before the first band are night. */
export const CLOCK_BANDS: ReadonlyArray<readonly [number, PrayerMood]> = [
  [4, "fajr"],
  [11, "dhuhr"],
  [15, "asr"],
  [18, "maghrib"],
  [20, "isha"],
];

export function isPrayerMood(value: unknown): value is PrayerMood {
  return typeof value === "string" && (PRAYER_MOODS as readonly string[]).includes(value);
}

export function clockMood(hour: number): PrayerMood {
  let mood: PrayerMood = "isha";
  for (const [start, band] of CLOCK_BANDS) {
    if (hour >= start) mood = band;
  }
  return mood;
}

export function currentPrayerMood(slots: readonly MoodSlot[] | null | undefined, now: Date): PrayerMood {
  if (!slots || slots.length === 0) return clockMood(now.getHours());

  const nowMs = now.getTime();
  let latest: { at: number; mood: PrayerMood } | null = null;
  for (const slot of slots) {
    const at = new Date(slot.adhanAt).getTime();
    if (Number.isNaN(at) || at > nowMs) continue;
    if (!latest || at >= latest.at) latest = { at, mood: MOOD_BY_PRAYER[slot.prayer] };
  }
  return latest?.mood ?? "isha";
}

/**
 * Inline script for <body> that sets data-prayer from the clock before first
 * paint, so there is no flash of the wrong sky. Client code refines it later.
 */
export const prayerMoodScript = `(function(){try{var b=${JSON.stringify(CLOCK_BANDS)},h=new Date().getHours(),m="isha";for(var i=0;i<b.length;i++){if(h>=b[i][0])m=b[i][1]}if(!document.body.dataset.prayer)document.body.dataset.prayer=m}catch(e){}})()`;
