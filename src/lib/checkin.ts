/** Server helpers shared by the check-in screens, the QR route and the check-in actions. */
import type { PrayerSlot, Squad } from "@prisma/client";
import { isDemoOpen, isWindowOpen } from "@/lib/checkin-window";
import { db } from "@/lib/db";
import { addDays, dateKeyIn, ensureSlots } from "@/lib/schedule";

async function safeEnsure(squadId: string, dateKey: string): Promise<PrayerSlot[]> {
  try {
    return await ensureSlots(squadId, dateKey);
  } catch (e) {
    console.warn("ensureSlots failed:", e);
    return db.prayerSlot.findMany({ where: { squadId, date: dateKey }, orderBy: { adhanAt: "asc" } });
  }
}

export interface CurrentSlot {
  slot: PrayerSlot;
  /** Check-in is allowed right now (real window or demo override) */
  open: boolean;
  /** Open only because of the demo switch */
  demoOpen: boolean;
  /** Adhan has passed today (roll call is allowed) */
  started: boolean;
}

/**
 * The slot check-in is about right now: one whose window is open (including a demo
 * override), else the next one today, else tomorrow's first.
 */
export async function currentSlot(squad: Pick<Squad, "id" | "timezone" | "isDemo">, now: Date): Promise<CurrentSlot | null> {
  const today = dateKeyIn(squad.timezone, now);
  const todays = await safeEnsure(squad.id, today);
  const demo = await db.prayerSlot.findFirst({
    where: { squadId: squad.id, demoOpenUntil: { gte: now } },
    orderBy: { adhanAt: "asc" },
  });
  const open = (demo && isDemoOpen(demo, squad, now) ? demo : null) ?? todays.find((s) => isWindowOpen(s, squad, now));
  let slot = open ?? todays.find((s) => s.adhanAt > now);
  if (!slot) slot = (await safeEnsure(squad.id, addDays(today, 1)))[0];
  if (!slot) return null;
  return {
    slot,
    open: isWindowOpen(slot, squad, now),
    demoOpen: isDemoOpen(slot, squad, now),
    started: slot.adhanAt <= now && slot.date === today,
  };
}

/** Everyone in the row for a slot (active check-ins, in arrival order). */
export async function slotRow(slotId: string) {
  return db.checkIn.findMany({
    where: { slotId, removedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, method: true, points: true, createdAt: true, user: { select: { id: true, name: true, avatarSeed: true } } },
  });
}

/** Squad members who can stand in the row (everyone except the leader). */
export async function rowMembers(squadId: string) {
  return db.squadMember.findMany({
    where: { squadId, isLeader: false },
    orderBy: { joinedAt: "asc" },
    select: { isMsaLead: true, user: { select: { id: true, name: true, avatarSeed: true } } },
  });
}
