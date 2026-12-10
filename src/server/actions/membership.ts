"use server";

import { randomBytes } from "node:crypto";
import { Prisma, type ConsentStatus } from "@prisma/client";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { FEATURE_OFF, getFeatures } from "@/lib/features";
import { isInviteCode, normalizeInviteCode } from "@/lib/invite-code";

export interface MembershipState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  ok?: string;
}

async function squadByCode(raw: string) {
  const code = normalizeInviteCode(raw);
  if (!isInviteCode(code)) return null;
  return db.squad.findUnique({ where: { inviteCode: code }, select: { id: true, name: true } });
}

const joinSchema = z.object({
  consent: z.boolean(),
  guardianEmail: z.union([z.literal(""), z.email("That email doesn't look right").trim().toLowerCase().max(200)]),
});

const childJoinSchema = z.object({
  consent: z.literal(true, { error: "Your parent or guardian needs to tick this" }),
  guardianEmail: z.email("Add your parent or guardian's email").trim().toLowerCase().max(200),
});

/**
 * Join a squad with an invite code (plan.md checkpoint 9). Adults join straight away,
 * 13–17s must confirm a parent/guardian knows (SELF_ATTESTED), under-13s only via a parent.
 */
export async function joinSquad(code: string, _prev: MembershipState, formData: FormData): Promise<MembershipState> {
  const user = await requireUser();
  const squad = await squadByCode(code);
  if (!squad) return { error: "That code doesn't match a squad" };
  if (user.ageBand === "UNDER_13") {
    // With the Parent role on, under-13s join only through a parent account (COPPA)
    if (getFeatures().parentRole) return { error: "Ask your parent to add you" };
    // Parent role off: the guardian's email and tick are both required (guardian-attested)
    const guardianEmail = String(formData.get("guardianEmail") ?? "");
    const child = childJoinSchema.safeParse({ consent: formData.get("consent") === "on", guardianEmail });
    if (!child.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of child.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { fieldErrors, values: { guardianEmail } };
    }
    await db.squadMember.upsert({
      where: { squadId_userId: { squadId: squad.id, userId: user.id } },
      create: { squadId: squad.id, userId: user.id, consentStatus: "SELF_ATTESTED", guardianEmail: child.data.guardianEmail },
      update: {},
    });
    if (user.activeRole !== "MEMBER") await createSession(user.id, "MEMBER");
    redirect("/home?joined=1");
  }

  const parsed = joinSchema.safeParse({ consent: formData.get("consent") === "on", guardianEmail: formData.get("guardianEmail") ?? "" });
  if (!parsed.success) return { fieldErrors: { guardianEmail: parsed.error.issues[0].message }, values: { guardianEmail: String(formData.get("guardianEmail") ?? "") } };

  let consentStatus: ConsentStatus = "NOT_REQUIRED";
  if (user.ageBand === "TEEN_13_17") {
    if (!parsed.data.consent) return { fieldErrors: { consent: "Tick this once your parent or guardian knows" } };
    consentStatus = "SELF_ATTESTED";
  }

  const existing = await db.squadMember.findUnique({ where: { squadId_userId: { squadId: squad.id, userId: user.id } } });
  if (!existing) {
    await db.squadMember.create({
      data: { squadId: squad.id, userId: user.id, consentStatus, guardianEmail: parsed.data.guardianEmail || null },
    });
  }
  // Adults who signed up as e.g. a parent pray in the row too
  if (!user.roles.includes("MEMBER")) await db.user.update({ where: { id: user.id }, data: { roles: { push: "MEMBER" } } });
  if (user.activeRole !== "MEMBER") await createSession(user.id, "MEMBER");
  redirect("/home?joined=1");
}

const USERNAME = /^[a-z0-9._]{3,24}$/;
const childSchema = z.object({
  name: z.string().trim().min(2, "Add their name").max(60, "Keep it under 60 characters"),
  ageBand: z.enum(["UNDER_13", "TEEN_13_17"], { error: "Pick their age" }),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME, "3–24 letters, numbers, dots or underscores"),
  password: z.string().min(8, "At least 8 characters").max(200),
  code: z.string().trim().max(12).optional(),
});

/** A parent creates a child account (username + password) and can join it to a squad in one go. */
export async function addChild(_prev: MembershipState, formData: FormData): Promise<MembershipState> {
  if (!getFeatures().parentRole) return { error: FEATURE_OFF };
  const parent = await requireUser("PARENT");
  if (parent.ageBand !== "ADULT_18_PLUS") return { error: "Only adults can add a child" };
  const values = {
    name: String(formData.get("name") ?? ""),
    username: String(formData.get("username") ?? ""),
    code: String(formData.get("code") ?? ""),
  };
  const parsed = childSchema.safeParse({
    name: formData.get("name"),
    ageBand: formData.get("ageBand"),
    username: formData.get("username"),
    password: formData.get("password"),
    code: (formData.get("code") as string | null) || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  const v = parsed.data;
  const squad = v.code ? await squadByCode(v.code) : null;
  if (v.code && !squad) return { fieldErrors: { code: "That code doesn't match a squad" }, values };

  try {
    await db.user.create({
      data: {
        name: v.name,
        username: v.username,
        passwordHash: await hashPassword(v.password),
        roles: ["MEMBER"],
        ageBand: v.ageBand,
        guardianId: parent.id,
        avatarSeed: randomBytes(6).toString("hex"),
        // Children of demo parents are cleaned up with the demo data
        isDemo: parent.isDemo,
        memberships: squad ? { create: { squadId: squad.id, consentStatus: "GUARDIAN_CONFIRMED" } } : undefined,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { fieldErrors: { username: "That username is taken, try another" }, values };
    }
    throw e;
  }
  refresh();
  return { ok: squad ? `${v.name.split(" ")[0]} is in ${squad.name}. They log in with ${v.username}.` : `${v.name.split(" ")[0]} can log in with ${v.username}.` };
}

async function ownChild(parentId: string, childId: string) {
  return db.user.findFirst({ where: { id: childId, guardianId: parentId }, select: { id: true, name: true } });
}

/** Parent joins their own child to a squad: consent is confirmed by the guardian. */
export async function joinChildToSquad(childId: string, _prev: MembershipState, formData: FormData): Promise<MembershipState> {
  if (!getFeatures().parentRole) return { error: FEATURE_OFF };
  const parent = await requireUser("PARENT");
  const child = await ownChild(parent.id, childId);
  if (!child) return { error: "You can only add your own children" };
  const squad = await squadByCode(String(formData.get("code") ?? ""));
  if (!squad) return { error: "That code doesn't match a squad" };
  await db.squadMember.upsert({
    where: { squadId_userId: { squadId: squad.id, userId: child.id } },
    create: { squadId: squad.id, userId: child.id, consentStatus: "GUARDIAN_CONFIRMED" },
    update: { consentStatus: "GUARDIAN_CONFIRMED" },
  });
  refresh();
  return { ok: `${child.name.split(" ")[0]} joined ${squad.name}` };
}

/** Parent confirms a teen's self-attested consent for one squad. */
export async function confirmConsent(membershipId: string) {
  if (!getFeatures().parentRole) throw new Error(FEATURE_OFF);
  const parent = await requireUser("PARENT");
  const membership = await db.squadMember.findUnique({ where: { id: membershipId }, include: { user: { select: { guardianId: true } } } });
  if (!membership || membership.user.guardianId !== parent.id) throw new Error("You can only confirm consent for your own children");
  await db.squadMember.update({ where: { id: membershipId }, data: { consentStatus: "GUARDIAN_CONFIRMED" } });
  refresh();
}
