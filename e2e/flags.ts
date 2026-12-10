/**
 * The feature switches as the app sees them. Mirrors parseFeatures in src/lib/features.ts
 * (that module is server-only, so it can't be imported here). playwright.config.ts loads
 * .env first, so specs and the dev server read the same values.
 */
const KEYS = {
  bonusPoints: "FEATURE_BONUS_POINTS",
  comeback: "FEATURE_COMEBACK",
  forfeits: "FEATURE_FORFEITS",
  schoolCheckin: "FEATURE_SCHOOL_CHECKIN",
  rides: "FEATURE_RIDES",
  squadVsSquad: "FEATURE_SQUAD_VS_SQUAD",
  parentRole: "FEATURE_PARENT_ROLE",
  partnerRole: "FEATURE_PARTNER_ROLE",
} as const;

try {
  process.loadEnvFile?.(".env");
} catch {
  // No .env: use the shell's values
}

export const flags = Object.fromEntries(Object.entries(KEYS).map(([name, key]) => [name, process.env[key] === "true"])) as Record<
  keyof typeof KEYS,
  boolean
>;

/** Rides only work between Parent accounts. */
export const ridesOn = flags.rides && flags.parentRole;
export const allOff = Object.values(flags).every((v) => !v);
export const allOn = Object.values(flags).every((v) => v);
