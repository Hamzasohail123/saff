import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { dateKeyIn } from "@/lib/schedule";
import { PageHeader } from "../../squad/page-header";
import { PledgeForm } from "./pledge-form";

export const metadata: Metadata = { title: "Offer a gift" };

export default async function NewPledgePage() {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  if (!["ANSAR", "PARTNER", "PARENT"].includes(user.activeRole)) redirect("/rewards");
  // Per-child gifts belong to the Parent role; with it off a parent gives like any Supporter
  const family = f.parentRole && user.activeRole === "PARENT";

  const [children, demoSquads] = await Promise.all([
    family
      ? db.user.findMany({
          where: { guardianId: user.id },
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, avatarSeed: true, memberships: { select: { squadId: true } } },
        })
      : [],
    // Quick picks: a parent's children's squads, plus the demo squads for judges
    db.squad.findMany({
      where: user.isDemo ? { isDemo: true } : { members: { some: { user: { guardianId: user.id } } } },
      take: 4,
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, masjidName: true, city: true, _count: { select: { members: { where: { isLeader: false } } } } },
    }),
  ]);

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        title="Offer a gift"
        subtitle={f.partnerRole && user.activeRole === "PARTNER" ? `From ${user.businessName ?? "your place"}. Your squad leader says yes first` : "Your squad leader says yes first"}
        back={{ href: "/rewards", label: "Rewards" }}
      />
      <PledgeForm
        role={user.activeRole as "ANSAR" | "PARTNER" | "PARENT"}
        suggestions={demoSquads.map((s) => ({ id: s.id, name: s.name, masjidName: s.masjidName, city: s.city, members: s._count.members }))}
        today={dateKeyIn("UTC")}
        perChild={f.parentRole}
        family={children.map((c) => ({ id: c.id, name: c.name, avatarSeed: c.avatarSeed, squadIds: c.memberships.map((m) => m.squadId) }))}
      />
    </PageTransition>
  );
}
