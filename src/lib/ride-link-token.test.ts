import { describe, expect, it } from "vitest";
import { RIDE_LINK_TTL_MS, signRideLinkToken, verifyRideLinkToken } from "./ride-link-token";

const SECRET = "test-ride-secret-0123456789";
const USER = "cmabc123def456";
const NOW = 1_797_000_000_000;

describe("ride link token", () => {
  it("is valid for five minutes", () => {
    const t = signRideLinkToken(USER, NOW, SECRET);
    expect(verifyRideLinkToken(t, NOW, SECRET)).toEqual({ ok: true, userId: USER, expiresAt: NOW + RIDE_LINK_TTL_MS });
    expect(verifyRideLinkToken(t, NOW + RIDE_LINK_TTL_MS - 1, SECRET)).toMatchObject({ ok: true });
  });

  it("expires after five minutes", () => {
    const t = signRideLinkToken(USER, NOW, SECRET);
    expect(verifyRideLinkToken(t, NOW + RIDE_LINK_TTL_MS + 1, SECRET)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a tampered user, expiry or signature as forged", () => {
    const [, exp, sig] = signRideLinkToken(USER, NOW, SECRET).split(".");
    expect(verifyRideLinkToken(`cmother999999.${exp}.${sig}`, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
    expect(verifyRideLinkToken(`${USER}.${Number(exp) + 60_000}.${sig}`, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
    const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
    expect(verifyRideLinkToken(`${USER}.${exp}.${flipped}`, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
    expect(verifyRideLinkToken(signRideLinkToken(USER, NOW, "another-secret-abcdefgh"), NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects a signed expiry further out than one TTL", () => {
    const far = signRideLinkToken(USER, NOW + 60 * 60_000, SECRET);
    expect(verifyRideLinkToken(far, NOW, SECRET)).toEqual({ ok: false, reason: "forged" });
  });

  it("rejects malformed input", () => {
    for (const bad of ["", "a.b", "a.b.c.d", `${USER}.soon.${"x".repeat(22)}`, `${USER}.123.short`, "x".repeat(200)]) {
      expect(verifyRideLinkToken(bad, NOW, SECRET)).toEqual({ ok: false, reason: "malformed" });
    }
  });
});
