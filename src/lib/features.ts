/**
 * Feature switches (SAFF_SIMPLIFY.md §2). Server-only: never exposed through NEXT_PUBLIC_.
 * Only the exact string "true" turns a switch on; anything else (unset, "TRUE", "1") is off.
 * The server passes plain booleans to client components as props where needed.
 */
import "server-only";
import { connection } from "next/server";

export const FEATURE_KEYS = {
  bonusPoints: "FEATURE_BONUS_POINTS",
  comeback: "FEATURE_COMEBACK",
  forfeits: "FEATURE_FORFEITS",
  schoolCheckin: "FEATURE_SCHOOL_CHECKIN",
  rides: "FEATURE_RIDES",
  squadVsSquad: "FEATURE_SQUAD_VS_SQUAD",
  parentRole: "FEATURE_PARENT_ROLE",
  partnerRole: "FEATURE_PARTNER_ROLE",
} as const;

export type FeatureName = keyof typeof FEATURE_KEYS;
export type Features = Record<FeatureName, boolean>;

export function parseFeatures(env: Record<string, string | undefined>): Features {
  const out = {} as Features;
  for (const [name, key] of Object.entries(FEATURE_KEYS) as [FeatureName, string][]) out[name] = env[key] === "true";
  return out;
}

/** Sync read for server actions and route handlers. */
export function getFeatures(): Features {
  return parseFeatures(process.env);
}

/** For pages and server components: waits for the request so the value is never baked in at build time. */
export async function loadFeatures(): Promise<Features> {
  await connection();
  return getFeatures();
}

/** Rides only work between Parent accounts, so they need both switches. */
export function ridesOn(f: Features) {
  return f.rides && f.parentRole;
}

export const FEATURE_OFF = "This feature is switched off";

/** The standard refusal a disabled server action returns. */
export function featureOff(): { ok: false; error: string } {
  return { ok: false, error: FEATURE_OFF };
}
