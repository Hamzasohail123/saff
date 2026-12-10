import { BadgeCheck, Clock3, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/saff/avatar";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures } from "@/lib/features";
import { db } from "@/lib/db";
import { SCHOOL_POINTS } from "@/lib/points";
import { PRAYER_LABELS, dateKeyIn } from "@/lib/schedule";
import { getMySquad } from "@/lib/squads";
import { PageHeader } from "../../squad/page-header";
import { DecideButtons, SchoolRequestButton } from "./school-controls";

export const metadata: Metadata = { title: "School prayer room" };

const STATUS = {
  PENDING: { text: "With your MSA lead", cls: "text-gold" },
  CONFIRMED: { text: `+${SCHOOL_POINTS} confirmed`, cls: "text-emerald" },
  REJECTED: { text: "Not confirmed", cls: "text-muted-foreground" },
} as const;

export default async function SchoolCheckInPage() {
  const f = await loadFeatures();
  if (!f.schoolCheckin) notFound();
  const user = await requireUser();
  const squad = await getMySquad({ id: user.id, activeRole: "MEMBER" });
  const back = { href: "/checkin", label: "Check-in" };
  if (!squad || squad.membership.isLeader) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="School prayer room" back={back} />
        <EmptyState icon={<UsersRound />} title="Join a squad first" body="School and uni check-ins count towards your squad." />
      </PageTransition>
    );
  }
  const today = dateKeyIn(squad.timezone);
  const [mine, toConfirm, msaLeads] = await Promise.all([
    db.schoolCheckInRequest.findMany({ where: { squadId: squad.id, userId: user.id, date: today }, orderBy: { createdAt: "asc" } }),
    squad.membership.isMsaLead
      ? db.schoolCheckInRequest.findMany({
          where: { squadId: squad.id, date: today, status: "PENDING", userId: { not: user.id } },
          orderBy: { createdAt: "asc" },
          include: { user: { select: { name: true, avatarSeed: true } } },
        })
      : [],
    db.squadMember.findMany({ where: { squadId: squad.id, isMsaLead: true }, select: { user: { select: { name: true } } } }),
  ]);
  const active = (p: "DHUHR" | "ASR") => mine.find((r) => r.prayer === p && r.status !== "REJECTED");
  const leadNames = msaLeads.map((m) => m.user.name.split(" ")[0]).join(" or ");

  return (
    <PageTransition className="space-y-5">
      <AutoRefresh intervalMs={10_000} />
      <PageHeader
        title="School prayer room"
        subtitle="Prayed Dhuhr or Asr in jama'ah at school or uni? It still counts."
        back={back}
      />

      <div className="grid grid-cols-2 gap-3">
        {(["DHUHR", "ASR"] as const).map((p) => {
          const r = active(p);
          return (
            <SchoolRequestButton
              key={p}
              prayer={p}
              label={PRAYER_LABELS[p]}
              disabled={!!r}
              note={r ? STATUS[r.status].text : `+${SCHOOL_POINTS} pts · tap after you pray`}
            />
          );
        })}
      </div>

      <GlassCard className="space-y-2 text-sm">
        <p className="flex items-center gap-2 font-heading text-base font-bold">
          <BadgeCheck className="size-5 text-emerald" aria-hidden />
          {leadNames ? `${leadNames} confirms it` : "Your MSA lead confirms it"}
        </p>
        <p className="text-muted-foreground">
          Same day only. A school prayer room is worth {SCHOOL_POINTS} pts, the masjid with the squad is worth 10 or more. Both beat praying alone.
        </p>
      </GlassCard>

      {mine.length > 0 && (
        <GlassCard className="space-y-2 p-4">
          <h2 className="px-1 font-heading text-base font-bold">Today</h2>
          <ul className="space-y-2">
            {mine.map((r) => (
              <li key={r.id} className="flex min-h-12 items-center justify-between rounded-2xl bg-background/50 px-3 py-2">
                <span className="font-semibold">{PRAYER_LABELS[r.prayer]} at school</span>
                <span className={`text-sm font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].text}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      {squad.membership.isMsaLead && (
        <GlassCard tone="emerald" className="space-y-3 p-4" data-testid="msa-queue">
          <h2 className="px-1 font-heading text-base font-bold">You&apos;re the MSA lead</h2>
          {toConfirm.length === 0 ? (
            <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
              <Clock3 className="size-4" aria-hidden />
              Nothing to confirm right now.
            </p>
          ) : (
            <ul className="space-y-2">
              {toConfirm.map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-background/50 px-3 py-2">
                  <Avatar seed={r.user.avatarSeed} name="" size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.user.name}</span>
                    <span className="block text-xs text-muted-foreground">{PRAYER_LABELS[r.prayer]} in the prayer room</span>
                  </span>
                  <DecideButtons requestId={r.id} name={r.user.name} />
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      )}
    </PageTransition>
  );
}
