/**
 * Prayer times from the Aladhan API (plan.md D5/D6). One call per squad per
 * day, cached in PrayerDay; when Aladhan is down we reuse the latest cached day.
 *
 * GET https://api.aladhan.com/v1/timings/DD-MM-YYYY?latitude&longitude&method&school
 */
import type { AsrSchool, CalcMethod, Squad } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";

export const ALADHAN_BASE = "https://api.aladhan.com/v1/timings";

export const METHOD_IDS: Record<CalcMethod, number> = {
  KARACHI: 1,
  ISNA: 2,
  MWL: 3,
  UMM_AL_QURA: 4,
  MOONSIGHTING: 15,
};

export const SCHOOL_IDS: Record<AsrSchool, number> = { STANDARD: 0, HANAFI: 1 };

/** The five daily prayers as stored in PrayerDay.timings, "HH:MM" local to the squad. */
export type DailyPrayer = "FAJR" | "DHUHR" | "ASR" | "MAGHRIB" | "ISHA";
export type Timings = Record<DailyPrayer, string> & { SUNRISE?: string };
export interface Hijri {
  day: number;
  month: string;
  year: number;
}
export interface ParsedTimings {
  timings: Timings;
  timezone: string;
  hijri: Hijri;
}

export interface TimingsQuery {
  /** YYYY-MM-DD */
  dateKey: string;
  lat: number;
  lng: number;
  method: CalcMethod;
  school: AsrSchool;
}

/** Aladhan sometimes appends a zone, e.g. "06:12 (GMT)". Keep only HH:MM. */
export function stripTime(value: string): string {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(value);
  if (!m) throw new Error(`Unexpected time "${value}"`);
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

const time = z.string().transform((v, ctx) => {
  try {
    return stripTime(v);
  } catch {
    ctx.addIssue({ code: "custom", message: `Bad time ${v}` });
    return z.NEVER;
  }
});

const responseSchema = z.object({
  code: z.literal(200),
  data: z.object({
    timings: z.object({ Fajr: time, Sunrise: time.optional(), Dhuhr: time, Asr: time, Maghrib: time, Isha: time }),
    meta: z.object({ timezone: z.string().min(1) }),
    date: z.object({
      hijri: z.object({
        day: z.coerce.number().int(),
        month: z.object({ en: z.string() }),
        year: z.coerce.number().int(),
      }),
    }),
  }),
});

export function aladhanUrl({ dateKey, lat, lng, method, school }: TimingsQuery): string {
  const [y, m, d] = dateKey.split("-");
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    method: String(METHOD_IDS[method]),
    school: String(SCHOOL_IDS[school]),
  });
  return `${ALADHAN_BASE}/${d}-${m}-${y}?${params}`;
}

/** Validate an Aladhan /timings response and map it to our shape. Throws on anything unexpected. */
export function parseAladhan(json: unknown): ParsedTimings {
  const { data } = responseSchema.parse(json);
  const t = data.timings;
  return {
    timings: { FAJR: t.Fajr, SUNRISE: t.Sunrise, DHUHR: t.Dhuhr, ASR: t.Asr, MAGHRIB: t.Maghrib, ISHA: t.Isha },
    timezone: data.meta.timezone,
    hijri: { day: data.date.hijri.day, month: data.date.hijri.month.en, year: data.date.hijri.year },
  };
}

export async function fetchTimings(query: TimingsQuery, fetchImpl: typeof fetch = fetch): Promise<ParsedTimings> {
  const res = await fetchImpl(aladhanUrl(query), { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Aladhan HTTP ${res.status}`);
  return parseAladhan(await res.json());
}

type SquadLocation = Pick<Squad, "id" | "latitude" | "longitude" | "method" | "asrSchool">;

export interface PrayerDayResult {
  date: string;
  timings: Timings;
  hijri: Hijri | null;
  /** "cache" = today's row reused, "aladhan" = fetched now, "fallback" = an older day's times reused */
  source: "cache" | "aladhan" | "fallback";
}

/**
 * Today's (or any day's) timings for a squad: the cached PrayerDay if there is one,
 * otherwise one Aladhan call that is then cached. If Aladhan fails, the most recent
 * cached day stands in. Null only when nothing has ever been cached.
 */
export function getPrayerDay(squad: SquadLocation, dateKey: string, fetchImpl: typeof fetch = fetch): Promise<PrayerDayResult | null> {
  // Layout and page ask for the same day at once on a first load: share one lookup
  const key = `${squad.id}:${dateKey}`;
  let pending = inflight.get(key);
  if (!pending) {
    pending = loadPrayerDay(squad, dateKey, fetchImpl).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  return pending;
}

const inflight = new Map<string, Promise<PrayerDayResult | null>>();

async function loadPrayerDay(squad: SquadLocation, dateKey: string, fetchImpl: typeof fetch): Promise<PrayerDayResult | null> {
  const cached = await db.prayerDay.findUnique({ where: { squadId_date: { squadId: squad.id, date: dateKey } } });
  if (cached) return { date: dateKey, timings: cached.timings as Timings, hijri: cached.hijri as Hijri | null, source: "cache" };

  try {
    const parsed = await fetchTimings(
      { dateKey, lat: squad.latitude, lng: squad.longitude, method: squad.method, school: squad.asrSchool },
      fetchImpl,
    );
    await savePrayerDay(squad.id, dateKey, parsed);
    return { date: dateKey, timings: parsed.timings, hijri: parsed.hijri, source: "aladhan" };
  } catch (error) {
    console.warn(`Aladhan fetch failed for squad ${squad.id} on ${dateKey}:`, error instanceof Error ? error.message : error);
    const latest = await db.prayerDay.findFirst({ where: { squadId: squad.id }, orderBy: { date: "desc" } });
    if (!latest) return null;
    return { date: dateKey, timings: latest.timings as Timings, hijri: null, source: "fallback" };
  }
}

/** Upsert so two requests racing on the same day don't trip the unique constraint. */
export async function savePrayerDay(squadId: string, dateKey: string, parsed: ParsedTimings) {
  const data = { timings: parsed.timings, hijri: { ...parsed.hijri }, fetchedAt: new Date() };
  await db.prayerDay.upsert({
    where: { squadId_date: { squadId, date: dateKey } },
    create: { squadId, date: dateKey, ...data },
    update: data,
  });
}
