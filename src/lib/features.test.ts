import { describe, expect, it } from "vitest";
import { FEATURE_KEYS, parseFeatures, ridesOn } from "./features";

const names = Object.keys(FEATURE_KEYS) as (keyof typeof FEATURE_KEYS)[];

describe("parseFeatures", () => {
  it("defaults every switch to off", () => {
    const f = parseFeatures({});
    for (const n of names) expect(f[n]).toBe(false);
  });

  it('only the exact string "true" turns a switch on', () => {
    for (const v of ["TRUE", "True", "1", "yes", " true", "true ", "", "false", "on"]) {
      expect(parseFeatures({ FEATURE_BONUS_POINTS: v }).bonusPoints).toBe(false);
    }
    expect(parseFeatures({ FEATURE_BONUS_POINTS: "true" }).bonusPoints).toBe(true);
  });

  it("maps each env key to its own boolean", () => {
    for (const n of names) {
      const f = parseFeatures({ [FEATURE_KEYS[n]]: "true" });
      for (const m of names) expect(f[m]).toBe(m === n);
    }
  });

  it("rides need the parent role too", () => {
    expect(ridesOn(parseFeatures({ FEATURE_RIDES: "true" }))).toBe(false);
    expect(ridesOn(parseFeatures({ FEATURE_RIDES: "true", FEATURE_PARENT_ROLE: "true" }))).toBe(true);
  });
});
