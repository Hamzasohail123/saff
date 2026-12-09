"use server";

import { randomBytes } from "node:crypto";
import { Prisma, type Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/token";
import { DEMO_ACCOUNTS, isDemoMode, type DemoRole } from "@/lib/demo";
import { db } from "@/lib/db";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed back so React's post-action form reset keeps what the user typed */
  values?: Record<string, string>;
}

const GENERIC_LOGIN_ERROR = "That email and password don't match";
// bcrypt hash of a throwaway string, compared against when no account matches
const TIMING_DUMMY_HASH = "$2b$10$8jq2RijleBn/tH.2ehQ2ZeEWtIRTDD./HvpnCs6BW48la0qgf999W";

/** Only same-site relative paths, so `next` can't bounce users to another origin. */
function safeNext(value: FormDataEntryValue | null | undefined) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/home";
}

/** The role a user acts as right after logging in. */
function defaultRole(roles: Role[]): Role {
  return ROLES.find((r) => roles.includes(r)) ?? "MEMBER";
}

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ identifier: formData.get("identifier"), password: formData.get("password") });
  const values = { identifier: String(formData.get("identifier") ?? "") };
  if (!parsed.success) return { error: GENERIC_LOGIN_ERROR, values };

  const id = parsed.data.identifier.toLowerCase();
  const user = await db.user.findUnique({ where: id.includes("@") ? { email: id } : { username: id } });
  // Always run bcrypt so a missing account takes as long as a wrong password
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? TIMING_DUMMY_HASH);
  if (!user || !ok) return { error: GENERIC_LOGIN_ERROR, values };

  await createSession(user.id, defaultRole(user.roles));
  redirect(safeNext(formData.get("next")));
}

/** Judge role switcher: one tap into a seeded demo account. */
export async function demoLogin(_prev: FormState, formData: FormData): Promise<FormState> {
  // Re-check on the server: the buttons are hidden when demo mode is off, but actions are public endpoints
  if (!isDemoMode()) return { error: "Demo mode is off" };
  const role = formData.get("role") as DemoRole;
  const account = Object.hasOwn(DEMO_ACCOUNTS, role) ? DEMO_ACCOUNTS[role] : null;
  if (!account) return { error: "Pick one of the demo roles" };

  const user = await db.user.findUnique({ where: { email: account.email } });
  if (!user || !user.isDemo || !user.roles.includes(role)) {
    return { error: "Demo data isn't loaded yet. Run npm run db:seed." };
  }
  await createSession(user.id, role);
  redirect(safeNext(formData.get("next")));
}

const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Add your name").max(60, "Keep it under 60 characters"),
    email: z.email("That email doesn't look right").trim().toLowerCase().max(200),
    password: z.string().min(8, "At least 8 characters").max(200),
    ageBand: z.enum(["UNDER_13", "TEEN_13_17", "ADULT_18_PLUS"], { error: "Pick your age" }),
    roles: z.array(z.enum(ROLES)),
    businessName: z.string().trim().max(80).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.ageBand === "ADULT_18_PLUS" && v.roles.length === 0) {
      ctx.addIssue({ code: "custom", path: ["roles"], message: "Pick at least one" });
    }
    if (v.ageBand === "ADULT_18_PLUS" && v.roles.includes("PARTNER") && !v.businessName) {
      ctx.addIssue({ code: "custom", path: ["businessName"], message: "Add your business name" });
    }
  });

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    ageBand: formData.get("ageBand"),
    roles: formData.getAll("roles"),
    businessName: (formData.get("businessName") as string | null) || undefined,
  });
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    businessName: String(formData.get("businessName") ?? ""),
  };
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  const v = parsed.data;
  // Under-13s join only through a parent account (COPPA)
  if (v.ageBand === "UNDER_13") return { error: "Ask your parent to add you" };

  // Teens are members only; leading, driving and pledging are adult roles
  const roles: Role[] = v.ageBand === "ADULT_18_PLUS" ? v.roles : ["MEMBER"];

  try {
    const user = await db.user.create({
      data: {
        name: v.name,
        email: v.email,
        passwordHash: await hashPassword(v.password),
        roles,
        ageBand: v.ageBand,
        avatarSeed: randomBytes(6).toString("hex"),
        businessName: roles.includes("PARTNER") ? v.businessName : null,
      },
    });
    await createSession(user.id, defaultRole(roles));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { fieldErrors: { email: "That email already has an account. Log in instead?" }, values };
    }
    throw e;
  }
  redirect(safeNext(formData.get("next")));
}

export async function switchRole(role: Role) {
  const user = await requireUser();
  if (!user.roles.includes(role)) throw new Error("You don't have that role");
  await createSession(user.id, role);
  redirect("/home");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
