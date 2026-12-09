import QRCode from "qrcode";
import { getCurrentUser } from "@/lib/auth/current-user";
import { currentSlot } from "@/lib/checkin";
import { db } from "@/lib/db";
import { msUntilNextStep, signToken } from "@/lib/qr-token";
import { PRAYER_LABELS } from "@/lib/schedule";

const NO_STORE = { "Cache-Control": "no-store" };

function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
}

/** A fresh check-in code for the squad's open slot. Leader of the squad only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/squads/[id]/qr">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Log in first" }, { status: 401, headers: NO_STORE });
  const { id } = await ctx.params;
  const squad = await db.squad.findUnique({ where: { id }, select: { id: true, leaderId: true, timezone: true, isDemo: true } });
  if (!squad || squad.leaderId !== user.id) return Response.json({ error: "Only the squad leader can show this code" }, { status: 403, headers: NO_STORE });

  const now = new Date();
  const current = await currentSlot(squad, now);
  if (!current) return Response.json({ open: false }, { headers: NO_STORE });
  const prayer = PRAYER_LABELS[current.slot.prayer];
  if (!current.open) {
    return Response.json({ open: false, slotId: current.slot.id, prayer, opensAt: current.slot.adhanAt.toISOString() }, { headers: NO_STORE });
  }

  const token = signToken(current.slot.id, now.getTime());
  const url = `${appUrl()}/c?t=${encodeURIComponent(token)}`;
  const dataUrl = await QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 560,
    color: { dark: "#0B1120", light: "#FFFFFF" },
  });
  return Response.json(
    { open: true, slotId: current.slot.id, prayer, token, url, dataUrl, expiresInMs: msUntilNextStep(now.getTime()) },
    { headers: NO_STORE },
  );
}
