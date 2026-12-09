import type { Role } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * The squad a user sees on Home. Leaders acting as Leader get the squad they lead
 * (newest first); everyone else gets the squad they joined most recently.
 */
export async function getMySquad(user: { id: string; activeRole: Role }) {
  const leading = user.activeRole === "LEADER";
  const membership = await db.squadMember.findFirst({
    where: { userId: user.id, ...(leading ? { isLeader: true } : {}) },
    orderBy: leading ? { joinedAt: "desc" } : [{ isLeader: "asc" }, { joinedAt: "desc" }],
    include: { squad: { include: { challenges: true, leader: { select: { id: true, name: true, masjidApproved: true } } } } },
  });
  return membership ? { ...membership.squad, membership } : null;
}

export type MySquad = NonNullable<Awaited<ReturnType<typeof getMySquad>>>;

/**
 * Squads a viewer is connected to in their current role: their own squad (member/leader),
 * the squads they pledged to (givers) and their children's squads (parents).
 */
export async function connectedSquadIds(user: { id: string; activeRole: Role }): Promise<string[]> {
  if (user.activeRole === "MEMBER" || user.activeRole === "LEADER") {
    const squad = await getMySquad(user);
    return squad ? [squad.id] : [];
  }
  const [pledged, children] = await Promise.all([
    db.pledge.findMany({ where: { giverId: user.id }, distinct: ["squadId"], select: { squadId: true } }),
    user.activeRole === "PARENT"
      ? db.squadMember.findMany({ where: { user: { guardianId: user.id } }, distinct: ["squadId"], select: { squadId: true } })
      : [],
  ]);
  return [...new Set([...pledged, ...children].map((r) => r.squadId))];
}

/** A squad the user leads, or null. Used by every leader-only page and action. */
export async function getLedSquad(userId: string, squadId?: string) {
  return db.squad.findFirst({
    where: { leaderId: userId, ...(squadId ? { id: squadId } : {}) },
    orderBy: { createdAt: "desc" },
    include: { challenges: true, _count: { select: { members: true } } },
  });
}
