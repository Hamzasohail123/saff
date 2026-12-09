"use server";

import { Prisma } from "@prisma/client";
import { refresh } from "next/cache";
import { z } from "zod";
import type { SaffMember } from "@/components/saff/saff-row";
import { requireUser } from "@/lib/auth/current-user";
import { currentSlot, rowMembers, slotRow } from "@/lib/checkin";
import { isWindowOpen } from "@/lib/checkin-window";
import { db } from "@/lib/db";
import { arriveRides } from "@/lib/rides-data";
import { niyyahFor, type Niyyah } from "@/lib/niyyah";
import { checkInPoints } from "@/lib/points";
import { signToken, verifyToken } from "@/lib/qr-token";
import { CHECKIN_GRACE_MIN, PRAYER_LABELS, dateKeyIn } from "@/lib/schedule";
import { formatTime } from "@/lib/format";
import { getLedSquad } from "@/lib/squads";

export type CheckInFailure = "forged" | "expired" | "malformed" | "not-open" | "closed" | "not-member" | "removed" | "leader";

export type CheckInResult =
  | {
      ok: true;
      already: boolean;
      points: number;
      prayer: string;
      squadName: string;
      row: SaffMember[];
      capacity: number;
      niyyah: Niyyah;
    }
  | { ok: false; reason: CheckInFailure; title: string; body: string };

const fail = (reason: CheckInFailure, title: string, body: string): CheckInResult => ({ ok: false, reason, title, body });

/**
 * Scan → check-in (plan.md D8-D10). Called from /c by a client effect, never on GET.
 * Order: signature and age, slot, membership, window, then one row per member per slot.
 */
export async function checkIn(token: string): Promise<CheckInResult> {
  const user = await requireUser();
  const now = new Date();
  const verified = verifyToken(String(token ?? ""), now.getTime());
  if (!verified.ok) {
    if (verified.reason === "expired") return fail("expired", "Code expired. Ask for a fresh one", "Codes change every 30 seconds. Scan the one on your leader's screen now.");
    return fail(verified.reason, "That code isn't from your leader", "Scan the live code on your squad leader's phone.");
  }

  const slot = await db.prayerSlot.findUnique({
    where: { id: verified.slotId },
    include: { squad: { select: { id: true, name: true, isDemo: true, timezone: true, country: true } } },
  });
  if (!slot) return fail("forged", "That code isn't from your leader", "Scan the live code on your squad leader's phone.");
  const label = PRAYER_LABELS[slot.prayer];

  const member = await db.squadMember.findUnique({
    where: { squadId_userId: { squadId: slot.squadId, userId: user.id } },
    select: { isLeader: true },
  });
  if (!member) return fail("not-member", `You're not in ${slot.squad.name}`, "Ask the leader for the invite code, then scan again.");
  if (member.isLeader) return fail("leader", "You're running this one", "Leaders show the code. Your squad scans it.");

  const existing = await db.checkIn.findUnique({ where: { slotId_userId: { slotId: slot.id, userId: user.id } } });
  if (existing?.removedAt) return fail("removed", "Your leader took this one off", "If that's a mistake, have a word with him after the prayer.");

  if (!existing) {
    if (!isWindowOpen(slot, slot.squad, now)) {
      const tz = slot.squad.timezone;
      return now < slot.adhanAt
        ? fail("not-open", `Check-in for ${label} opens at adhan`, `See you at ${formatTime(slot.adhanAt, tz, slot.squad.country)}.`)
        : fail("closed", `Check-in for ${label} has closed`, `It stays open until ${CHECKIN_GRACE_MIN} minutes after iqamah. Catch the next one 💪`);
    }
    try {
      await db.checkIn.create({
        data: { slotId: slot.id, userId: user.id, method: "QR", points: checkInPoints(slot.prayer, "QR") },
      });
    } catch (e) {
      // A double scan racing the first one: the unique (slot, user) row already exists
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
    // Saath Chalo: a ride that picked him up for this prayer is now at the masjid
    await arriveRides(slot.id, [user.id]);
  }

  const [row, members] = await Promise.all([slotRow(slot.id), rowMembers(slot.squadId)]);
  const mine = row.find((r) => r.user.id === user.id);
  return {
    ok: true,
    already: !!existing,
    points: mine?.points ?? checkInPoints(slot.prayer, "QR"),
    prayer: label,
    squadName: slot.squad.name,
    row: row.map((r) => ({ id: r.user.id, name: r.user.name, avatarSeed: r.user.avatarSeed, isYou: r.user.id === user.id })),
    capacity: members.length,
    niyyah: niyyahFor(slot.id),
  };
}

/** Member's demo squad (demo squads only), or null. */
async function myDemoSquad(userId: string) {
  const m = await db.squadMember.findFirst({
    where: { userId, isLeader: false, squad: { isDemo: true } },
    orderBy: { joinedAt: "desc" },
    select: { squad: { select: { id: true, timezone: true, isDemo: true } } },
  });
  return m?.squad ?? null;
}

/**
 * Demo only: sign a fresh token for the squad's open slot, as if the member had
 * scanned the leader's phone. The client then opens /c?t=…, which runs checkIn.
 */
export async function demoScanToken(): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const squad = await myDemoSquad(user.id);
  if (!squad?.isDemo) return { ok: false, error: "Demo scan only works in demo squads" };
  const now = new Date();
  const current = await currentSlot(squad, now);
  if (!current?.open) return { ok: false, error: "The window's closed. Ask the leader to tap “Demo: open window now”." };
  return { ok: true, token: signToken(current.slot.id, now.getTime()) };
}

/** Demo only: force the current/next slot open for 20 minutes, or close it again. */
export async function setDemoWindow(open: boolean): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser("LEADER");
  const squad = await getLedSquad(user.id);
  if (!squad) return { ok: false, error: "Start a squad first" };
  if (!squad.isDemo) return { ok: false, error: "The demo switch only exists on demo squads" };
  const now = new Date();
  if (open) {
    const current = await currentSlot(squad, now);
    if (!current) return { ok: false, error: "No prayer on the schedule to open" };
    await db.prayerSlot.update({ where: { id: current.slot.id }, data: { demoOpenUntil: new Date(now.getTime() + 20 * 60_000) } });
  } else {
    await db.prayerSlot.updateMany({ where: { squadId: squad.id, demoOpenUntil: { not: null } }, data: { demoOpenUntil: null } });
  }
  refresh();
  return { ok: true };
}

const idList = z.array(z.string().min(1).max(40)).max(200);

/** Leader-only: the slot must belong to a squad the leader runs and be open or already started today. */
async function leaderSlot(slotId: string) {
  const user = await requireUser("LEADER");
  const slot = await db.prayerSlot.findUnique({ where: { id: slotId }, include: { squad: true } });
  if (!slot || slot.squad.leaderId !== user.id) return null;
  return slot;
}

/** Roll call: tick who's present. Adds ROLLCALL check-ins and restores removed ones. */
export async function rollCall(slotId: string, userIds: string[]): Promise<{ ok: boolean; added?: number; error?: string }> {
  const parsed = idList.safeParse(userIds);
  if (!parsed.success || typeof slotId !== "string") return { ok: false, error: "Something's off with that list" };
  const slot = await leaderSlot(slotId);
  if (!slot) return { ok: false, error: "That prayer isn't in your squad" };
  const now = new Date();
  const startedToday = slot.adhanAt <= now && slot.date === dateKeyIn(slot.squad.timezone, now);
  if (!isWindowOpen(slot, slot.squad, now) && !startedToday) return { ok: false, error: `Roll call opens at ${PRAYER_LABELS[slot.prayer]} adhan` };

  const members = await db.squadMember.findMany({
    where: { squadId: slot.squadId, isLeader: false, userId: { in: parsed.data } },
    select: { userId: true },
  });
  const ids = members.map((m) => m.userId);
  const existing = await db.checkIn.findMany({ where: { slotId, userId: { in: ids } }, select: { userId: true, removedAt: true } });
  const have = new Set(existing.map((c) => c.userId));
  const points = checkInPoints(slot.prayer, "ROLLCALL");
  const created = await db.checkIn.createMany({
    data: ids.filter((id) => !have.has(id)).map((userId) => ({ slotId, userId, method: "ROLLCALL" as const, points })),
    skipDuplicates: true,
  });
  const restored = await db.checkIn.updateMany({
    where: { slotId, userId: { in: existing.filter((c) => c.removedAt).map((c) => c.userId) } },
    data: { removedAt: null },
  });
  await arriveRides(slotId, ids);
  refresh();
  return { ok: true, added: created.count + restored.count };
}

/** Leader takes a name off the live list (soft delete, so the record stays honest). */
export async function removeCheckIn(checkInId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser("LEADER");
  if (typeof checkInId !== "string" || checkInId.length > 40) return { ok: false, error: "Not found" };
  const row = await db.checkIn.findUnique({ where: { id: checkInId }, select: { slot: { select: { squad: { select: { leaderId: true } } } } } });
  if (!row || row.slot.squad.leaderId !== user.id) return { ok: false, error: "Not found" };
  await db.checkIn.update({ where: { id: checkInId }, data: { removedAt: new Date() } });
  refresh();
  return { ok: true };
}
