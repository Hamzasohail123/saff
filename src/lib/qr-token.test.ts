import { describe, expect, it } from "vitest";
import { msUntilNextStep, QR_STEP_MS, signToken, verifyToken } from "./qr-token";

const SECRET = "test-secret-for-qr-tokens-32-bytes!!";
const SLOT = "cmabc123def456ghi789";
const OTHER = "cmzzz999yyy888xxx777";
const NOW = 1_796_000_000_000; // a fixed instant

describe("qr token", () => {
  it("accepts a token from the current step", () => {
    const token = signToken(SLOT, NOW, SECRET);
    expect(token.split(".")).toHaveLength(3);
    expect(verifyToken(token, NOW, SECRET)).toEqual({ ok: true, slotId: SLOT, step: Math.floor(NOW / QR_STEP_MS) });
  });

  it("accepts a token from the previous step (scan latency)", () => {
    const token = signToken(SLOT, NOW - QR_STEP_MS, SECRET);
    expect(verifyToken(token, NOW, SECRET).ok).toBe(true);
  });

  it("rejects a token two steps old as expired", () => {
    const token = signToken(SLOT, NOW - 2 * QR_STEP_MS, SECRET);
    expect(verifyToken(token, NOW, SECRET)).toEqual({ ok: false, reason: "expired" });
    expect(verifyToken(signToken(SLOT, NOW - 90_000, SECRET), NOW, SECRET)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a tampered signature as forged", () => {
    const token = signToken(SLOT, NOW, SECRET);
    const sig = token.split(".")[2];
    const flipped = token.slice(0, -sig.length) + (sig[0] === "A" ? "B" : "A") + sig.slice(1);
    expect(verifyToken(flipped, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects a signature made for another slot as forged", () => {
    const [, step, sig] = signToken(OTHER, NOW, SECRET).split(".");
    expect(verifyToken(`${SLOT}.${step}.${sig}`, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects a token signed with another secret as forged", () => {
    expect(verifyToken(signToken(SLOT, NOW, "another-secret"), NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects a future step as forged", () => {
    expect(verifyToken(signToken(SLOT, NOW + 2 * QR_STEP_MS, SECRET), NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects malformed tokens", () => {
    for (const bad of ["", "abc", "a.b", `${SLOT}.notanumber.${"x".repeat(22)}`, `${SLOT}.1.short`, `bad id!.1.${"x".repeat(22)}`, "x".repeat(200)]) {
      expect(verifyToken(bad, NOW, SECRET)).toEqual({ ok: false, reason: "malformed" });
    }
  });

  it("counts down to the next rotation", () => {
    const start = Math.floor(NOW / QR_STEP_MS) * QR_STEP_MS;
    expect(msUntilNextStep(start)).toBe(QR_STEP_MS);
    expect(msUntilNextStep(start + 10_000)).toBe(20_000);
  });
});
