import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { getSession } from "./session";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  username: true,
  roles: true,
  ageBand: true,
  avatarSeed: true,
  isDemo: true,
  masjidApproved: true,
  businessName: true,
} as const;

/** The signed-in user with the role they are acting as, or null. Deduped per request. */
export const getCurrentUser = cache(async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({ where: { id: session.sub }, select: USER_SELECT });
  // The role must still be one the user holds
  if (!user || !user.roles.includes(session.role)) return null;
  return { ...user, activeRole: session.role as Role };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * Server-side guard for pages and actions. No session goes to /login.
 * With `role`, the user must hold it; otherwise they are sent home.
 */
export async function requireUser(role?: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (role && !user.roles.includes(role)) redirect("/home");
  return user;
}
