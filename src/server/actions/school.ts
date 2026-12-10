"use server";

import { Prisma } from "@prisma/client";
import { refresh } from "next/cache";
import { z } from "zod";
import { getPrayerDay } from "@/lib/aladhan";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { featureOff, getFeatures } from "@/lib/features";
import { checkInPoints } from "@/lib/points";
import { buildSlots, dateKeyIn, PRAYER_LABELS, readOffsets } from "@/lib/schedule";
import { getMySquad } from "@/lib/squads";

type Result = { ok: true; message: string } | { ok: false; error: string };

const prayerInput = z.enum(["DHUHR", "ASR"]);

/** Member: "I prayed Dhuhr/Asr in jama'ah at school or uni today". An MSA lead confirms it. */
export async function requestSchoolCheckIn(prayer: "DHUHR" | "ASR"): Promise<Result> {
  if (!getFeatures().schoolCheckin) return featureOff();
  const user = await requireUser("MEMBER");
  const parsed = prayerInput.safeParse(prayer);
  if (!parsed.success) return { ok: false, error: "School check-in is for Dhuhr or Asr" };
  const squad = await getMySquad({ id: user.id, activeRole: "MEMBER" });
  if (!squad || squad.membership.isLeader) return { ok: false, error: "Join a squad first" };

  const today = dateKeyIn(squad.timezone);
  const label = PRAYER_LABELS[parsed.data];
  const [open, done] = await Promise.all([
    db.schoolCheckInRequest.findFirst({ where: { squadId: squad.id, userId: user.id, date: today, prayer: parsed.data, status: { not: "REJECTED" } } }),
    db.checkIn.findFirst({ where: { userId: user.id, removedAt: null, slot: { squadId: squad.id, date: today, prayer: parsed.data } } }),
  ]);
  if (done) return { ok: false, error: `You're already checked in for ${label} today` };
  if (open) return { ok: false, error: `Your ${label} request is already with your MSA lead` };

  await db.schoolCheckInRequest.create({ data: { squadId: squad.id, userId: user.id, date: today, prayer: parsed.data } });
  refresh();
  return { ok: true, message: `Sent. Your MSA lead confirms ${label} today` };
}

/** The slot a school check-in hangs off. Created from the day's prayer times if the squad doesn't count it. */
async function schoolSlot(squadId: string, date: string, prayer: "DHUHR" | "ASR") {
  const existing = await db.prayerSlot.findUnique({ where: { squadId_date_prayer: { squadId, date, prayer } } });
  if (existing) return existing;
  const squad = await db.squad.findUniqueOrThrow({ where: { id: squadId } });
  const day = await getPrayerDay(squad, date);
  if (!day) return null;
  const [times] = buildSlots(day.timings, readOffsets(squad.iqamahOffsets), [prayer], squad.timezone, date);
  return db.prayerSlot.upsert({
    where: { squadId_date_prayer: { squadId, date, prayer } },
    create: { squadId, date, prayer, adhanAt: times.adhanAt, iqamahAt: times.iqamahAt },
    update: {},
  });
}

const decideInput = z.object({ requestId: z.string().min(1).max(40), approve: z.boolean() });

/** MSA lead (or the squad leader) confirms a same-day school request → 5 points. */
export async function decideSchoolCheckIn(requestId: string, approve: boolean): Promise<Result> {
  if (!getFeatures().schoolCheckin) return featureOff();
  const user = await requireUser();
  const parsed = decideInput.safeParse({ requestId, approve });
  if (!parsed.success) return { ok: false, error: "Not found" };
  const req = await db.schoolCheckInRequest.findUnique({
    where: { id: parsed.data.requestId },
    include: { squad: { select: { id: true, leaderId: true, timezone: true } }, user: { select: { name: true } } },
  });
  if (!req || req.status !== "PENDING") return { ok: false, error: "That request has already been sorted" };
  if (req.userId === user.id) return { ok: false, error: "Someone else has to confirm your own request" };
  const isLeader = req.squad.leaderId === user.id;
  const msa = await db.squadMember.findUnique({ where: { squadId_userId: { squadId: req.squadId, userId: user.id } }, select: { isMsaLead: true } });
  if (!isLeader && !msa?.isMsaLead) return { ok: false, error: "Only your MSA lead or squad leader can confirm" };
  if (req.date !== dateKeyIn(req.squad.timezone)) return { ok: false, error: "School check-ins are confirmed the same day" };

  const first = req.user.name.split(" ")[0];
  if (!parsed.data.approve) {
    await db.schoolCheckInRequest.update({ where: { id: req.id }, data: { status: "REJECTED", confirmedById: user.id } });
    refresh();
    return { ok: true, message: `Not this time for ${first}` };
  }

  const prayer = req.prayer === "ASR" ? "ASR" : "DHUHR";
  const slot = await schoolSlot(req.squadId, req.date, prayer);
  if (!slot) return { ok: false, error: "Couldn't load today's prayer times. Try again in a minute" };
  try {
    await db.$transaction([
      db.checkIn.create({ data: { slotId: slot.id, userId: req.userId, method: "SCHOOL", points: checkInPoints(prayer, "SCHOOL") } }),
      db.schoolCheckInRequest.update({ where: { id: req.id }, data: { status: "CONFIRMED", confirmedById: user.id } }),
    ]);
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    // Already checked in for that prayer (e.g. at the masjid): close the request, no double points
    await db.schoolCheckInRequest.update({ where: { id: req.id }, data: { status: "CONFIRMED", confirmedById: user.id } });
    refresh();
    return { ok: true, message: `${first} was already checked in for ${PRAYER_LABELS[prayer]}` };
  }
  refresh();
  return { ok: true, message: `Confirmed: +${checkInPoints(prayer, "SCHOOL")} to ${first} for ${PRAYER_LABELS[prayer]} at school` };
}
