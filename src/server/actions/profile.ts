"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/current-user";
import { randomAvatarSeed } from "@/lib/avatar";
import { db } from "@/lib/db";

/** New DiceBear look. No uploads, no photos of minors, ever. */
export async function rerollAvatar(): Promise<{ ok: true; seed: string }> {
  const user = await requireUser();
  const seed = randomAvatarSeed();
  await db.user.update({ where: { id: user.id }, data: { avatarSeed: seed } });
  refresh();
  return { ok: true, seed };
}
