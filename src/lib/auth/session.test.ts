import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { SESSION_MAX_AGE_S, signSessionToken, verifySessionToken } from "./token";

const SECRET = "test-secret-that-is-long-enough-123";

describe("session token", () => {
  it("round-trips the user id and role", async () => {
    const token = await signSessionToken({ sub: "user_1", role: "LEADER" }, SECRET);
    expect(await verifySessionToken(token, SECRET)).toEqual({ sub: "user_1", role: "LEADER" });
  });

  it("rejects a tampered payload", async () => {
    const token = await signSessionToken({ sub: "user_1", role: "MEMBER" }, SECRET);
    const [h, , s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "user_1", role: "LEADER", exp: 9999999999 })).toString("base64url");
    expect(await verifySessionToken(`${h}.${forged}.${s}`, SECRET)).toBeNull();
  });

  it("rejects a tampered signature", async () => {
    const token = await signSessionToken({ sub: "user_1", role: "MEMBER" }, SECRET);
    const flipped = token.slice(0, -2) + (token.at(-2) === "A" ? "B" : "A") + token.at(-1);
    expect(await verifySessionToken(flipped, SECRET)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const token = await signSessionToken({ sub: "user_1", role: "MEMBER" }, "another-secret-long-enough-456");
    expect(await verifySessionToken(token, SECRET)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const longAgo = Math.floor(Date.now() / 1000) - SESSION_MAX_AGE_S - 60;
    const token = await signSessionToken({ sub: "user_1", role: "MEMBER" }, SECRET, longAgo);
    expect(await verifySessionToken(token, SECRET)).toBeNull();
  });

  it("rejects an unknown role and malformed input", async () => {
    const bad = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    expect(await verifySessionToken(bad, SECRET)).toBeNull();
    expect(await verifySessionToken("not-a-jwt", SECRET)).toBeNull();
    expect(await verifySessionToken(undefined, SECRET)).toBeNull();
  });
});
