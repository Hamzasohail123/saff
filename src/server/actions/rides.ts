"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { featureOff, getFeatures, ridesOn } from "@/lib/features";
import { verifyRideLinkToken } from "@/lib/ride-link-token";
import { linkPair, OPEN_STATUSES, transition, type RideAction } from "@/lib/rides";
import { connectedToSquad, findLink, isTrusted, stamp } from "@/lib/rides-data";
import { slotClosesAt } from "@/lib/schedule";

type Result = { ok: true; message: string } | { ok: false; error: string };

const id = z.string().min(1).max(40);

async function requireParent() {
  const user = await requireUser("PARENT");
  return user;
}

/** A parent asks for a ride for their own child to one of the squad's coming prayers. */
export async function requestRide(childId: string, slotId: string): Promise<Result> {
  if (!ridesOn(getFeatures())) return featureOff();
  const user = await requireParent();
  if (!id.safeParse(childId).success || !id.safeParse(slotId).success) return { ok: false, error: "Pick a child and a prayer" };
  const child = await db.user.findFirst({ where: { id: childId, guardianId: user.id }, select: { id: true, name: true } });
  if (!child) return { ok: false, error: "You can only ask for your own child" };
  const slot = await db.prayerSlot.findUnique({ where: { id: slotId } });
  if (!slot) return { ok: false, error: "That prayer isn't on the schedule" };
  const member = await db.squadMember.findUnique({ where: { squadId_userId: { squadId: slot.squadId, userId: child.id } } });
  if (!member) return { ok: false, error: `${child.name.split(" ")[0]} isn't in that squad` };
  if (slotClosesAt(slot) < new Date()) return { ok: false, error: "That prayer's already over" };
  const open = await db.ride.findFirst({ where: { childId: child.id, slotId, status: { in: OPEN_STATUSES } } });
  if (open) return { ok: false, error: `${child.name.split(" ")[0]} already has a ride for that one` };
  await db.ride.create({
    data: { squadId: slot.squadId, slotId, childId: child.id, requesterId: user.id, status: "REQUESTED", timeline: stamp({}, "REQUESTED") },
  });
  refresh();
  return { ok: true, message: "Asked. Parents you've met in person can offer now" };
}

const MESSAGES: Record<RideAction, string> = {
  offer: "Offered. The parent approves before anything's set",
  approve: "Approved. Sort the pick-up spot in person",
  decline: "Declined. You can ask again any time",
  cancel: "Ride cancelled",
  pickUp: "Picked up. Drive safe 🚗",
  arrive: "At the masjid",
  dropHome: "Dropped home. JazakAllah khair",
};

/** Offer, approve, decline, cancel, picked up, dropped home. The state machine decides who may. */
export async function rideAction(rideId: string, action: RideAction): Promise<Result> {
  if (!ridesOn(getFeatures())) return featureOff();
  const user = await requireParent();
  if (!id.safeParse(rideId).success || !(action in MESSAGES) || action === "arrive") return { ok: false, error: "Not found" };
  const ride = await db.ride.findUnique({ where: { id: rideId } });
  if (!ride) return { ok: false, error: "Not found" };

  let trusted = false;
  if (action === "offer") {
    trusted = (await isTrusted(user.id, ride.requesterId)) && (await connectedToSquad(user.id, ride.squadId));
  }
  // Nobody outside the ride (or a trusted offerer) learns it exists
  if (action !== "offer" && user.id !== ride.requesterId && user.id !== ride.driverId) return { ok: false, error: "Not found" };
  // A block after approval stops the driver going further
  if (user.id === ride.driverId && !(await isTrusted(user.id, ride.requesterId)) && action !== "cancel") return { ok: false, error: "This ride isn't available any more" };

  const t = transition(ride, action, { id: user.id, trusted });
  if (!t.ok) return { ok: false, error: t.error };
  await db.ride.update({
    where: { id: ride.id },
    data: {
      status: t.status,
      driverId: t.driverId,
      approvedAt: t.status === "APPROVED" ? new Date() : ride.approvedAt,
      timeline: stamp(ride.timeline, t.status),
    },
  });
  refresh();
  return { ok: true, message: MESSAGES[action] };
}

/** Record one side of an in-person scan. Both sides scanned → the link is verified. */
async function recordScan(scannerId: string, scannedId: string) {
  await db.parentScan.create({ data: { scannerId, scannedId } });
  const reverse = await db.parentScan.findFirst({ where: { scannerId: scannedId, scannedId: scannerId } });
  const pair = linkPair(scannerId, scannedId);
  const existing = await findLink(scannerId, scannedId);
  if (!existing) await db.parentLink.create({ data: { ...pair, verifiedAt: reverse ? new Date() : null } });
  else if (reverse && !existing.verifiedAt) await db.parentLink.update({ where: { id: existing.id }, data: { verifiedAt: new Date() } });
  return !!reverse;
}

export type ScanResult = { ok: true; verified: boolean; name: string } | { ok: false; error: string };

/** Scanning another parent's code (from /rides/connect/scan, run by a client effect, never on GET). */
export async function scanParent(token: string): Promise<ScanResult> {
  if (!ridesOn(getFeatures())) return featureOff();
  const user = await requireParent();
  const v = verifyRideLinkToken(String(token ?? ""), Date.now());
  if (!v.ok) return { ok: false, error: v.reason === "expired" ? "That code expired. Ask them to open a fresh one" : "That code isn't a Saath Chalo code" };
  if (v.userId === user.id) return { ok: false, error: "That's your own code. Scan the other parent's" };
  const other = await db.user.findUnique({ where: { id: v.userId }, select: { name: true, roles: true } });
  if (!other?.roles.includes("PARENT")) return { ok: false, error: "That code isn't a Saath Chalo code" };
  const verified = await recordScan(user.id, v.userId);
  refresh();
  return { ok: true, verified, name: other.name };
}

/** Demo only: both demo parents "scan" each other, standing in for meeting at the masjid. */
export async function demoSimulateScan(otherId: string): Promise<Result> {
  if (!ridesOn(getFeatures())) return featureOff();
  const user = await requireParent();
  if (!user.isDemo) return { ok: false, error: "Only in the demo" };
  if (!id.safeParse(otherId).success || otherId === user.id) return { ok: false, error: "Pick a parent" };
  const other = await db.user.findUnique({ where: { id: otherId }, select: { name: true, isDemo: true, roles: true } });
  if (!other?.isDemo || !other.roles.includes("PARENT")) return { ok: false, error: "Only in the demo" };
  await recordScan(otherId, user.id);
  await recordScan(user.id, otherId);
  refresh();
  return { ok: true, message: `Connected with ${other.name.split(" ")[0]} ✓` };
}

/** Block or unblock a connected parent. A block hides rides both ways; only the blocker can lift it. */
export async function setBlocked(otherId: string, blocked: boolean): Promise<Result> {
  if (!ridesOn(getFeatures())) return featureOff();
  const user = await requireParent();
  if (!id.safeParse(otherId).success) return { ok: false, error: "Not found" };
  const link = await findLink(user.id, otherId);
  if (!link) return { ok: false, error: "Not found" };
  if (blocked) {
    if (link.blockedById) return { ok: false, error: "Already blocked" };
    await db.parentLink.update({ where: { id: link.id }, data: { blockedById: user.id } });
    // Rides still waiting between the two are called off
    await db.ride.updateMany({
      where: {
        status: { in: ["REQUESTED", "OFFERED", "APPROVED"] },
        OR: [
          { requesterId: user.id, driverId: otherId },
          { requesterId: otherId, driverId: user.id },
        ],
      },
      data: { status: "CANCELLED" },
    });
  } else {
    if (link.blockedById !== user.id) return { ok: false, error: "Only the parent who blocked can unblock" };
    await db.parentLink.update({ where: { id: link.id }, data: { blockedById: null } });
  }
  refresh();
  return { ok: true, message: blocked ? "Blocked. You won't see each other's rides" : "Unblocked" };
}
