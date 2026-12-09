/**
 * Saath Chalo ride state machine (plan.md checkpoint 16). Pure.
 *
 * REQUESTED → OFFERED → APPROVED → PICKED_UP → AT_MASJID → DROPPED_HOME
 * The child's parent can decline an offer (DECLINED) or cancel before pick-up (CANCELLED).
 * Only a parent with a verified, unblocked in-person link to the child's parent can offer.
 * AT_MASJID is set by the system when the child checks in; nobody taps it.
 */
import type { RideStatus } from "@prisma/client";

export type RideAction = "offer" | "approve" | "decline" | "cancel" | "pickUp" | "arrive" | "dropHome";

export interface RideState {
  status: RideStatus;
  requesterId: string;
  driverId: string | null;
}

export interface RideActor {
  /** null for the system (check-in hook) */
  id: string | null;
  /** Verified in person with the child's parent, and neither has blocked the other */
  trusted: boolean;
}

export type Transition = { ok: true; status: RideStatus; driverId: string | null } | { ok: false; error: string };

export const TIMELINE: { status: RideStatus; label: string }[] = [
  { status: "REQUESTED", label: "Requested" },
  { status: "OFFERED", label: "Offered" },
  { status: "APPROVED", label: "Approved" },
  { status: "PICKED_UP", label: "Picked up" },
  { status: "AT_MASJID", label: "At masjid" },
  { status: "DROPPED_HOME", label: "Dropped home" },
];

export const OPEN_STATUSES: RideStatus[] = ["REQUESTED", "OFFERED", "APPROVED", "PICKED_UP", "AT_MASJID"];
export const DONE_STATUSES: RideStatus[] = ["DROPPED_HOME", "DECLINED", "CANCELLED"];

const fail = (error: string): Transition => ({ ok: false, error });

export function transition(ride: RideState, action: RideAction, actor: RideActor): Transition {
  const isRequester = actor.id !== null && actor.id === ride.requesterId;
  const isDriver = actor.id !== null && actor.id === ride.driverId;
  const { status } = ride;

  switch (action) {
    case "offer":
      if (status !== "REQUESTED") return fail("Someone's already offered");
      if (actor.id === null || isRequester) return fail("You can't offer your own child a ride");
      if (!actor.trusted) return fail("Only parents you've met and scanned in person can give rides");
      return { ok: true, status: "OFFERED", driverId: actor.id };
    case "approve":
      if (!isRequester) return fail("Only the child's parent can approve this ride");
      if (status !== "OFFERED") return fail("There's no offer to approve");
      return { ok: true, status: "APPROVED", driverId: ride.driverId };
    case "decline":
      if (!isRequester) return fail("Only the child's parent can decline");
      if (status !== "OFFERED") return fail("There's no offer to decline");
      return { ok: true, status: "DECLINED", driverId: ride.driverId };
    case "cancel":
      if (!isRequester && !isDriver) return fail("Not your ride");
      if (!["REQUESTED", "OFFERED", "APPROVED"].includes(status)) return fail("Too late to cancel, the ride's under way");
      return { ok: true, status: "CANCELLED", driverId: ride.driverId };
    case "pickUp":
      if (!isDriver) return fail("Only the driver can mark the pick-up");
      if (status !== "APPROVED") return fail(status === "OFFERED" ? "Wait for the parent to approve" : "Not ready for pick-up");
      return { ok: true, status: "PICKED_UP", driverId: ride.driverId };
    case "arrive":
      if (actor.id !== null) return fail("At masjid is set when the child checks in");
      if (status !== "PICKED_UP") return fail("Not on the way");
      return { ok: true, status: "AT_MASJID", driverId: ride.driverId };
    case "dropHome":
      if (!isDriver) return fail("Only the driver can mark the drop-off");
      if (status !== "AT_MASJID" && status !== "PICKED_UP") return fail("Pick him up first");
      return { ok: true, status: "DROPPED_HOME", driverId: ride.driverId };
  }
}

/** Parent links are stored once per pair with the smaller id first. */
export function linkPair(a: string, b: string): { parentAId: string; parentBId: string } {
  return a < b ? { parentAId: a, parentBId: b } : { parentAId: b, parentBId: a };
}

/** A link can carry rides only when verified in person and not blocked by either parent. */
export function isTrustedLink(link: { verifiedAt: Date | null; blockedById: string | null } | null | undefined) {
  return !!link?.verifiedAt && !link.blockedById;
}
