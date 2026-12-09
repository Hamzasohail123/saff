import type { Prayer } from "@prisma/client";
import { slotClosesAt } from "@/lib/schedule";

export interface WindowSlot {
  prayer: Prayer;
  adhanAt: Date;
  iqamahAt: Date;
  demoOpenUntil: Date | null;
}

/**
 * Check-in window (plan.md D10): adhan ≤ now ≤ iqamah + 20 min (taraweeh: +90),
 * or now ≤ demoOpenUntil on demo squads only.
 */
export function isWindowOpen(slot: WindowSlot, squad: { isDemo: boolean }, now: Date): boolean {
  if (squad.isDemo && slot.demoOpenUntil && now <= slot.demoOpenUntil) return true;
  return slot.adhanAt <= now && now <= slotClosesAt(slot);
}

/** The demo override is on right now (demo squads only). */
export function isDemoOpen(slot: Pick<WindowSlot, "demoOpenUntil">, squad: { isDemo: boolean }, now: Date): boolean {
  return squad.isDemo && !!slot.demoOpenUntil && now <= slot.demoOpenUntil;
}
