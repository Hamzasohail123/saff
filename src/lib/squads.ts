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

/** A squad the user leads, or null. Used by every leader-only page and action. */
export async function getLedSquad(userId: string, squadId?: string) {
  return db.squad.findFirst({
    where: { leaderId: userId, ...(squadId ? { id: squadId } : {}) },
    orderBy: { createdAt: "desc" },
    include: { challenges: true, _count: { select: { members: true } } },
  });
}
