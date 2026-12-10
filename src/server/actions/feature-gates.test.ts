/**
 * Switched-off features refuse at the server action, before auth or any database access
 * (SAFF_SIMPLIFY.md §2). The db is an empty object, so any query would throw.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const requireUser = vi.fn(async () => {
  throw new Error("requireUser reached");
});

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/lib/auth/current-user", () => ({ requireUser, getCurrentUser: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ createSession: vi.fn(), destroySession: vi.fn(), getSession: vi.fn() }));

const { awardBonus, excuseMember } = await import("./bonus");
const { pickForfeit, markForfeitDone, confirmForfeit } = await import("./forfeit");
const { requestSchoolCheckIn, decideSchoolCheckIn } = await import("./school");
const { requestRide, rideAction, scanParent, demoSimulateScan, setBlocked } = await import("./rides");
const { addChild, joinChildToSquad, confirmConsent } = await import("./membership");
const { demoLogin, switchRole } = await import("./auth");
const { createPledge } = await import("./pledge");

const OFF = { ok: false, error: "This feature is switched off" };
const KEYS = [
  "FEATURE_BONUS_POINTS",
  "FEATURE_COMEBACK",
  "FEATURE_FORFEITS",
  "FEATURE_SCHOOL_CHECKIN",
  "FEATURE_RIDES",
  "FEATURE_SQUAD_VS_SQUAD",
  "FEATURE_PARENT_ROLE",
  "FEATURE_PARTNER_ROLE",
];

beforeEach(() => {
  requireUser.mockClear();
  for (const k of KEYS) vi.stubEnv(k, "");
});
afterEach(() => vi.unstubAllEnvs());

describe("with every switch off", () => {
  it("refuses the bonus, forfeit, school and ride actions before auth", async () => {
    expect(await awardBonus({ userId: "u1", category: "QURAN", points: 2 })).toEqual(OFF);
    expect(await pickForfeit("s1", "shoes")).toEqual(OFF);
    expect(await markForfeitDone("f1")).toEqual(OFF);
    expect(await confirmForfeit("f1")).toEqual(OFF);
    expect(await requestSchoolCheckIn("DHUHR")).toEqual(OFF);
    expect(await decideSchoolCheckIn("r1", true)).toEqual(OFF);
    expect(await requestRide("c1", "s1")).toEqual(OFF);
    expect(await rideAction("r1", "offer")).toEqual(OFF);
    expect(await scanParent("token")).toEqual(OFF);
    expect(await demoSimulateScan("p1")).toEqual(OFF);
    expect(await setBlocked("p1", true)).toEqual(OFF);
    expect(requireUser).not.toHaveBeenCalled();
  });

  it("refuses the parent-only child actions", async () => {
    expect(await addChild({}, new FormData())).toEqual({ error: OFF.error });
    expect(await joinChildToSquad("c1", {}, new FormData())).toEqual({ error: OFF.error });
    await expect(confirmConsent("m1")).rejects.toThrow(OFF.error);
    expect(requireUser).not.toHaveBeenCalled();
  });

  it("refuses demo login as Parent or Partner", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    for (const role of ["PARENT", "PARTNER"]) {
      const fd = new FormData();
      fd.set("role", role);
      expect(await demoLogin({}, fd)).toEqual({ error: OFF.error });
    }
  });

  it("keeps the private excuse tool (not behind a switch)", async () => {
    await expect(excuseMember({ userId: "u1", day: "today", reason: "ill" })).rejects.toThrow("requireUser reached");
    expect(requireUser).toHaveBeenCalled();
  });

  it("switchRole refuses a switched-off role", async () => {
    requireUser.mockResolvedValueOnce({ id: "u1", roles: ["PARENT", "ANSAR"] } as never);
    await expect(switchRole("PARENT")).rejects.toThrow(OFF.error);
  });

  it("createPledge refuses a gift set aside for one child", async () => {
    requireUser.mockResolvedValueOnce({ id: "u1", activeRole: "PARENT", isDemo: true } as never);
    const res = await createPledge({
      squadId: "s1",
      kind: "EIDI",
      description: "£10 Eidi",
      trigger: "EID",
      anonymous: false,
      recipientUserId: "c1",
    });
    expect(res).toEqual(OFF);
  });
});

describe("with a switch on", () => {
  it("awardBonus gets past the gate", async () => {
    vi.stubEnv("FEATURE_BONUS_POINTS", "true");
    await expect(awardBonus({ userId: "u1", category: "QURAN", points: 2 })).rejects.toThrow("requireUser reached");
    expect(requireUser).toHaveBeenCalled();
  });

  it("rides need the parent role as well", async () => {
    vi.stubEnv("FEATURE_RIDES", "true");
    expect(await requestRide("c1", "s1")).toEqual(OFF);
    vi.stubEnv("FEATURE_PARENT_ROLE", "true");
    await expect(requestRide("c1", "s1")).rejects.toThrow("requireUser reached");
  });

  it('only the exact value "true" counts', async () => {
    vi.stubEnv("FEATURE_FORFEITS", "TRUE");
    expect(await pickForfeit("s1", "shoes")).toEqual(OFF);
  });
});
