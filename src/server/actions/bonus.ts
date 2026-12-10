"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { featureOff, getFeatures } from "@/lib/features";
import { BONUS_CATEGORIES, BONUS_VALUES, bonusFits, dailyBonusCap } from "@/lib/points";
import { activeChallenge, addDays, dateKeyIn, scheduledPrayers } from "@/lib/schedule";
import { getLedSquad } from "@/lib/squads";

type Result = { ok: true; message: string } | { ok: false; error: string };

const bonusInput = z.object({
  userId: z.string().min(1).max(40),
  category: z.enum(Object.keys(BONUS_CATEGORIES) as [keyof typeof BONUS_CATEGORIES, ...(keyof typeof BONUS_CATEGORIES)[]]),
  points: z.coerce
    .number()
    .int()
    .refine((n) => (BONUS_VALUES as readonly number[]).includes(n), "Pick 2, 4, 6, 8 or 10"),
  note: z.string().trim().max(120, "Keep the note short").optional(),
});

async function leaderAndMember(userId: string) {
  const leader = await requireUser("LEADER");
  const squad = await getLedSquad(leader.id);
  if (!squad) return null;
  const member = await db.squadMember.findUnique({
    where: { squadId_userId: { squadId: squad.id, userId } },
    select: { isLeader: true, user: { select: { name: true } } },
  });
  if (!member || member.isLeader) return null;
  return { leader, squad, member };
}

/** Leader awards 2/4/6/8/10 in a category. The day's total can't pass that day's jama'ah points. */
export async function awardBonus(input: { userId: string; category: string; points: number; note?: string }): Promise<Result> {
  if (!getFeatures().bonusPoints) return featureOff();
  const parsed = bonusInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the bonus" };
  const ctx = await leaderAndMember(parsed.data.userId);
  if (!ctx) return { ok: false, error: "That brother isn't in your squad" };
  const { squad, leader, member } = ctx;

  const today = dateKeyIn(squad.timezone);
  const cap = dailyBonusCap(scheduledPrayers(squad, activeChallenge(squad.challenges, today), today));
  const already = await db.bonusAward.aggregate({ where: { squadId: squad.id, userId: parsed.data.userId, date: today }, _sum: { points: true } });
  const used = already._sum.points ?? 0;
  if (!bonusFits(used, parsed.data.points, cap)) {
    return {
      ok: false,
      error: used >= cap ? `Today's bonus cap reached (${cap} pts)` : `Only ${cap - used} bonus pts left today (cap ${cap} pts)`,
    };
  }

  await db.bonusAward.create({
    data: {
      squadId: squad.id,
      userId: parsed.data.userId,
      date: today,
      category: parsed.data.category,
      points: parsed.data.points,
      note: parsed.data.note || null,
      byLeaderId: leader.id,
    },
  });
  refresh();
  return { ok: true, message: `+${parsed.data.points} to ${member.user.name.split(" ")[0]} · ${BONUS_CATEGORIES[parsed.data.category].label}` };
}

const excuseInput = z.object({
  userId: z.string().min(1).max(40),
  day: z.enum(["today", "yesterday"]),
  reason: z.string().trim().min(2, "Add a short reason (only you see it)").max(120, "Keep it short"),
});

/** Private excuse for a day (ill, travelling, exams): skipped by streaks, never shown to the squad. */
export async function excuseMember(input: { userId: string; day: "today" | "yesterday"; reason: string }): Promise<Result> {
  const parsed = excuseInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the excuse" };
  const ctx = await leaderAndMember(parsed.data.userId);
  if (!ctx) return { ok: false, error: "That brother isn't in your squad" };
  const today = dateKeyIn(ctx.squad.timezone);
  const date = parsed.data.day === "today" ? today : addDays(today, -1);
  const existing = await db.excuse.findFirst({ where: { squadId: ctx.squad.id, userId: parsed.data.userId, date } });
  if (existing) {
    await db.excuse.update({ where: { id: existing.id }, data: { reason: parsed.data.reason, setById: ctx.leader.id } });
  } else {
    await db.excuse.create({ data: { squadId: ctx.squad.id, userId: parsed.data.userId, date, reason: parsed.data.reason, setById: ctx.leader.id } });
  }
  refresh();
  return { ok: true, message: `${ctx.member.user.name.split(" ")[0]} is excused ${parsed.data.day}. Only you can see why.` };
}
