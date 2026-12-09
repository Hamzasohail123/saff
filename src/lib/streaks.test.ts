import { describe, expect, it } from "vitest";
import { addDays } from "./schedule";
import { personalStreak } from "./streaks";

const today = "2026-12-09";
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, -i));
const all = new Set(days(30));

describe("personalStreak", () => {
  it("counts consecutive attended days including today", () => {
    expect(personalStreak({ today, since: addDays(today, -29), attended: new Set(days(5)), excused: new Set(), scheduled: all })).toBe(5);
  });

  it("doesn't break on today before the member has checked in", () => {
    const attended = new Set(days(4).slice(1));
    expect(personalStreak({ today, since: addDays(today, -29), attended, excused: new Set(), scheduled: all })).toBe(3);
  });

  it("breaks on a missed scheduled day", () => {
    const attended = new Set([today, addDays(today, -1), addDays(today, -3)]);
    expect(personalStreak({ today, since: addDays(today, -29), attended, excused: new Set(), scheduled: all })).toBe(2);
  });

  it("skips excused days and days with nothing scheduled", () => {
    const attended = new Set([today, addDays(today, -2), addDays(today, -4)]);
    const excused = new Set([addDays(today, -1)]);
    const scheduled = new Set([...all].filter((d) => d !== addDays(today, -3)));
    expect(personalStreak({ today, since: addDays(today, -29), attended, excused, scheduled })).toBe(3);
  });

  it("stops at the join date", () => {
    expect(personalStreak({ today, since: addDays(today, -1), attended: all, excused: new Set(), scheduled: all })).toBe(2);
    expect(personalStreak({ today, since: today, attended: new Set(), excused: new Set(), scheduled: all })).toBe(0);
  });
});
