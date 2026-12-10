"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { featureOff, getFeatures } from "@/lib/features";
import { forfeitById } from "@/lib/forfeits";
import { memberMisses } from "@/lib/squad-stats";

type Result = { ok: true; message: string } | { ok: false; error: string };

const id = z.string().min(1).max(40);

/** Member privately picks a khidmah task for a prayer they missed. */
export async function pickForfeit(slotId: string, taskId: string): Promise<Result> {
  if (!getFeatures().forfeits) return featureOff();
  const user = await requireUser();
  const task = forfeitById(String(taskId));
  if (!id.safeParse(slotId).success || !task) return { ok: false, error: "Pick one of the tasks" };
  const slot = await db.prayerSlot.findUnique({ where: { id: slotId }, include: { squad: { include: { challenges: true } } } });
  if (!slot) return { ok: false, error: "That prayer isn't on the schedule" };
  const misses = await memberMisses(slot.squad, user.id, new Date());
  const miss = misses.find((m) => m.slot.id === slotId);
  if (!miss?.missed) return { ok: false, error: "Nothing to make up for that one" };
  if (miss.forfeit) return { ok: false, error: "You've already picked a task for that one" };
  await db.forfeit.create({ data: { squadId: slot.squadId, userId: user.id, slotId, task: task.title, status: "PICKED" } });
  refresh();
  return { ok: true, message: `${task.emoji} ${task.title}. Do it at the masjid, then tap Done` };
}

/** Member says the task is done; the leader still has to confirm. */
export async function markForfeitDone(forfeitId: string): Promise<Result> {
  if (!getFeatures().forfeits) return featureOff();
  const user = await requireUser();
  if (!id.safeParse(forfeitId).success) return { ok: false, error: "Not found" };
  const forfeit = await db.forfeit.findUnique({ where: { id: forfeitId } });
  if (!forfeit || forfeit.userId !== user.id) return { ok: false, error: "Not found" };
  if (forfeit.status !== "PICKED") return { ok: false, error: "Already sent to your leader" };
  await db.forfeit.update({ where: { id: forfeit.id }, data: { status: "DONE_BY_MEMBER" } });
  refresh();
  return { ok: true, message: "Nice one. Your leader will confirm it" };
}

/** Leader confirms the khidmah happened. */
export async function confirmForfeit(forfeitId: string): Promise<Result> {
  if (!getFeatures().forfeits) return featureOff();
  const user = await requireUser("LEADER");
  if (!id.safeParse(forfeitId).success) return { ok: false, error: "Not found" };
  const forfeit = await db.forfeit.findUnique({ where: { id: forfeitId }, include: { squad: { select: { leaderId: true } }, user: { select: { name: true } } } });
  if (!forfeit || forfeit.squad.leaderId !== user.id) return { ok: false, error: "Not found" };
  if (forfeit.status === "CONFIRMED") return { ok: false, error: "Already confirmed" };
  await db.forfeit.update({ where: { id: forfeit.id }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
  refresh();
  return { ok: true, message: `${forfeit.user.name.split(" ")[0]}'s ${forfeit.task} is confirmed. Back in the row 💪` };
}
