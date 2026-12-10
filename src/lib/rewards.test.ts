import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_GIVER,
  earnersFor,
  eidTarget,
  giverDisplayName,
  giverPledgeView,
  progressFor,
  triggerLabel,
  type MemberAttendance,
  type RewardContext,
} from "./rewards";

const m = (userId: string, days: number, dates: string[] = []): MemberAttendance => ({ userId, days, dates: new Set(dates) });

const members = [
  m("u1", 31, ["2026-12-12"]),
  m("u2", 30, ["2026-12-12"]),
  m("u3", 12, ["2026-12-12"]),
  m("u4", 6, []),
  m("u5", 15, ["2026-12-11"]),
];
const ctx = (over: Partial<RewardContext> = {}): RewardContext => ({ members, challengeDays: 30, isEid: false, ...over });

describe("milestone pledges", () => {
  it("are earned at N distinct jama'ah days", () => {
    expect(earnersFor({ trigger: "MILESTONE", milestoneDays: 30 }, ctx())).toEqual(["u1", "u2"]);
    expect(earnersFor({ trigger: "MILESTONE", milestoneDays: 7 }, ctx())).toEqual(["u1", "u2", "u3", "u5"]);
    expect(earnersFor({ trigger: "MILESTONE", milestoneDays: 40 }, ctx())).toEqual([]);
  });

  it("with a recipient can only be earned by that child", () => {
    expect(earnersFor({ trigger: "MILESTONE", milestoneDays: 7, recipientUserId: "u3" }, ctx())).toEqual(["u3"]);
    expect(earnersFor({ trigger: "MILESTONE", milestoneDays: 7, recipientUserId: "u4" }, ctx())).toEqual([]);
  });

  it("show progress capped at the target", () => {
    expect(progressFor({ trigger: "MILESTONE", milestoneDays: 30 }, members[2], ctx())).toEqual({ current: 12, target: 30, label: "12 of 30 days", done: false });
    expect(progressFor({ trigger: "MILESTONE", milestoneDays: 30 }, members[0], ctx())).toMatchObject({ current: 30, done: true });
  });
});

describe("squad night pledges", () => {
  const rule = { trigger: "SQUAD_NIGHT" as const, targetDate: "2026-12-12", targetCount: 3 };

  it("go to everyone in the row once the headcount is reached", () => {
    expect(earnersFor(rule, ctx())).toEqual(["u1", "u2", "u3"]);
  });

  it("go to nobody below the headcount", () => {
    expect(earnersFor({ ...rule, targetCount: 4 }, ctx())).toEqual([]);
    expect(earnersFor({ ...rule, targetDate: "2026-12-11" }, ctx())).toEqual([]);
  });

  it("count the whole squad's headcount even for a single recipient", () => {
    expect(earnersFor({ ...rule, recipientUserId: "u3" }, ctx())).toEqual(["u3"]);
    expect(earnersFor({ ...rule, recipientUserId: "u4" }, ctx())).toEqual([]);
  });

  it("show the squad's headcount as progress", () => {
    expect(progressFor({ ...rule, targetCount: 8 }, members[0], ctx())).toEqual({ current: 3, target: 8, label: "3 of 8 in the row", done: false });
    expect(progressFor(rule, members[3], ctx()).done).toBe(false);
    expect(progressFor(rule, members[0], ctx()).done).toBe(true);
  });
});

describe("Eid pledges", () => {
  const rule = { trigger: "EID" as const };

  it("need half the challenge, rounded up", () => {
    expect(eidTarget(30)).toBe(15);
    expect(eidTarget(29)).toBe(15);
    expect(eidTarget(12)).toBe(6);
    expect(eidTarget(0)).toBe(1);
  });

  it("are only earned on Eid", () => {
    expect(earnersFor(rule, ctx())).toEqual([]);
    expect(earnersFor(rule, ctx({ isEid: true }))).toEqual(["u1", "u2", "u5"]);
  });

  it("in a preview count the days so far", () => {
    expect(earnersFor(rule, ctx({ isEid: true, challengeDays: 12 }))).toEqual(["u1", "u2", "u3", "u4", "u5"]);
    expect(earnersFor(rule, ctx({ isEid: true, challengeDays: 14 }))).toEqual(["u1", "u2", "u3", "u5"]);
  });
});

describe("labels", () => {
  it("describe each trigger", () => {
    expect(triggerLabel({ trigger: "MILESTONE", milestoneDays: 7 })).toBe("At 7 days of praying together");
    expect(triggerLabel({ trigger: "SQUAD_NIGHT", targetDate: "2026-12-12", targetCount: 8 })).toBe("Squad night: 8+ in the row on Sat 12 Dec");
    expect(triggerLabel({ trigger: "EID" })).toMatch(/^On Eid/);
  });

  it("hide anonymous givers and use partners' business names", () => {
    const giver = { name: "Hassan Qureshi", businessName: "Al-Noor Grill" };
    expect(giverDisplayName({ anonymous: true, giverType: "PARTNER", giver })).toBe(ANONYMOUS_GIVER);
    expect(giverDisplayName({ anonymous: false, giverType: "PARTNER", giver })).toBe("Al-Noor Grill");
    expect(giverDisplayName({ anonymous: false, giverType: "ANSAR", giver: { name: "Uncle Rashid", businessName: null } })).toBe("Uncle Rashid");
  });
});

describe("giver view", () => {
  const pledge = {
    id: "p1",
    kind: "EIDI" as const,
    mealType: null,
    description: "£10 Eidi",
    status: "APPROVED" as const,
    anonymous: false,
    givenAt: null,
    trigger: "MILESTONE" as const,
    milestoneDays: 30,
    recipientUserId: null,
  };

  it("carries the squad name and headcounts only, never a member", () => {
    const view = giverPledgeView(pledge, "East London Fajr Squad", { earned: 7, eligible: 9 });
    expect(Object.keys(view).sort()).toEqual(
      ["anonymous", "description", "earned", "eligible", "givenAt", "id", "kind", "mealType", "squadName", "status", "trigger"].sort(),
    );
    expect(view).toMatchObject({ squadName: "East London Fajr Squad", earned: 7, eligible: 9 });
    const json = JSON.stringify(view);
    for (const leak of ["u1", "userId", "recipient", "Yusuf", "name\""]) expect(json).not.toContain(leak);
  });

  it("counts a family pledge as one eligible child", () => {
    expect(giverPledgeView({ ...pledge, recipientUserId: "u3" }, "Squad", { earned: 0, eligible: 9 }).eligible).toBe(1);
  });
});
