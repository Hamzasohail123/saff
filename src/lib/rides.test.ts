import { describe, expect, it } from "vitest";
import { isTrustedLink, linkPair, transition, type RideState } from "./rides";

const tariq = { id: "tariq", trusted: false };
const faisal = { id: "faisal", trusted: true };
const stranger = { id: "stranger", trusted: false };
const system = { id: null, trusted: false };

const ride = (status: RideState["status"], driverId: string | null = null): RideState => ({ status, requesterId: "tariq", driverId });

describe("ride state machine", () => {
  it("runs the happy path end to end", () => {
    let r = ride("REQUESTED");
    for (const [action, actor, next] of [
      ["offer", faisal, "OFFERED"],
      ["approve", tariq, "APPROVED"],
      ["pickUp", faisal, "PICKED_UP"],
      ["arrive", system, "AT_MASJID"],
      ["dropHome", faisal, "DROPPED_HOME"],
    ] as const) {
      const t = transition(r, action, actor);
      expect(t, `${action}`).toMatchObject({ ok: true, status: next });
      if (t.ok) r = { ...r, status: t.status, driverId: t.driverId };
    }
    expect(r.driverId).toBe("faisal");
  });

  it("only lets verified, unblocked parents offer", () => {
    expect(transition(ride("REQUESTED"), "offer", stranger)).toMatchObject({ ok: false });
    expect(transition(ride("REQUESTED"), "offer", { id: "tariq", trusted: true })).toMatchObject({ ok: false });
    expect(transition(ride("REQUESTED"), "offer", system)).toMatchObject({ ok: false });
    expect(transition(ride("OFFERED", "faisal"), "offer", { id: "other", trusted: true })).toMatchObject({ ok: false });
  });

  it("only lets the child's parent approve or decline", () => {
    expect(transition(ride("OFFERED", "faisal"), "approve", faisal)).toMatchObject({ ok: false });
    expect(transition(ride("OFFERED", "faisal"), "approve", stranger)).toMatchObject({ ok: false });
    expect(transition(ride("REQUESTED"), "approve", tariq)).toMatchObject({ ok: false });
    expect(transition(ride("OFFERED", "faisal"), "decline", tariq)).toMatchObject({ ok: true, status: "DECLINED" });
    expect(transition(ride("OFFERED", "faisal"), "decline", faisal)).toMatchObject({ ok: false });
  });

  it("rejects skipped and out-of-order steps", () => {
    expect(transition(ride("OFFERED", "faisal"), "pickUp", faisal)).toMatchObject({ ok: false, error: "Wait for the parent to approve" });
    expect(transition(ride("APPROVED", "faisal"), "arrive", system)).toMatchObject({ ok: false });
    expect(transition(ride("APPROVED", "faisal"), "dropHome", faisal)).toMatchObject({ ok: false });
    expect(transition(ride("DROPPED_HOME", "faisal"), "pickUp", faisal)).toMatchObject({ ok: false });
    expect(transition(ride("CANCELLED", "faisal"), "approve", tariq)).toMatchObject({ ok: false });
  });

  it("sets At masjid only from the check-in, never by a person", () => {
    expect(transition(ride("PICKED_UP", "faisal"), "arrive", faisal)).toMatchObject({ ok: false });
    expect(transition(ride("PICKED_UP", "faisal"), "arrive", tariq)).toMatchObject({ ok: false });
  });

  it("lets the driver drop home from the car if the check-in never came", () => {
    expect(transition(ride("PICKED_UP", "faisal"), "dropHome", faisal)).toMatchObject({ ok: true, status: "DROPPED_HOME" });
    expect(transition(ride("AT_MASJID", "faisal"), "dropHome", tariq)).toMatchObject({ ok: false });
  });

  it("allows cancelling before pick-up only, by either parent", () => {
    expect(transition(ride("REQUESTED"), "cancel", tariq)).toMatchObject({ ok: true, status: "CANCELLED" });
    expect(transition(ride("APPROVED", "faisal"), "cancel", faisal)).toMatchObject({ ok: true, status: "CANCELLED" });
    expect(transition(ride("PICKED_UP", "faisal"), "cancel", tariq)).toMatchObject({ ok: false });
    expect(transition(ride("REQUESTED"), "cancel", stranger)).toMatchObject({ ok: false });
  });
});

describe("parent links", () => {
  it("store the pair in id order", () => {
    expect(linkPair("b", "a")).toEqual({ parentAId: "a", parentBId: "b" });
    expect(linkPair("a", "b")).toEqual({ parentAId: "a", parentBId: "b" });
  });

  it("are trusted only when verified and unblocked", () => {
    expect(isTrustedLink({ verifiedAt: new Date(), blockedById: null })).toBe(true);
    expect(isTrustedLink({ verifiedAt: null, blockedById: null })).toBe(false);
    expect(isTrustedLink({ verifiedAt: new Date(), blockedById: "x" })).toBe(false);
    expect(isTrustedLink(null)).toBe(false);
  });
});
