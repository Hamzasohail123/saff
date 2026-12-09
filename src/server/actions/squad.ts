"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { fetchTimings, savePrayerDay, type ParsedTimings } from "@/lib/aladhan";
import { requireUser, type CurrentUser } from "@/lib/auth/current-user";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createUniqueInviteCode } from "@/lib/invite-code";
import { dateKeyIn, ensureSlots } from "@/lib/schedule";
import { CITY_PRESETS } from "@/lib/squad-options";
import { getLedSquad } from "@/lib/squads";

export interface SquadFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** First form step with an error, so the stepper can jump back to it */
  step?: number;
  saved?: boolean;
}

const DAILY = ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"] as const;
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const optionalNumber = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().optional());
const offset = z.coerce.number().int().min(0, "0 to 90 minutes").max(90, "0 to 90 minutes");

const schema = z
  .object({
    name: z.string().trim().min(3, "Give the squad a name").max(60, "Keep it under 60 characters"),
    masjidName: z.string().trim().min(3, "Which masjid?").max(80, "Keep it under 80 characters"),
    preset: z.string(),
    city: z.string().trim().max(60).optional(),
    country: z.string().trim().max(60).optional(),
    latitude: optionalNumber,
    longitude: optionalNumber,
    meetPoint: z.string().trim().min(3, "Where does the squad meet?").max(120, "Keep it under 120 characters"),
    method: z.enum(["ISNA", "MWL", "MOONSIGHTING", "UMM_AL_QURA", "KARACHI"], { error: "Pick a method" }),
    asrSchool: z.enum(["STANDARD", "HANAFI"], { error: "Pick an Asr time" }),
    FAJR: offset,
    DHUHR: offset,
    ASR: offset,
    MAGHRIB: offset,
    ISHA: offset,
    weekday: z.array(z.enum(DAILY)).min(1, "Pick at least one prayer"),
    weekend: z.array(z.enum(DAILY)).min(1, "Pick at least one prayer"),
    challenge: z.boolean(),
    challengeTitle: z.string().trim().max(80).optional(),
    challengeStart: z.string().optional(),
    challengeEid: z.string().optional(),
    challengeTaraweeh: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.preset === "custom") {
      if (!v.city) ctx.addIssue({ code: "custom", path: ["city"], message: "Which city?" });
      if (v.latitude === undefined || v.latitude < -90 || v.latitude > 90)
        ctx.addIssue({ code: "custom", path: ["latitude"], message: "Latitude is -90 to 90" });
      if (v.longitude === undefined || v.longitude < -180 || v.longitude > 180)
        ctx.addIssue({ code: "custom", path: ["longitude"], message: "Longitude is -180 to 180" });
    } else if (!CITY_PRESETS.some((p) => p.key === v.preset)) {
      ctx.addIssue({ code: "custom", path: ["preset"], message: "Pick a city" });
    }
    if (v.challenge) {
      if (!v.challengeTitle || v.challengeTitle.length < 3)
        ctx.addIssue({ code: "custom", path: ["challengeTitle"], message: "Name the challenge" });
      if (!dateKey.safeParse(v.challengeStart).success)
        ctx.addIssue({ code: "custom", path: ["challengeStart"], message: "Pick a start date" });
      if (v.challengeEid && (!dateKey.safeParse(v.challengeEid).success || v.challengeEid <= (v.challengeStart ?? "")))
        ctx.addIssue({ code: "custom", path: ["challengeEid"], message: "Eid comes after the start" });
    }
  });

type SquadInput = z.infer<typeof schema>;

const STEP_OF: Record<string, number> = {
  name: 0,
  masjidName: 0,
  preset: 1,
  city: 1,
  country: 1,
  latitude: 1,
  longitude: 1,
  meetPoint: 1,
  method: 2,
  asrSchool: 2,
  FAJR: 3,
  DHUHR: 3,
  ASR: 3,
  MAGHRIB: 3,
  ISHA: 3,
  weekday: 4,
  weekend: 4,
};

function parse(formData: FormData) {
  const str = (k: string) => (formData.get(k) as string | null) ?? undefined;
  return schema.safeParse({
    name: str("name"),
    masjidName: str("masjidName"),
    preset: str("preset") ?? "",
    city: str("city"),
    country: str("country"),
    latitude: str("latitude"),
    longitude: str("longitude"),
    meetPoint: str("meetPoint"),
    method: str("method"),
    asrSchool: str("asrSchool"),
    ...Object.fromEntries(DAILY.map((p) => [p, str(`offset_${p}`)])),
    weekday: formData.getAll("weekday"),
    weekend: formData.getAll("weekend"),
    challenge: formData.get("challenge") === "on",
    challengeTitle: str("challengeTitle"),
    challengeStart: str("challengeStart"),
    challengeEid: str("challengeEid") || undefined,
    challengeTaraweeh: formData.get("challengeTaraweeh") === "on",
  });
}

function errorsOf(error: z.ZodError): SquadFormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  const step = Math.min(...Object.keys(fieldErrors).map((k) => STEP_OF[k] ?? 5));
  return { fieldErrors, step };
}

/**
 * Where the masjid is and which timezone it keeps. Presets carry both; for typed
 * coordinates we ask Aladhan once, which also gives today's times to cache.
 */
async function resolveLocation(v: SquadInput): Promise<
  | { ok: true; city: string; country: string; latitude: number; longitude: number; timezone: string; probe?: { dateKey: string; parsed: ParsedTimings } }
  | { ok: false; state: SquadFormState }
> {
  const preset = CITY_PRESETS.find((p) => p.key === v.preset);
  if (preset) {
    const { city, country, latitude, longitude, timezone } = preset;
    return { ok: true, city, country, latitude, longitude, timezone };
  }
  const latitude = v.latitude!;
  const longitude = v.longitude!;
  const probeKey = dateKeyIn("UTC");
  try {
    const parsed = await fetchTimings({ dateKey: probeKey, lat: latitude, lng: longitude, method: v.method, school: v.asrSchool });
    return { ok: true, city: v.city!, country: v.country ?? "", latitude, longitude, timezone: parsed.timezone, probe: { dateKey: probeKey, parsed } };
  } catch {
    return {
      ok: false,
      state: { step: 1, error: "We couldn't look up prayer times for those coordinates. Try again, or pick a city preset." },
    };
  }
}

function leaderCheck(user: CurrentUser): SquadFormState | null {
  if (user.ageBand !== "ADULT_18_PLUS") return { error: "Squad leaders need to be 18 or over" };
  return null;
}

export async function createSquad(_prev: SquadFormState, formData: FormData): Promise<SquadFormState> {
  const user = await requireUser("LEADER");
  const denied = leaderCheck(user);
  if (denied) return denied;

  const parsed = parse(formData);
  if (!parsed.success) return errorsOf(parsed.error);
  const v = parsed.data;
  const loc = await resolveLocation(v);
  if (!loc.ok) return loc.state;

  const inviteCode = await createUniqueInviteCode(async (code) => (await db.squad.count({ where: { inviteCode: code } })) > 0);
  const squad = await db.squad.create({
    data: {
      name: v.name,
      masjidName: v.masjidName,
      city: loc.city,
      country: loc.country,
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: loc.timezone,
      meetPoint: v.meetPoint,
      method: v.method,
      asrSchool: v.asrSchool,
      iqamahOffsets: { FAJR: v.FAJR, DHUHR: v.DHUHR, ASR: v.ASR, MAGHRIB: v.MAGHRIB, ISHA: v.ISHA },
      weekdayPrayers: v.weekday,
      weekendPrayers: v.weekend,
      inviteCode,
      isDemo: false,
      leaderId: user.id,
      members: { create: { userId: user.id, isLeader: true, consentStatus: "NOT_REQUIRED" } },
      challenges: v.challenge
        ? { create: { title: v.challengeTitle!, startDate: v.challengeStart!, days: 30, taraweeh: v.challengeTaraweeh, eidDate: v.challengeEid ?? null } }
        : undefined,
    },
  });

  const today = dateKeyIn(loc.timezone);
  if (loc.probe?.dateKey === today) await savePrayerDay(squad.id, today, loc.probe.parsed);
  try {
    await ensureSlots(squad.id, today);
  } catch (e) {
    // Home retries on the next load; creating the squad shouldn't fail because Aladhan is slow
    console.warn("ensureSlots after createSquad failed:", e);
  }

  if (user.activeRole !== "LEADER") await createSession(user.id, "LEADER");
  redirect("/squad/invite?new=1");
}

export async function updateSquad(squadId: string, _prev: SquadFormState, formData: FormData): Promise<SquadFormState> {
  const user = await requireUser("LEADER");
  const squad = await getLedSquad(user.id, squadId);
  if (!squad) return { error: "Only this squad's leader can change its settings" };

  const parsed = parse(formData);
  if (!parsed.success) return errorsOf(parsed.error);
  const v = parsed.data;

  // Keep the stored location when the leader didn't touch it
  const samePlace = v.preset === "custom" && v.latitude === squad.latitude && v.longitude === squad.longitude;
  const loc = samePlace
    ? { ok: true as const, city: v.city!, country: v.country ?? "", latitude: squad.latitude, longitude: squad.longitude, timezone: squad.timezone }
    : await resolveLocation(v);
  if (!loc.ok) return loc.state;

  const today = dateKeyIn(loc.timezone);
  const timesChanged =
    loc.latitude !== squad.latitude || loc.longitude !== squad.longitude || v.method !== squad.method || v.asrSchool !== squad.asrSchool;

  // The editable challenge is the latest one; a running challenge can't be switched off
  const editable = [...squad.challenges].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  if (!v.challenge && editable && editable.startDate <= today) {
    return { step: 5, fieldErrors: { challenge: "This challenge has started, so it stays on" } };
  }

  await db.$transaction(async (tx) => {
    await tx.squad.update({
      where: { id: squad.id },
      data: {
        name: v.name,
        masjidName: v.masjidName,
        city: loc.city,
        country: loc.country,
        latitude: loc.latitude,
        longitude: loc.longitude,
        timezone: loc.timezone,
        meetPoint: v.meetPoint,
        method: v.method,
        asrSchool: v.asrSchool,
        iqamahOffsets: { FAJR: v.FAJR, DHUHR: v.DHUHR, ASR: v.ASR, MAGHRIB: v.MAGHRIB, ISHA: v.ISHA },
        weekdayPrayers: v.weekday,
        weekendPrayers: v.weekend,
      },
    });
    if (timesChanged) await tx.prayerDay.deleteMany({ where: { squadId: squad.id, date: { gte: today } } });
    if (v.challenge) {
      const data = { title: v.challengeTitle!, startDate: v.challengeStart!, taraweeh: v.challengeTaraweeh, eidDate: v.challengeEid ?? null };
      if (editable) await tx.challenge.update({ where: { id: editable.id }, data });
      else await tx.challenge.create({ data: { ...data, squadId: squad.id, days: 30 } });
    } else if (editable) {
      await tx.challenge.delete({ where: { id: editable.id } });
    }
  });

  if (loc.ok && "probe" in loc && loc.probe?.dateKey === today) await savePrayerDay(squad.id, today, loc.probe.parsed);
  try {
    await ensureSlots(squad.id, today, { refresh: true });
  } catch (e) {
    console.warn("ensureSlots after updateSquad failed:", e);
  }
  return { saved: true };
}
