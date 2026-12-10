import { describe, expect, it } from "vitest";
import { rankRows, squadVsSquad, sumPoints } from "./leaderboard";

describe("rankRows", () => {
  it("ranks by points with shared ranks for ties", () => {
    const ranked = rankRows([
      { id: "a", name: "Zayd", points: 40 },
      { id: "b", name: "Adam", points: 55 },
      { id: "c", name: "Ibrahim", points: 40 },
      { id: "d", name: "Musa", points: 10 },
    ]);
    expect(ranked.map((r) => [r.name, r.rank])).toEqual([
      ["Adam", 1],
      ["Ibrahim", 2],
      ["Zayd", 2],
      ["Musa", 4],
    ]);
  });

  it("gives everyone rank 1 when all are level", () => {
    expect(rankRows([{ id: "a", name: "A", points: 0 }, { id: "b", name: "B", points: 0 }]).map((r) => r.rank)).toEqual([1, 1]);
  });
});

describe("squadVsSquad", () => {
  const squads = [
    { id: "s1", name: "East London Fajr Squad", city: "London", total: 900, members: 10 },
    { id: "s2", name: "Brick Lane Isha Crew", city: "London", total: 600, members: 6 },
    { id: "s3", name: "Dearborn Dawn Squad", city: "Dearborn, MI", total: 560, members: 7 },
  ];

  it("ranks by points per member", () => {
    const rows = squadVsSquad(squads, "s1");
    expect(rows.map((r) => [r.name, r.perMember, r.rank])).toEqual([
      ["Brick Lane Isha Crew", 100, 1],
      ["East London Fajr Squad", 90, 2],
      ["Dearborn Dawn Squad", 80, 3],
    ]);
    expect(rows.find((r) => r.isMine)?.id).toBe("s1");
  });

  it("exposes squad-level fields only, never anything about a person", () => {
    for (const row of squadVsSquad(squads)) {
      expect(Object.keys(row).sort()).toEqual(["city", "id", "isMine", "name", "perMember", "rank", "total"]);
    }
  });

  it("handles a squad with no members", () => {
    expect(squadVsSquad([{ id: "x", name: "New", city: "Leeds", total: 0, members: 0 }])[0].perMember).toBe(0);
  });
});

describe("sumPoints (bonus switch)", () => {
  const checkIns = [
    { key: "amir", points: 30 },
    { key: "bilal", points: 25 },
    { key: "amir", points: 15 },
  ];
  const bonuses = [
    { key: "bilal", points: 10 },
    { key: "bilal", points: 10 },
    { key: "cara", points: 8 },
  ];

  it("adds bonus points when the switch is on", () => {
    expect(Object.fromEntries(sumPoints(checkIns, bonuses, true))).toEqual({ amir: 45, bilal: 45, cara: 8 });
  });

  it("counts check-ins only when the switch is off", () => {
    expect(Object.fromEntries(sumPoints(checkIns, bonuses, false))).toEqual({ amir: 45, bilal: 25 });
  });

  it("ranks on the visible totals, so a bonus never decides the order when off", () => {
    const rows = (include: boolean) => {
      const t = sumPoints(checkIns, bonuses, include);
      return rankRows(["amir", "bilal", "cara"].map((id) => ({ id, name: id, points: t.get(id) ?? 0 })));
    };
    expect(rows(true).map((r) => [r.id, r.rank])).toEqual([["amir", 1], ["bilal", 1], ["cara", 3]]);
    expect(rows(false).map((r) => [r.id, r.rank])).toEqual([["amir", 1], ["bilal", 2], ["cara", 3]]);
  });

  it("squad vs squad per member uses the totals without bonuses when off", () => {
    const t = sumPoints([{ key: "s1", points: 100 }], [{ key: "s1", points: 50 }], false);
    expect(squadVsSquad([{ id: "s1", name: "S1", city: "X", total: t.get("s1") ?? 0, members: 4 }])[0].perMember).toBe(25);
  });
});
