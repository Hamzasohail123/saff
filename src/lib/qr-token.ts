/**
 * Rotating check-in token (plan.md D8): `${slotId}.${step}.${sig}`.
 * step = floor(nowMs / 30 s); sig = base64url(HMAC-SHA256(QR_SECRET, `${slotId}:${step}`)).slice(0, 22).
 * A token is accepted for its own step and the one after (≤ 60 s of life).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const QR_STEP_MS = 30_000;
const SIG_LENGTH = 22;
const SLOT_ID = /^[a-z0-9]{8,40}$/i;
const SIG = /^[A-Za-z0-9_-]{22}$/;

export type VerifyResult = { ok: true; slotId: string; step: number } | { ok: false; reason: "forged" | "expired" | "malformed" };

function secretOrThrow(secret?: string) {
  const s = secret ?? process.env.QR_SECRET;
  if (!s) throw new Error("QR_SECRET is not set");
  return s;
}

export function stepAt(nowMs: number) {
  return Math.floor(nowMs / QR_STEP_MS);
}

function sign(slotId: string, step: number, secret: string) {
  return createHmac("sha256", secret).update(`${slotId}:${step}`).digest("base64url").slice(0, SIG_LENGTH);
}

export function signToken(slotId: string, nowMs: number, secret?: string): string {
  const step = stepAt(nowMs);
  return `${slotId}.${step}.${sign(slotId, step, secretOrThrow(secret))}`;
}

/** Milliseconds until the code on screen should rotate. */
export function msUntilNextStep(nowMs: number) {
  return QR_STEP_MS - (nowMs % QR_STEP_MS);
}

export function verifyToken(token: string, nowMs: number, secret?: string): VerifyResult {
  if (typeof token !== "string" || token.length > 120) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed" };
  const [slotId, stepText, sig] = parts;
  if (!SLOT_ID.test(slotId) || !/^\d{1,15}$/.test(stepText) || !SIG.test(sig)) return { ok: false, reason: "malformed" };

  const step = Number(stepText);
  const expected = Buffer.from(sign(slotId, step, secretOrThrow(secret)));
  const given = Buffer.from(sig);
  // Signature first: a forged token is "forged" whatever its age
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "forged" };

  const current = stepAt(nowMs);
  if (step !== current && step !== current - 1) return { ok: false, reason: step > current ? "forged" : "expired" };
  return { ok: true, slotId, step };
}
