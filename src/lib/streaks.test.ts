import { describe, expect, it } from "vitest";
import { addDays } from "./schedule";
import { personalStreak, squadDayHit, squadStreak, type SquadDay } from "./streaks";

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

describe("squadStreak", () => {
  const since = addDays(today, -29);
  const map = (entries: [number, SquadDay][]) => new Map(entries.map(([back, d]) => [addDays(today, -back), d]));

  it("counts a day when check-ins reach 60% of members × prayers", () => {
    expect(squadDayHit({ checkIns: 18, expected: 30 })).toBe(true);
    expect(squadDayHit({ checkIns: 17, expected: 30 })).toBe(false);
    expect(squadDayHit({ checkIns: 0, expected: 0 })).toBe(false);
  });

  it("counts consecutive hit days and stops at a missed one", () => {
    const days = map([
      [0, { checkIns: 20, expected: 30 }],
      [1, { checkIns: 25, expected: 30 }],
      [2, { checkIns: 10, expected: 30 }],
      [3, { checkIns: 30, expected: 30 }],
    ]);
    expect(squadStreak({ today, since, days })).toBe(2);
  });

  it("doesn't break on today before the squad has hit it", () => {
    const days = map([
      [0, { checkIns: 2, expected: 30 }],
      [1, { checkIns: 25, expected: 30 }],
      [2, { checkIns: 25, expected: 30 }],
    ]);
    expect(squadStreak({ today, since, days })).toBe(2);
  });

  it("skips days with nothing expected (no prayers or everyone excused)", () => {
    const days = map([
      [1, { checkIns: 25, expected: 30 }],
      [2, { checkIns: 0, expected: 0 }],
      [4, { checkIns: 25, expected: 30 }],
    ]);
    expect(squadStreak({ today, since, days })).toBe(2);
  });
});
