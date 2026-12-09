// Shared by the squad form (client) and squad actions (server). No user location is ever
// requested: these are city/masjid coordinates picked by the leader (plan.md D5).
import type { AsrSchool, CalcMethod } from "@prisma/client";

export interface CityPreset {
  key: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  method: CalcMethod;
  asrSchool: AsrSchool;
}

export const CITY_PRESETS: CityPreset[] = [
  { key: "london", city: "London", country: "United Kingdom", latitude: 51.5174, longitude: -0.0652, timezone: "Europe/London", method: "MOONSIGHTING", asrSchool: "HANAFI" },
  { key: "birmingham", city: "Birmingham", country: "United Kingdom", latitude: 52.4862, longitude: -1.8904, timezone: "Europe/London", method: "MOONSIGHTING", asrSchool: "HANAFI" },
  { key: "manchester", city: "Manchester", country: "United Kingdom", latitude: 53.4808, longitude: -2.2426, timezone: "Europe/London", method: "MOONSIGHTING", asrSchool: "HANAFI" },
  { key: "new-york", city: "New York", country: "United States", latitude: 40.7128, longitude: -74.006, timezone: "America/New_York", method: "ISNA", asrSchool: "STANDARD" },
  { key: "chicago", city: "Chicago", country: "United States", latitude: 41.8781, longitude: -87.6298, timezone: "America/Chicago", method: "ISNA", asrSchool: "STANDARD" },
  { key: "dearborn", city: "Dearborn, MI", country: "United States", latitude: 42.3223, longitude: -83.1763, timezone: "America/Detroit", method: "ISNA", asrSchool: "STANDARD" },
  { key: "toronto", city: "Toronto", country: "Canada", latitude: 43.6532, longitude: -79.3832, timezone: "America/Toronto", method: "ISNA", asrSchool: "HANAFI" },
  { key: "sydney", city: "Sydney", country: "Australia", latitude: -33.8688, longitude: 151.2093, timezone: "Australia/Sydney", method: "MWL", asrSchool: "STANDARD" },
];

export const METHOD_OPTIONS: { value: CalcMethod; label: string; hint: string }[] = [
  { value: "MOONSIGHTING", label: "Moonsighting Committee", hint: "Common in the UK" },
  { value: "ISNA", label: "ISNA", hint: "North America" },
  { value: "MWL", label: "Muslim World League", hint: "Europe, Australia" },
  { value: "UMM_AL_QURA", label: "Umm al-Qura", hint: "Makkah" },
  { value: "KARACHI", label: "Karachi", hint: "South Asia" },
];

export const SCHOOL_OPTIONS: { value: AsrSchool; label: string; hint: string }[] = [
  { value: "STANDARD", label: "Standard", hint: "Shafi'i, Maliki, Hanbali" },
  { value: "HANAFI", label: "Hanafi", hint: "Later Asr" },
];

/** "Open in Google Maps" for a meeting point. A search link: nothing about the user is sent. */
export function mapsLink(meetPoint: string, city?: string): string {
  const query = [meetPoint.trim(), city?.trim()].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const DEFAULT_RAMADAN = { title: "Ramadan 1448 Jama'ah Challenge", startDate: "2027-02-08", eidDate: "2027-03-09", days: 30 };
