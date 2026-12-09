import { describe, expect, it } from "vitest";
import type { Timings } from "./aladhan";
import {
  activeChallenge,
  addDays,
  buildSlots,
  challengeDay,
  dateKeyIn,
  DEFAULT_OFFSETS,
  readOffsets,
  scheduledPrayers,
  upcomingChallenge,
  wallTimeToUtc,
} from "./schedule";

const LONDON: Timings = { FAJR: "06:12", DHUHR: "11:53", ASR: "14:06", MAGHRIB: "15:51", ISHA: "17:27" };
const squad = {
  weekdayPrayers: ["FAJR", "MAGHRIB", "ISHA"] as const,
  weekendPrayers: ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"] as const,
  weekendDays: [0, 6],
};
const s = { ...squad, weekdayPrayers: [...squad.weekdayPrayers], weekendPrayers: [...squad.weekendPrayers] };
const ramadan = { startDate: "2027-02-08", days: 30, taraweeh: true, eidDate: "2027-03-09" };
const warmup = { startDate: "2026-11-28", days: 30, taraweeh: false };

describe("scheduledPrayers", () => {
  it("uses the weekday list on a Wednesday and the weekend list on a Saturday", () => {
    expect(scheduledPrayers(s, null, "2026-12-09")).toEqual(["FAJR", "MAGHRIB", "ISHA"]);
    expect(scheduledPrayers(s, null, "2026-12-12")).toEqual(["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"]);
    expect(scheduledPrayers(s, null, "2026-12-13")).toHaveLength(5);
  });

  it("respects custom weekend days (e.g. Friday + Saturday)", () => {
    expect(scheduledPrayers({ ...s, weekendDays: [5, 6] }, null, "2026-12-11")).toHaveLength(5);
    expect(scheduledPrayers({ ...s, weekendDays: [5, 6] }, null, "2026-12-13")).toEqual(["FAJR", "MAGHRIB", "ISHA"]);
  });

  it("adds taraweeh only on days inside a taraweeh challenge", () => {
    expect(scheduledPrayers(s, ramadan, "2027-02-08")).toEqual(["FAJR", "MAGHRIB", "ISHA", "TARAWEEH"]);
    expect(scheduledPrayers(s, ramadan, "2027-03-09")).toEqual(["FAJR", "MAGHRIB", "ISHA", "TARAWEEH"]);
    expect(scheduledPrayers(s, ramadan, "2027-03-10")).not.toContain("TARAWEEH");
    expect(scheduledPrayers(s, ramadan, "2027-02-07")).not.toContain("TARAWEEH");
    expect(scheduledPrayers(s, warmup, "2026-12-09")).not.toContain("TARAWEEH");
  });
});

describe("buildSlots", () => {
  it("applies iqamah offsets in Europe/London (GMT in December)", () => {
    const slots = buildSlots(LONDON, DEFAULT_OFFSETS, ["FAJR", "MAGHRIB", "ISHA"], "Europe/London", "2026-12-09");
    expect(slots.map((x) => [x.prayer, x.adhanAt.toISOString(), x.iqamahAt.toISOString()])).toEqual([
      ["FAJR", "2026-12-09T06:12:00.000Z", "2026-12-09T06:32:00.000Z"],
      ["MAGHRIB", "2026-12-09T15:51:00.000Z", "2026-12-09T15:56:00.000Z"],
      ["ISHA", "2026-12-09T17:27:00.000Z", "2026-12-09T17:42:00.000Z"],
    ]);
  });

  it("handles British Summer Time", () => {
    expect(wallTimeToUtc("2027-06-01", "04:30", "Europe/London").toISOString()).toBe("2027-06-01T03:30:00.000Z");
  });

  it("converts America/Detroit (EST in winter, EDT after 14 Mar 2027)", () => {
    const detroit: Timings = { FAJR: "06:35", DHUHR: "12:20", ASR: "14:40", MAGHRIB: "17:05", ISHA: "18:35" };
    const [isha] = buildSlots(detroit, { ...DEFAULT_OFFSETS, ISHA: 10 }, ["ISHA"], "America/Detroit", "2026-12-09");
    expect(isha.adhanAt.toISOString()).toBe("2026-12-09T23:35:00.000Z");
    expect(isha.iqamahAt.toISOString()).toBe("2026-12-09T23:45:00.000Z");
    expect(wallTimeToUtc("2027-03-15", "06:30", "America/Detroit").toISOString()).toBe("2027-03-15T10:30:00.000Z");
  });

  it("puts taraweeh 10 min after Isha iqamah with a 5 min start, even when Isha itself isn't scheduled", () => {
    const [tar] = buildSlots(LONDON, DEFAULT_OFFSETS, ["TARAWEEH"], "Europe/London", "2027-02-08");
    // Isha 17:27 + 15 offset = 17:42 iqamah → taraweeh 17:52, "iqamah" 17:57
    expect(tar.prayer).toBe("TARAWEEH");
    expect(tar.adhanAt.toISOString()).toBe("2027-02-08T17:52:00.000Z");
    expect(tar.iqamahAt.toISOString()).toBe("2027-02-08T17:57:00.000Z");
  });

  it("keeps prayer order whatever order the schedule lists", () => {
    const slots = buildSlots(LONDON, DEFAULT_OFFSETS, ["ISHA", "FAJR", "TARAWEEH", "ASR"], "Europe/London", "2027-02-13");
    expect(slots.map((x) => x.prayer)).toEqual(["FAJR", "ASR", "ISHA", "TARAWEEH"]);
  });
});

describe("dates and challenges", () => {
  it("computes today in the squad timezone, not the server's", () => {
    const lateEveningInDetroit = new Date("2026-12-10T02:00:00Z");
    expect(dateKeyIn("America/Detroit", lateEveningInDetroit)).toBe("2026-12-09");
    expect(dateKeyIn("Europe/London", lateEveningInDetroit)).toBe("2026-12-10");
    expect(dateKeyIn("Australia/Sydney", new Date("2026-12-09T14:00:00Z"))).toBe("2026-12-10");
  });

  it("finds the running and upcoming challenge and the day number", () => {
    const list = [warmup, ramadan];
    expect(activeChallenge(list, "2026-12-09")).toBe(warmup);
    expect(challengeDay(warmup, "2026-12-09")).toBe(12);
    expect(upcomingChallenge(list, "2026-12-09")).toBe(ramadan);
    expect(activeChallenge(list, addDays("2027-02-08", 29))).toBe(ramadan);
    expect(activeChallenge(list, addDays("2027-02-08", 30))).toBeNull();
  });

  it("reads stored offsets defensively", () => {
    expect(readOffsets({ FAJR: 30, ISHA: "10" })).toEqual({ ...DEFAULT_OFFSETS, FAJR: 30, ISHA: 10 });
    expect(readOffsets(null)).toEqual(DEFAULT_OFFSETS);
    expect(readOffsets({ ASR: -5 })).toEqual(DEFAULT_OFFSETS);
  });
});
