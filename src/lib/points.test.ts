import { describe, expect, it } from "vitest";
import { bonusFits, checkInPoints, dailyBonusCap } from "./points";

describe("checkInPoints", () => {
  it("gives 10 for jama'ah and +5 for Fajr and Isha", () => {
    expect(checkInPoints("FAJR", "QR")).toBe(15);
    expect(checkInPoints("ISHA", "ROLLCALL")).toBe(15);
    expect(checkInPoints("MAGHRIB", "QR")).toBe(10);
    expect(checkInPoints("DHUHR", "ROLLCALL")).toBe(10);
  });
  it("gives 5 for a school prayer room and 10 for taraweeh", () => {
    expect(checkInPoints("DHUHR", "SCHOOL")).toBe(5);
    expect(checkInPoints("ASR", "SCHOOL")).toBe(5);
    expect(checkInPoints("TARAWEEH", "QR")).toBe(10);
  });
});

describe("dailyBonusCap", () => {
  it("equals the jama'ah points on offer that day", () => {
    expect(dailyBonusCap(["FAJR", "MAGHRIB", "ISHA"])).toBe(40);
    expect(dailyBonusCap(["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"])).toBe(60);
    expect(dailyBonusCap(["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA", "TARAWEEH"])).toBe(70);
    expect(dailyBonusCap([])).toBe(0);
  });
});

describe("bonusFits", () => {
  it("allows bonuses up to the cap and rejects anything over it", () => {
    expect(bonusFits(0, 10, 40)).toBe(true);
    expect(bonusFits(30, 10, 40)).toBe(true);
    expect(bonusFits(32, 10, 40)).toBe(false);
    expect(bonusFits(40, 2, 40)).toBe(false);
  });
  it("only accepts 2, 4, 6, 8 or 10", () => {
    expect(bonusFits(0, 3, 40)).toBe(false);
    expect(bonusFits(0, 12, 40)).toBe(false);
    expect(bonusFits(0, 0, 40)).toBe(false);
  });
});
