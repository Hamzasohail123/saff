/** Server helpers for Saath Chalo rides and parent links. */
import type { Prisma, RideStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { isTrustedLink, linkPair, transition } from "@/lib/rides";

export async function findLink(a: string, b: string) {
  return db.parentLink.findUnique({ where: { parentAId_parentBId: linkPair(a, b) } });
}

export async function isTrusted(a: string, b: string) {
  return isTrustedLink(await findLink(a, b));
}

/** A parent is "in" a squad when they or one of their children are members. */
export async function connectedToSquad(userId: string, squadId: string) {
  const n = await db.squadMember.count({ where: { squadId, OR: [{ userId }, { user: { guardianId: userId } }] } });
  return n > 0;
}

/** Add a status with its time to the ride's timeline JSON. */
export function stamp(timeline: Prisma.JsonValue, status: RideStatus, at = new Date()): Prisma.InputJsonObject {
  const base = timeline && typeof timeline === "object" && !Array.isArray(timeline) ? (timeline as Record<string, string>) : {};
  return { ...base, [status]: at.toISOString() };
}

/**
 * Check-in hook: a child with a ride that's on its way to this prayer is now at the masjid.
 * Called after QR and roll-call check-ins.
 */
export async function arriveRides(slotId: string, childIds: string[]) {
  if (childIds.length === 0) return 0;
  const rides = await db.ride.findMany({ where: { slotId, childId: { in: childIds }, status: "PICKED_UP" } });
  const now = new Date();
  for (const r of rides) {
    const t = transition(r, "arrive", { id: null, trusted: false });
    if (!t.ok) continue;
    await db.ride.update({ where: { id: r.id }, data: { status: t.status, timeline: stamp(r.timeline, t.status, now) } });
  }
  return rides.length;
}
