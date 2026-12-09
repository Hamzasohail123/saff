import { describe, expect, it } from "vitest";
import { comebackMessage } from "./comeback";

const TEMPLATE = /^\d+ pts to climb \d+ places?\. [A-Za-z' ]+ = \+\d+$/;

describe("comebackMessage", () => {
  it("shows the gap to win back the places lost", () => {
    // Was 3rd yesterday, now 5th: getting back to 3rd means passing 52 and 60
    const c = comebackMessage({ myPoints: 49, myRank: 5, rankYesterday: 3, pointsAbove: [90, 75, 60, 52], missedLast: false })!;
    expect(c.gap).toBe(12);
    expect(c.places).toBe(2);
    expect(c.text).toBe("12 pts to climb 2 places. Fajr in jama'ah = +15");
    expect(c.text).toMatch(TEMPLATE);
  });

  it("counts every tied member the gap passes", () => {
    const c = comebackMessage({ myPoints: 40, myRank: 4, rankYesterday: null, pointsAbove: [80, 43, 43], missedLast: true })!;
    expect(c.gap).toBe(4);
    expect(c.places).toBe(2);
    expect(c.text).toBe("4 pts to climb 2 places. Quran after Asr = +4");
  });

  it("suggests the smallest bonus that closes the gap", () => {
    expect(comebackMessage({ myPoints: 40, myRank: 2, rankYesterday: null, pointsAbove: [45], missedLast: true })!.text).toBe(
      "6 pts to climb 1 place. Helping out at the masjid = +6",
    );
    expect(comebackMessage({ myPoints: 40, myRank: 2, rankYesterday: null, pointsAbove: [48], missedLast: true })!.text).toBe(
      "9 pts to climb 1 place. Bringing a friend to jama'ah = +10",
    );
  });

  it("stays quiet when nothing went wrong or there's nobody to climb past", () => {
    expect(comebackMessage({ myPoints: 40, myRank: 3, rankYesterday: 3, pointsAbove: [50, 60], missedLast: false })).toBeNull();
    expect(comebackMessage({ myPoints: 40, myRank: 3, rankYesterday: 4, pointsAbove: [50, 60], missedLast: false })).toBeNull();
    expect(comebackMessage({ myPoints: 90, myRank: 1, rankYesterday: 1, pointsAbove: [], missedLast: true })).toBeNull();
  });

  it("only ever outputs the numbers-only template", () => {
    for (let mine = 0; mine < 60; mine += 7) {
      const c = comebackMessage({ myPoints: mine, myRank: 6, rankYesterday: 2, pointsAbove: [61, 70, 74, 88, 95], missedLast: true });
      expect(c?.text).toMatch(TEMPLATE);
      expect(Object.keys(c!).sort()).toEqual(["gap", "places", "suggestion", "text"]);
    }
  });
});
