import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getCurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { rewardPeriod } from "@/lib/rewards-data";
import { dateKeyIn } from "@/lib/schedule";

const assets = join(process.cwd(), "assets");
const fontDir = join(assets, "fonts");
// The Amiri "صف" is pre-rendered (scripts/generate-cert-mark.mjs): Satori can't shape Arabic
const mark = readFile(join(assets, "cert-mark.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);
const fonts = Promise.all([
  readFile(join(fontDir, "PlusJakartaSans-800.woff")),
  readFile(join(fontDir, "Inter-500.woff")),
  readFile(join(fontDir, "Inter-700.woff")),
]);

const NOT_FOUND = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * The member's shareable Eid certificate (1080x1350 PNG). Only the member, their guardian
 * or the leader of their squad may fetch it; anyone else gets a 404, so the route doesn't
 * even confirm the person exists.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/certificate/[userId]">) {
  const viewer = await getCurrentUser();
  if (!viewer) return NOT_FOUND();
  const { userId } = await ctx.params;
  if (typeof userId !== "string" || userId.length > 40) return NOT_FOUND();

  const member = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      guardianId: true,
      memberships: {
        where: { isLeader: false },
        orderBy: { joinedAt: "desc" },
        take: 1,
        select: { squad: { include: { challenges: true, leader: { select: { id: true, name: true, masjidApproved: true } } } } },
      },
    },
  });
  const squad = member?.memberships[0]?.squad;
  if (!member || !squad) return NOT_FOUND();
  const allowed = viewer.id === member.id || viewer.id === member.guardianId || viewer.id === squad.leaderId;
  if (!allowed) return NOT_FOUND();

  const today = dateKeyIn(squad.timezone);
  const period = rewardPeriod(squad.challenges, today);
  const prayers = await db.checkIn.count({
    where: { userId: member.id, removedAt: null, slot: { squadId: squad.id, date: { gte: period.from, lte: period.to } } },
  });
  const [[jakarta, inter, interBold], markUri] = await Promise.all([fonts, mark]);
  const first = member.name.split(" ")[0];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "96px 80px 88px",
          backgroundImage: "linear-gradient(180deg, #020617 0%, #0F172A 45%, #1E3A8A 100%)",
          color: "#F8FAFC",
          fontFamily: "Inter",
          position: "relative",
        }}
      >
        {/* Stars */}
        {[
          [120, 140, 6],
          [930, 210, 5],
          [820, 90, 3],
          [200, 420, 3],
          [980, 560, 4],
          [90, 760, 4],
          [700, 300, 3],
        ].map(([x, y, r], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: r * 2, height: r * 2, borderRadius: r, background: "#FDE68A", opacity: 0.8 }} />
        ))}
        {/* Gold frame */}
        <div style={{ position: "absolute", inset: 36, borderRadius: 48, border: "3px solid rgba(250,204,21,0.55)", display: "flex" }} />

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markUri} width={384} height={160} alt="" />
          <div style={{ fontSize: 30, letterSpacing: 10, color: "#CBD5E1", marginTop: 8, fontWeight: 700 }}>SAFF · THE ROW</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <div style={{ fontSize: 36, color: "#CBD5E1" }}>This certifies that</div>
          <div style={{ fontFamily: "Jakarta", fontSize: member.name.length > 18 ? 84 : 104, lineHeight: 1.05, marginTop: 20, color: "#FFFFFF" }}>{member.name}</div>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 44 }}>
            <span style={{ fontFamily: "Jakarta", fontSize: 140, color: "#10B981", lineHeight: 1 }}>{prayers}</span>
            <span style={{ fontSize: 44, marginLeft: 20, fontWeight: 700 }}>{`${prayers === 1 ? "prayer" : "prayers"} in jama'ah`}</span>
          </div>
          <div style={{ fontSize: 36, color: "#CBD5E1", marginTop: 20 }}>
            {`${period.title} · ${squad.name}`}
          </div>
          <div style={{ fontSize: 32, color: "#FDE68A", marginTop: 36 }}>{`Eid Mubarak, ${first}. See you in the row`}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ width: 360, height: 2, background: "rgba(248,250,252,0.4)", marginBottom: 20 }} />
          <div style={{ fontFamily: "Jakarta", fontSize: 40 }}>{squad.leader.name}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 12, fontSize: 28, color: "#CBD5E1" }}>
            <span>{squad.masjidName}</span>
            {squad.leader.masjidApproved && (
              <span
                style={{
                  marginLeft: 16,
                  padding: "6px 18px",
                  borderRadius: 999,
                  background: "#10B981",
                  color: "#0B1120",
                  fontWeight: 700,
                  fontSize: 24,
                }}
              >
                masjid-approved
              </span>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Jakarta", data: jakarta, weight: 800, style: "normal" },
        { name: "Inter", data: inter, weight: 500, style: "normal" },
        { name: "Inter", data: interBold, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
