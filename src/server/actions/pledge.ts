"use server";

import type { GiverType, Role } from "@prisma/client";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { featureOff, getFeatures } from "@/lib/features";
import { normalizeInviteCode } from "@/lib/invite-code";
import { MILESTONE_OPTIONS } from "@/lib/rewards";
import { dateKeyIn } from "@/lib/schedule";

type Result = { ok: true; message: string } | { ok: false; error: string };

const GIVER_TYPE: Partial<Record<Role, GiverType>> = { ANSAR: "ANSAR", PARTNER: "PARTNER", PARENT: "FAMILY" };

export interface SquadHit {
  id: string;
  name: string;
  masjidName: string;
  city: string;
  members: number;
}

/** Find a squad by its 6-character code or by name. Headcounts only, never names. */
export async function searchSquads(query: string): Promise<SquadHit[]> {
  const user = await requireUser();
  const q = String(query ?? "").trim().slice(0, 60);
  if (q.length < 2) return [];
  const code = normalizeInviteCode(q);
  const squads = await db.squad.findMany({
    where: {
      isDemo: user.isDemo,
      OR: [{ inviteCode: code }, { name: { contains: q, mode: "insensitive" } }, { masjidName: { contains: q, mode: "insensitive" } }],
    },
    take: 5,
    orderBy: { name: "asc" },
    select: { id: true, name: true, masjidName: true, city: true, _count: { select: { members: { where: { isLeader: false } } } } },
  });
  return squads.map((s) => ({ id: s.id, name: s.name, masjidName: s.masjidName, city: s.city, members: s._count.members }));
}

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

const pledgeInput = z
  .object({
    squadId: z.string().min(1).max(40),
    kind: z.enum(["EIDI", "MEAL", "ITEM"]),
    mealType: z.enum(["IFTAR", "AFTER_TARAWEEH", "SUHOOR", "EID_BREAKFAST"]).optional(),
    description: z.string().trim().min(3, "Say what you're giving, e.g. “£10 Eidi”").max(120, "Keep it under 120 characters"),
    trigger: z.enum(["MILESTONE", "SQUAD_NIGHT", "EID"]),
    milestoneDays: z.coerce.number().int().optional(),
    targetDate: dateKey.optional(),
    targetCount: z.coerce.number().int().min(2, "At least 2 in the row").max(100).optional(),
    recipientUserId: z.string().min(1).max(40).optional(),
    anonymous: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "MEAL" && !v.mealType) ctx.addIssue({ code: "custom", message: "Which meal? Iftar, after taraweeh, suhoor or Eid breakfast" });
    if (v.trigger === "MILESTONE" && !(MILESTONE_OPTIONS as readonly number[]).includes(v.milestoneDays ?? 0))
      ctx.addIssue({ code: "custom", message: "Pick 7, 30 or 40 days" });
    if (v.trigger === "SQUAD_NIGHT" && (!v.targetDate || !v.targetCount)) ctx.addIssue({ code: "custom", message: "Pick the night and how many need to show up" });
  });

export type PledgeInput = z.input<typeof pledgeInput>;

/** Ansar, Partner or a parent (family) pledges a reward. The leader approves it before the squad sees it. */
export async function createPledge(input: PledgeInput): Promise<Result> {
  const user = await requireUser();
  const giverType = GIVER_TYPE[user.activeRole];
  if (!giverType) return { ok: false, error: "Switch to Supporter to offer a gift" };
  const parsed = pledgeInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the gift" };
  const v = parsed.data;
  // Gifts set aside for one child belong to the Parent role
  if (v.recipientUserId && !getFeatures().parentRole) return featureOff();

  const squad = await db.squad.findUnique({ where: { id: v.squadId }, select: { id: true, name: true, isDemo: true, timezone: true } });
  if (!squad || squad.isDemo !== user.isDemo) return { ok: false, error: "Pick a squad first" };
  if (v.trigger === "SQUAD_NIGHT" && v.targetDate! < dateKeyIn(squad.timezone)) return { ok: false, error: "Pick tonight or a night still to come" };

  // Family pledges may be set aside for the giver's own child only, and that child must be in the squad
  let recipientUserId: string | null = null;
  if (v.recipientUserId) {
    if (giverType !== "FAMILY") return { ok: false, error: "Only parents can set a pledge aside for one child" };
    const child = await db.user.findFirst({
      where: { id: v.recipientUserId, guardianId: user.id, memberships: { some: { squadId: squad.id } } },
      select: { id: true },
    });
    if (!child) return { ok: false, error: "That child isn't yours or isn't in this squad" };
    recipientUserId = child.id;
  }

  await db.pledge.create({
    data: {
      squadId: squad.id,
      giverId: user.id,
      giverType,
      kind: v.kind,
      mealType: v.kind === "MEAL" ? v.mealType : null,
      description: v.description,
      trigger: v.trigger,
      milestoneDays: v.trigger === "MILESTONE" ? v.milestoneDays : null,
      targetDate: v.trigger === "SQUAD_NIGHT" ? v.targetDate : null,
      targetCount: v.trigger === "SQUAD_NIGHT" ? v.targetCount : null,
      recipientUserId,
      anonymous: v.anonymous,
      status: "PENDING_APPROVAL",
    },
  });
  refresh();
  return { ok: true, message: `JazakAllah khair. ${squad.name}'s leader will approve it` };
}

const id = z.string().min(1).max(40);

/** Leader approves or turns down a pledge for their squad. */
export async function decidePledge(pledgeId: string, approve: boolean): Promise<Result> {
  const user = await requireUser("LEADER");
  if (!id.safeParse(pledgeId).success) return { ok: false, error: "Not found" };
  const pledge = await db.pledge.findUnique({ where: { id: pledgeId }, include: { squad: { select: { leaderId: true } } } });
  if (!pledge || pledge.squad.leaderId !== user.id) return { ok: false, error: "Not found" };
  if (pledge.status !== "PENDING_APPROVAL") return { ok: false, error: "Already decided" };
  await db.pledge.update({
    where: { id: pledge.id },
    data: { status: approve ? "APPROVED" : "REJECTED", approvedById: approve ? user.id : null },
  });
  refresh();
  return { ok: true, message: approve ? `Approved. The squad can see “${pledge.description}” now 🎁` : "Turned down. The giver won't be named anywhere" };
}

/** The giver marks their pledge as handed over to the leader (Eid Day). */
export async function markPledgeGiven(pledgeId: string): Promise<Result> {
  const user = await requireUser();
  if (!id.safeParse(pledgeId).success) return { ok: false, error: "Not found" };
  const pledge = await db.pledge.findUnique({ where: { id: pledgeId } });
  if (!pledge || pledge.giverId !== user.id) return { ok: false, error: "Not found" };
  if (pledge.status === "GIVEN") return { ok: false, error: "Already marked as given" };
  if (pledge.status !== "APPROVED") return { ok: false, error: "The leader hasn't approved this one yet" };
  await db.pledge.update({ where: { id: pledge.id }, data: { status: "GIVEN", givenAt: new Date() } });
  refresh();
  return { ok: true, message: "Marked as given. May Allah reward you 🤲" };
}

/** Leader ticks off a reward handed to a member on Eid. */
export async function markHandedOver(fulfilmentId: string): Promise<Result> {
  const user = await requireUser("LEADER");
  if (!id.safeParse(fulfilmentId).success) return { ok: false, error: "Not found" };
  const f = await db.pledgeFulfilment.findUnique({
    where: { id: fulfilmentId },
    include: { pledge: { select: { description: true, squad: { select: { leaderId: true } } } }, user: { select: { name: true } } },
  });
  if (!f || f.pledge.squad.leaderId !== user.id) return { ok: false, error: "Not found" };
  if (f.handedOverAt) return { ok: false, error: "Already handed over" };
  await db.pledgeFulfilment.update({ where: { id: f.id }, data: { handedOverAt: new Date() } });
  refresh();
  return { ok: true, message: `${f.user.name.split(" ")[0]}'s reward is handed over. Eid Mubarak!` };
}
