import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures, ridesOn } from "@/lib/features";
import { db } from "@/lib/db";
import { RIDE_LINK_TTL_MS, signRideLinkToken } from "@/lib/ride-link-token";
import { PageHeader } from "../../squad/page-header";
import { DemoScanButton } from "../ride-controls";
import { ConnectCode } from "./connect-code";

export const metadata: Metadata = { title: "Connect with a parent" };

function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
}

/** A fresh 5-minute code and its QR (outside render, so the clock read stays out of the component). */
async function freshCode(userId: string) {
  const now = Date.now();
  const token = signRideLinkToken(userId, now);
  const url = `${appUrl()}/rides/connect/scan?t=${encodeURIComponent(token)}`;
  const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 560, color: { dark: "#0B1120", light: "#FFFFFF" } });
  return { dataUrl, expiresAt: now + RIDE_LINK_TTL_MS };
}

export default async function ConnectPage() {
  const f = await loadFeatures();
  if (!ridesOn(f)) notFound();
  const user = await requireUser();
  if (!user.roles.includes("PARENT")) redirect("/home");
  const { dataUrl, expiresAt } = await freshCode(user.id);

  // Demo: other demo parents not yet verified with this one
  const demoParents = user.isDemo
    ? (
        await db.user.findMany({
          where: { isDemo: true, roles: { has: "PARENT" }, id: { not: user.id } },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            parentLinksA: { where: { parentBId: user.id, verifiedAt: { not: null } }, select: { id: true } },
            parentLinksB: { where: { parentAId: user.id, verifiedAt: { not: null } }, select: { id: true } },
          },
        })
      ).filter((p) => p.parentLinksA.length + p.parentLinksB.length === 0)
    : [];

  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Connect with a parent" subtitle="Both of you scan each other, standing in the same place" back={{ href: "/rides", label: "Rides" }} />
      <GlassCard className="flex flex-col items-center gap-4">
        <ConnectCode dataUrl={dataUrl} expiresAt={expiresAt} />
      </GlassCard>
      <ol className="glass space-y-2.5 rounded-3xl p-4 text-sm">
        {[
          "Meet the other parent at the masjid, after a prayer.",
          "They scan your code with their phone camera, you scan theirs.",
          "Once you've both scanned, you can offer each other's kids rides.",
        ].map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald text-xs font-extrabold text-primary-foreground" aria-hidden>
              {i + 1}
            </span>
            <span className="text-muted-foreground">{step}</span>
          </li>
        ))}
      </ol>
      <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        The code changes every 5 minutes, so a forwarded screenshot won&apos;t connect anyone.
      </p>
      {demoParents.length > 0 && (
        <div className="space-y-2">
          {demoParents.map((p) => (
            <DemoScanButton key={p.id} otherId={p.id} name={p.name.split(" ")[0]} />
          ))}
        </div>
      )}
    </PageTransition>
  );
}
