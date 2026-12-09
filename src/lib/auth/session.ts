import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, signSessionToken, verifySessionToken, type SessionRole } from "./token";

export type { SessionPayload, SessionRole } from "./token";

export async function createSession(userId: string, role: SessionRole) {
  const token = await signSessionToken({ sub: userId, role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function getSession() {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}
