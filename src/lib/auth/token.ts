import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";

// Pure jose helpers, shared by the server session code and src/proxy.ts.

export const SESSION_COOKIE = "saff_session";
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 30;

export const ROLES = ["LEADER", "MEMBER", "PARENT", "ANSAR", "PARTNER"] as const;
export type SessionRole = (typeof ROLES)[number];

export interface SessionPayload {
  sub: string;
  role: SessionRole;
}

const payloadSchema = z.object({ sub: z.string().min(1), role: z.enum(ROLES) });

function key(secret = process.env.SESSION_SECRET) {
  if (!secret || secret.length < 16) throw new Error("SESSION_SECRET is missing or too short");
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload, secret?: string, nowS = Math.floor(Date.now() / 1000)) {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt(nowS)
    .setExpirationTime(nowS + SESSION_MAX_AGE_S)
    .sign(key(secret));
}

/** Returns the payload, or null for a missing, expired, forged or malformed token. */
export async function verifySessionToken(token: string | undefined | null, secret?: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    const parsed = payloadSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
