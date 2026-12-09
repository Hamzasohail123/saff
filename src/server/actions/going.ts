"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { slotClosesAt } from "@/lib/schedule";

const input = z.object({ slotId: z.string().min(1).max(40), mode: z.enum(["WALK", "DRIVE"]).nullable() });

/** "I'm going" (walk or drive) for a prayer, or null to take it back. Members of the slot's squad only. */
export async function setGoing(slotId: string, mode: "WALK" | "DRIVE" | null): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = input.safeParse({ slotId, mode });
  if (!parsed.success) return { ok: false, error: "Something's off with that prayer" };

  const slot = await db.prayerSlot.findUnique({ where: { id: parsed.data.slotId }, select: { id: true, squadId: true, prayer: true, iqamahAt: true } });
  if (!slot) return { ok: false, error: "That prayer isn't on the schedule" };
  const member = await db.squadMember.findUnique({ where: { squadId_userId: { squadId: slot.squadId, userId: user.id } }, select: { id: true } });
  if (!member) return { ok: false, error: "You're not in this squad" };

  if (Date.now() > slotClosesAt(slot).getTime()) return { ok: false, error: "That jama'ah has finished" };

  if (parsed.data.mode) {
    await db.goingPing.upsert({
      where: { slotId_userId: { slotId: slot.id, userId: user.id } },
      create: { slotId: slot.id, userId: user.id, mode: parsed.data.mode },
      update: { mode: parsed.data.mode },
    });
  } else {
    await db.goingPing.deleteMany({ where: { slotId: slot.id, userId: user.id } });
  }
  refresh();
  return { ok: true };
}
