import { describe, expect, it } from "vitest";
import { isDemoOpen, isWindowOpen } from "./checkin-window";

const adhanAt = new Date("2026-12-09T17:27:00Z");
const iqamahAt = new Date("2026-12-09T17:42:00Z");
const slot = { prayer: "ISHA" as const, adhanAt, iqamahAt, demoOpenUntil: null };
const at = (iso: string) => new Date(iso);
const real = { isDemo: false };
const demo = { isDemo: true };

describe("isWindowOpen", () => {
  it("is closed before adhan", () => {
    expect(isWindowOpen(slot, real, at("2026-12-09T17:26:59Z"))).toBe(false);
  });
  it("opens at adhan and stays open until iqamah + 20 min", () => {
    expect(isWindowOpen(slot, real, adhanAt)).toBe(true);
    expect(isWindowOpen(slot, real, at("2026-12-09T18:02:00Z"))).toBe(true);
    expect(isWindowOpen(slot, real, at("2026-12-09T18:02:01Z"))).toBe(false);
  });
  it("gives taraweeh 90 minutes after its start", () => {
    const t = { ...slot, prayer: "TARAWEEH" as const };
    expect(isWindowOpen(t, real, at("2026-12-09T19:12:00Z"))).toBe(true);
    expect(isWindowOpen(t, real, at("2026-12-09T19:12:01Z"))).toBe(false);
  });
  it("honours the demo override on demo squads only", () => {
    const forced = { ...slot, demoOpenUntil: at("2026-12-09T12:20:00Z") };
    const noon = at("2026-12-09T12:05:00Z");
    expect(isWindowOpen(forced, demo, noon)).toBe(true);
    expect(isDemoOpen(forced, demo, noon)).toBe(true);
    expect(isWindowOpen(forced, real, noon)).toBe(false);
    expect(isDemoOpen(forced, real, noon)).toBe(false);
    expect(isWindowOpen(forced, demo, at("2026-12-09T12:20:01Z"))).toBe(false);
  });
});
