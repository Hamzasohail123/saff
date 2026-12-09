/**
 * In-person parent connection token (plan.md D21): `${userId}.${expiresAtMs}.${sig}`,
 * sig = base64url(HMAC-SHA256(RIDE_LINK_SECRET, `${userId}:${expiresAtMs}`)).slice(0, 22).
 * Valid for 5 minutes, so a screenshot sent over WhatsApp soon stops working.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const RIDE_LINK_TTL_MS = 5 * 60_000;
const SIG = /^[A-Za-z0-9_-]{22}$/;
const USER_ID = /^[a-z0-9]{8,40}$/i;

export type RideLinkResult = { ok: true; userId: string; expiresAt: number } | { ok: false; reason: "forged" | "expired" | "malformed" };

function secretOrThrow(secret?: string) {
  const s = secret ?? process.env.RIDE_LINK_SECRET;
  if (!s) throw new Error("RIDE_LINK_SECRET is not set");
  return s;
}

function sign(userId: string, expiresAt: number, secret: string) {
  return createHmac("sha256", secret).update(`${userId}:${expiresAt}`).digest("base64url").slice(0, 22);
}

export function signRideLinkToken(userId: string, nowMs: number, secret?: string) {
  const expiresAt = nowMs + RIDE_LINK_TTL_MS;
  return `${userId}.${expiresAt}.${sign(userId, expiresAt, secretOrThrow(secret))}`;
}

export function verifyRideLinkToken(token: string, nowMs: number, secret?: string): RideLinkResult {
  if (typeof token !== "string" || token.length > 120) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed" };
  const [userId, expText, sig] = parts;
  if (!USER_ID.test(userId) || !/^\d{1,15}$/.test(expText) || !SIG.test(sig)) return { ok: false, reason: "malformed" };
  const expiresAt = Number(expText);
  const expected = Buffer.from(sign(userId, expiresAt, secretOrThrow(secret)));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "forged" };
  // A validly signed expiry further out than one TTL was never issued by us
  if (expiresAt > nowMs + RIDE_LINK_TTL_MS) return { ok: false, reason: "forged" };
  if (expiresAt < nowMs) return { ok: false, reason: "expired" };
  return { ok: true, userId, expiresAt };
}
