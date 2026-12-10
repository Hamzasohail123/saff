import { ClipboardCheck, Gift, HandHeart, Plus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/saff/avatar";
import { CodeEntry } from "@/components/saff/code-entry";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { RewardChest } from "@/components/saff/reward-chest";
import { requireUser, type CurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { giverDisplayName, giverPledgeView, progressFor, triggerLabel } from "@/lib/rewards";
import { eidInfo, loadSquadRewards, rewardsFor, waitingCount, type SquadRewards } from "@/lib/rewards-data";
import { dateKeyIn } from "@/lib/schedule";
import { getMySquad, type MySquad } from "@/lib/squads";
import { PageHeader } from "../squad/page-header";
import { Chip, EidLinkCard, KindBadge, ProgressBar, SectionTitle, StatusChip, WallLinkCard } from "./parts";

export const metadata: Metadata = { title: "Rewards" };

const GIVER_ROLES = new Set(["ANSAR", "PARTNER", "PARENT"]);

export default async function RewardsPage() {
  const [user, f] = await Promise.all([requireUser(), loadFeatures()]);
  if (GIVER_ROLES.has(user.activeRole)) return <GiverRewards user={user} partnerRole={f.partnerRole} />;
  const squad = await getMySquad(user);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Rewards" subtitle="Eidi, iftar and suhoor from your supporters" />
        <EmptyState
          icon={<Gift />}
          title="Rewards live inside a squad"
          body="Supporters give squads Eidi, iftar and suhoor. Join a squad and their gifts show up here."
        />
        {user.activeRole !== "LEADER" && (
          <GlassCard>
            <CodeEntry />
          </GlassCard>
        )}
      </PageTransition>
    );
  }
  const rewards = await loadSquadRewards(squad);
  const isLeader = user.activeRole === "LEADER" && squad.leaderId === user.id;
  return isLeader ? <LeaderRewards squad={squad} rewards={rewards} /> : <MemberRewards user={user} rewards={rewards} />;
}

function MemberRewards({ user, rewards }: { user: CurrentUser; rewards: SquadRewards }) {
  const mine = rewardsFor(rewards, user.id);
  const me = rewards.members.find((m) => m.userId === user.id) ?? { userId: user.id, days: 0, dates: new Set<string>() };
  const waiting = waitingCount(rewards, user.id);
  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Rewards" subtitle="From your squad's supporters" />
      <RewardChest count={waiting} className="p-5" />
      <p className="glass rounded-2xl px-4 py-2.5 text-center text-base text-muted-foreground">
        A thank-you from the community. The prayer itself is for Allah 🤍
      </p>

      <section className="space-y-3" aria-labelledby="mine">
        <SectionTitle id="mine">Your rewards</SectionTitle>
        {mine.length === 0 ? (
          <EmptyState icon={<Gift />} title="No gifts yet" body="When a supporter backs your squad, it lands here. Keep showing up." />
        ) : (
          <ul className="space-y-3" data-testid="member-rewards">
            {mine.map((p) => {
              const f = p.fulfilments.find((x) => x.userId === user.id);
              const earned = !!f || p.previewed.has(user.id);
              const progress = progressFor(p, me, rewards.ctx);
              return (
                <li key={p.id} className="glass space-y-3 rounded-3xl p-4" data-testid="reward-item">
                  <div className="flex items-start gap-3">
                    <KindBadge kind={p.kind} />
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-base leading-snug font-bold">{p.description}</p>
                      <p className="text-base text-muted-foreground">from {giverDisplayName(p)}</p>
                    </div>
                    {f?.handedOverAt ? <Chip tone="muted">Handed over ✓</Chip> : earned ? <Chip tone="gold">Earned 🎉</Chip> : null}
                  </div>
                  <p data-small-label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{triggerLabel(p)}</p>
                  <ProgressBar {...progress} done={earned} label={earned ? "You've earned this. It's yours on Eid" : progress.label} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <EidLinkCard eid={rewards.eid} />
      <WallLinkCard />
    </PageTransition>
  );
}

async function LeaderRewards({ squad, rewards }: { squad: MySquad; rewards: SquadRewards }) {
  const [pending, members] = await Promise.all([
    db.pledge.count({ where: { squadId: squad.id, status: "PENDING_APPROVAL" } }),
    db.squadMember.findMany({ where: { squadId: squad.id, isLeader: false }, select: { user: { select: { id: true, name: true, avatarSeed: true } } } }),
  ]);
  const byId = new Map(members.map((m) => [m.user.id, m.user]));
  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Rewards" subtitle={squad.name} />
      {pending > 0 && (
        <Link
          href="/squad/leader"
          className="glass flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 font-semibold shadow-[0_0_0_1px_rgb(250_204_21/0.35)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
        >
          <ClipboardCheck className="size-5 text-gold" aria-hidden />
          <span className="flex-1">
            {pending} {pending === 1 ? "gift" : "gifts"} to approve
          </span>
          <span className="text-sm text-emerald">Open</span>
        </Link>
      )}
      <section className="space-y-3" aria-labelledby="squad-rewards">
        <SectionTitle id="squad-rewards">Backing your squad</SectionTitle>
        {rewards.pledges.length === 0 ? (
          <EmptyState icon={<HandHeart />} title="No gifts yet" body="Share your squad code with supporters: elders, families and local halal businesses. Their gifts come to you to approve." />
        ) : (
          <ul className="space-y-3" data-testid="leader-rewards">
            {rewards.pledges.map((p) => {
              const earners = p.earners.map((id) => byId.get(id)).filter((u) => !!u);
              const eligible = p.recipientUserId ? 1 : members.length;
              return (
                <li key={p.id} className="glass space-y-3 rounded-3xl p-4">
                  <div className="flex items-start gap-3">
                    <KindBadge kind={p.kind} />
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-base leading-snug font-bold">{p.description}</p>
                      <p className="text-base text-muted-foreground">
                        {p.giver.businessName ?? p.giver.name}
                        {p.anonymous && " · anonymous to the squad"}
                        {p.recipientUserId && byId.get(p.recipientUserId) ? ` · for ${byId.get(p.recipientUserId)!.name.split(" ")[0]}` : ""}
                      </p>
                    </div>
                    <StatusChip status={p.status} />
                  </div>
                  <p data-small-label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{triggerLabel(p)}</p>
                  <ProgressBar current={earners.length} target={eligible} done={earners.length > 0} label={`${earners.length} of ${eligible} earned`} />
                  {earners.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Earned by">
                      {earners.map((u) => (
                        <li key={u.id} className="inline-flex items-center gap-1.5 rounded-full bg-background/50 py-0.5 pr-2.5 pl-0.5 text-xs font-semibold">
                          <Avatar seed={u.avatarSeed} name="" size="xs" />
                          {u.name.split(" ")[0]}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <EidLinkCard eid={rewards.eid} />
      <WallLinkCard />
    </PageTransition>
  );
}

/** Supporters (and Partner and Parent accounts): their gifts with squad names and headcounts only. */
async function GiverRewards({ user, partnerRole }: { user: CurrentUser; partnerRole: boolean }) {
  const pledges = await db.pledge.findMany({
    where: { giverId: user.id },
    orderBy: { createdAt: "desc" },
    include: { squad: { include: { challenges: true, _count: { select: { members: { where: { isLeader: false } } } } } } },
  });
  const squads = new Map(pledges.map((p) => [p.squadId, p.squad]));
  const loaded = new Map<string, SquadRewards>();
  await Promise.all([...squads.values()].map(async (s) => loaded.set(s.id, await loadSquadRewards(s))));
  const views = pledges.map((p) => {
    const live = loaded.get(p.squadId)?.pledges.find((x) => x.id === p.id);
    return giverPledgeView(p, p.squad.name, { earned: live?.earners.length ?? 0, eligible: p.squad._count.members });
  });
  const firstSquad = pledges[0]?.squad;
  const eid = firstSquad ? eidInfo(firstSquad.challenges, dateKeyIn(firstSquad.timezone)) : null;
  const partner = partnerRole && user.activeRole === "PARTNER";

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        title={partner ? "Sponsor a squad" : "Back the youth"}
        subtitle={partner ? "Iftar or suhoor for a squad" : "Give Eidi, an iftar or a suhoor"}
      />
      <Link
        href="/rewards/new"
        className="flex h-14 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-gold-fill to-amber-500 text-lg font-bold text-midnight shadow-[0_14px_36px_-14px_rgb(250_204_21/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
      >
        <Plus className="size-5" strokeWidth={3} aria-hidden />
        Offer a gift
      </Link>
      <p className="glass flex items-start gap-2 rounded-2xl px-4 py-3 text-base text-muted-foreground">
        <UsersRound className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        You&apos;ll only ever see the squad&apos;s name and headcounts. The leader hands rewards out, no money moves in the app.
      </p>

      <section className="space-y-3" aria-labelledby="yours">
        <SectionTitle id="yours">Your gifts</SectionTitle>
        {views.length === 0 ? (
          <EmptyState icon={<HandHeart />} title="No gifts yet" body="£10 Eidi on Eid, or suhoor for a squad night. Small things keep the youth coming." />
        ) : (
          <ul className="space-y-3" data-testid="giver-pledges">
            {views.map((v) => (
              <li key={v.id} className="glass space-y-3 rounded-3xl p-4" data-testid="giver-pledge">
                <div className="flex items-start gap-3">
                  <KindBadge kind={v.kind} />
                  <div className="min-w-0 flex-1">
                    <p className="font-heading text-base leading-snug font-bold">{v.description}</p>
                    <p className="text-base text-muted-foreground">
                      {v.squadName}
                      {v.anonymous && " · you're anonymous"}
                    </p>
                  </div>
                  <StatusChip status={v.status} />
                </div>
                <p data-small-label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{v.trigger}</p>
                {v.status === "APPROVED" || v.status === "GIVEN" ? (
                  <ProgressBar current={v.earned} target={v.eligible} done={v.earned > 0} label={`${v.earned} of ${v.eligible} earned this`} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <EidLinkCard eid={eid} />
      <WallLinkCard />
    </PageTransition>
  );
}
