import { HeartHandshake, Store } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { NiyyahLine } from "@/components/saff/niyyah-line";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { giverDisplayName, KIND_LABELS, MEAL_LABELS } from "@/lib/rewards";
import { connectedSquadIds } from "@/lib/squads";
import { cn } from "@/lib/utils";
import { PageHeader } from "../squad/page-header";

export const metadata: Metadata = { title: "Thank-you wall" };

/**
 * Public thanks to the elders and sponsors behind the squads. It never lists or ranks youth:
 * pledges set aside for one child stay off the wall, and only givers are named.
 */
export default async function WallPage() {
  const user = await requireUser();
  let ids = await connectedSquadIds(user);
  // A demo visitor with no squad yet still sees the demo community
  if (ids.length === 0 && user.isDemo) ids = (await db.squad.findMany({ where: { isDemo: true }, select: { id: true } })).map((s) => s.id);

  const pledges = await db.pledge.findMany({
    where: { squadId: { in: ids }, status: { in: ["APPROVED", "GIVEN"] }, recipientUserId: null },
    orderBy: [{ givenAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    select: {
      id: true,
      kind: true,
      mealType: true,
      description: true,
      status: true,
      anonymous: true,
      giverType: true,
      giver: { select: { name: true, businessName: true } },
      squad: { select: { name: true } },
    },
  });
  const givers = new Set(pledges.map((p) => (p.anonymous ? p.id : giverDisplayName(p)))).size;

  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Thank-you wall" subtitle="The supporters keeping the squads going" back={{ href: "/rewards", label: "Rewards" }} />
      <GlassCard tone="gold">
        <NiyyahLine
          arabic="لَا يَشْكُرُ اللَّهَ مَنْ لَا يَشْكُرُ النَّاسَ"
          english="He who does not thank people does not thank Allah."
          source={{ label: "Abu Dawud 4811", href: "https://sunnah.com/abudawud:4811" }}
        />
      </GlassCard>
      {pledges.length === 0 ? (
        <EmptyState icon={<HeartHandshake />} title="The wall is waiting" body="When a supporter backs a squad, their thank-you goes up here." />
      ) : (
        <>
          <p data-small-label className="glass rounded-full px-4 py-2 text-center text-sm font-semibold text-muted-foreground tabular-nums">
            {givers} {givers === 1 ? "supporter" : "supporters"} · {pledges.length} {pledges.length === 1 ? "gift" : "gifts"}
          </p>
          <ul className="space-y-3" data-testid="wall">
            {pledges.map((p) => {
              const partner = p.giverType === "PARTNER" && !p.anonymous;
              return (
                <li
                  key={p.id}
                  className={cn("glass space-y-2 rounded-3xl p-4", p.status === "GIVEN" && "shadow-[0_0_0_1px_rgb(250_204_21/0.4)]")}
                  data-testid="wall-card"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-2xl",
                        partner ? "bg-emerald/12 text-emerald" : "bg-gold/15 text-2xl",
                      )}
                      aria-hidden
                    >
                      {partner ? <Store className="size-5" /> : KIND_LABELS[p.kind].emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Thank you</p>
                      <p className="font-heading text-lg leading-snug font-bold">{giverDisplayName(p)}</p>
                    </div>
                    {p.status === "GIVEN" && (
                      <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-bold text-gold light:bg-gold-fill light:text-midnight">Given 🤲</span>
                    )}
                  </div>
                  <p className="text-base leading-relaxed">
                    {p.description}
                    {p.mealType ? ` · ${MEAL_LABELS[p.mealType]}` : ""}
                  </p>
                  <p className="text-base text-muted-foreground">for {p.squad.name}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </PageTransition>
  );
}
