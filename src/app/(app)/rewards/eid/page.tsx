import { Check, FlaskConical, Gift, HandHeart, PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/saff/avatar";
import { Crescent } from "@/components/saff/celebration";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser, type CurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { giverDisplayName, giverPledgeView, KIND_LABELS, shortDate } from "@/lib/rewards";
import { loadSquadRewards, rewardsFor, type EidInfo, type SquadRewards } from "@/lib/rewards-data";
import { connectedSquadIds, getMySquad } from "@/lib/squads";
import { cn } from "@/lib/utils";
import { PageHeader } from "../../squad/page-header";
import { GivenButton, HandOverButton } from "../controls";
import { Chip, KindBadge, SectionTitle } from "../parts";
import { Certificate } from "./eid-controls";

export const metadata: Metadata = { title: "Eid Day" };

export default async function EidPage({ searchParams }: PageProps<"/rewards/eid">) {
  const [user, sp, f] = await Promise.all([requireUser(), searchParams, loadFeatures()]);
  // The preview is a view-only demo aid; loadSquadRewards also ignores it outside demo squads
  const preview = user.isDemo && sp.preview === "1";

  let body: ReactNode;
  let eid: EidInfo | null = null;
  let isEid = false;

  if (user.activeRole === "MEMBER" || user.activeRole === "LEADER") {
    const squad = await getMySquad(user);
    if (!squad) {
      body = <EmptyState icon={<Gift />} title="Join a squad first" body="Eid rewards and certificates come from your squad." />;
    } else {
      const rewards = await loadSquadRewards(squad, { preview });
      ({ eid, isEid } = rewards);
      const leading = user.activeRole === "LEADER" && squad.leaderId === user.id;
      body = isEid ? leading ? <LeaderEid squadId={squad.id} rewards={rewards} /> : <MemberEid user={user} rewards={rewards} /> : <BeforeEid eid={eid} />;
    }
  } else {
    const ids = await connectedSquadIds(user);
    const squads = await db.squad.findMany({ where: { id: { in: ids } }, include: { challenges: true } });
    const loaded = await Promise.all(squads.map(async (s) => ({ squad: s, rewards: await loadSquadRewards(s, { preview }) })));
    eid = loaded.map((l) => l.rewards.eid).find((e) => !!e) ?? null;
    isEid = loaded.some((l) => l.rewards.isEid);
    if (!isEid) body = <BeforeEid eid={eid} />;
    else
      body = (
        <div className="space-y-6">
          {f.parentRole && user.activeRole === "PARENT" && <ParentEid user={user} />}
          <GiverEid user={user} loaded={loaded} />
        </div>
      );
  }

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        title={isEid ? "Eid Mubarak! 🌙" : "Eid Day"}
        subtitle={isEid ? (preview ? "Demo preview of Eid Day" : "Rewards, certificates and thank-yous") : "Rewards are handed out on Eid"}
        back={{ href: "/rewards", label: "Rewards" }}
      />
      {user.isDemo && (
        <Link
          href={preview ? "/rewards/eid" : "/rewards/eid?preview=1"}
          role="switch"
          aria-checked={preview}
          className="glass flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          data-testid="eid-preview"
        >
          <FlaskConical className="size-5 shrink-0 text-gold" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">Demo: Preview Eid Day</span>
            <span className="block text-sm text-muted-foreground">See the Eid screen today. Nothing real is handed out.</span>
          </span>
          <span
            aria-hidden
            className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", preview ? "bg-emerald" : "bg-foreground/15")}
          >
            <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none", preview ? "left-6" : "left-1")} />
          </span>
        </Link>
      )}
      {body}
    </PageTransition>
  );
}

function BeforeEid({ eid }: { eid: EidInfo | null }) {
  return (
    <div className="space-y-4">
      <GlassCard tone="gold" className="flex flex-col items-center gap-3 py-8 text-center" data-testid="eid-countdown">
        <span className="animate-glow grid size-24 place-items-center rounded-full bg-gold/12" aria-hidden>
          <Crescent size={56} color="#FACC15" />
        </span>
        {eid ? (
          <>
            <p className="font-heading text-[56px] leading-none font-extrabold text-gold tabular-nums">{eid.daysLeft}</p>
            <p className="font-heading text-lg font-bold">{eid.daysLeft === 1 ? "day" : "days"} to Eid</p>
            <p className="text-base text-muted-foreground">
              {shortDate(eid.date)} · after the {eid.title}
            </p>
          </>
        ) : (
          <p className="font-heading text-lg font-bold">No Eid on the calendar yet</p>
        )}
      </GlassCard>
      <GlassCard className="space-y-3">
        <h2 className="font-heading text-base font-bold">On Eid morning</h2>
        <ul className="space-y-2.5 text-base">
          {[
            ["🎁", "Your leader hands out the Eidi, meals and gifts you've earned"],
            ["📜", "You get a certificate signed off by your imam, ready to share"],
            ["🤲", "Elders and sponsors tap “Given” and land on the thank-you wall"],
          ].map(([icon, text]) => (
            <li key={text} className="flex gap-3">
              <span className="text-lg" aria-hidden>
                {icon}
              </span>
              <span className="text-muted-foreground">{text}</span>
            </li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}

function MemberEid({ user, rewards }: { user: CurrentUser; rewards: SquadRewards }) {
  const earned = rewardsFor(rewards, user.id).filter((p) => p.earners.includes(user.id));
  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-labelledby="earned">
        <SectionTitle id="earned">What you earned</SectionTitle>
        {earned.length === 0 ? (
          <EmptyState icon={<Gift />} title="Nothing this time" body="Every prayer in the row still counted. Next milestone's yours, in sha Allah." />
        ) : (
          <ul className="space-y-2.5" data-testid="eid-earned">
            {earned.map((p) => {
              const f = p.fulfilments.find((x) => x.userId === user.id);
              return (
                <li key={p.id} className="glass flex items-center gap-3 rounded-2xl p-3">
                  <KindBadge kind={p.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-semibold">{p.description}</span>
                    <span className="block text-xs text-muted-foreground">from {giverDisplayName(p)}</span>
                  </span>
                  {f?.handedOverAt ? <Chip tone="muted">Got it ✓</Chip> : <Chip tone="gold">Yours 🎉</Chip>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="space-y-3" aria-labelledby="cert">
        <SectionTitle id="cert">Your certificate</SectionTitle>
        <GlassCard>
          <Certificate userId={user.id} name={user.name} />
        </GlassCard>
      </section>
    </div>
  );
}

async function LeaderEid({ squadId, rewards }: { squadId: string; rewards: SquadRewards }) {
  const members = await db.squadMember.findMany({
    where: { squadId, isLeader: false },
    orderBy: { joinedAt: "asc" },
    select: { user: { select: { id: true, name: true, avatarSeed: true } } },
  });
  const rows = members
    .map((m) => ({
      user: m.user,
      items: rewards.pledges
        .filter((p) => p.earners.includes(m.user.id))
        .map((p) => ({ pledge: p, fulfilment: p.fulfilments.find((f) => f.userId === m.user.id) ?? null })),
    }))
    .sort((a, b) => b.items.length - a.items.length);
  return (
    <section className="space-y-3" aria-labelledby="handover">
      <SectionTitle id="handover">Hand out the rewards</SectionTitle>
      <ul className="space-y-3" data-testid="eid-handover">
        {rows.map(({ user, items }) => (
          <li key={user.id} className="glass space-y-2.5 rounded-3xl p-4">
            <div className="flex items-center gap-3">
              <Avatar seed={user.avatarSeed} name="" size="sm" />
              <span className="min-w-0 flex-1 truncate font-heading text-base font-bold">{user.name}</span>
              <a
                href={`/api/certificate/${user.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-emerald outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Certificate
              </a>
            </div>
            {items.length === 0 ? (
              <p className="text-base text-muted-foreground">No rewards earned this time. Give them a word of encouragement.</p>
            ) : (
              <ul className="space-y-2">
                {items.map(({ pledge, fulfilment }) => (
                  <li key={pledge.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-background/50 px-3 py-2">
                    <span className="text-xl" aria-hidden>
                      {KIND_LABELS[pledge.kind].emoji}
                    </span>
                    <span className="min-w-0 flex-1 basis-40 text-sm leading-snug font-semibold">{pledge.description}</span>
                    {fulfilment?.handedOverAt ? (
                      <Chip tone="muted">
                        <Check className="size-3.5" aria-hidden /> Handed over
                      </Chip>
                    ) : fulfilment ? (
                      <HandOverButton fulfilmentId={fulfilment.id} name={user.name} />
                    ) : (
                      <Chip tone="gold">On Eid</Chip>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Givers see their pledges with squad names and headcounts only, and tap Given. */
function GiverEid({ user, loaded }: { user: CurrentUser; loaded: { squad: { id: string; name: string }; rewards: SquadRewards }[] }) {
  const mine = loaded.flatMap(({ squad, rewards }) =>
    rewards.pledges
      .filter((p) => p.giverId === user.id)
      .map((p) => giverPledgeView(p, squad.name, { earned: p.earners.length, eligible: rewards.members.length })),
  );
  return (
    <section className="space-y-3" aria-labelledby="given">
      <SectionTitle id="given">Your pledges</SectionTitle>
      {mine.length === 0 ? (
        <EmptyState icon={<HandHeart />} title="No approved pledges" body="Once a leader approves your pledge it shows up here on Eid." />
      ) : (
        <ul className="space-y-3" data-testid="giver-eid">
          {mine.map((v) => (
            <li key={v.id} className="glass space-y-3 rounded-3xl p-4" data-testid="giver-eid-pledge">
              <div className="flex items-start gap-3">
                <KindBadge kind={v.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-base leading-snug font-bold">{v.description}</span>
                  <span className="block text-sm text-muted-foreground">{v.squadName}</span>
                </span>
              </div>
              <p className="flex items-center gap-2 rounded-2xl bg-gold/10 px-3 py-2.5 text-base font-bold">
                <PartyPopper className="size-5 shrink-0 text-gold" aria-hidden />
                <span data-testid="giver-earned">
                  {v.earned} of {v.eligible} earned your {v.kind === "EIDI" ? "Eidi" : KIND_LABELS[v.kind].label.toLowerCase()}
                </span>
              </p>
              {v.status === "GIVEN" ? (
                <p className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-foreground/6 text-base font-bold text-muted-foreground">
                  <Check className="size-4" aria-hidden /> Given. JazakAllah khair
                </p>
              ) : (
                <GivenButton pledgeId={v.id} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A parent sees each child's certificate (the route lets guardians fetch it). */
async function ParentEid({ user }: { user: CurrentUser }) {
  const children = await db.user.findMany({
    where: { guardianId: user.id, memberships: { some: { isLeader: false } } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  if (children.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="kids">
      <SectionTitle id="kids">Your children&apos;s certificates</SectionTitle>
      {children.map((c) => (
        <GlassCard key={c.id} className="space-y-2">
          <p className="text-center font-heading text-base font-bold">{c.name}</p>
          <Certificate userId={c.id} name={c.name} />
        </GlassCard>
      ))}
    </section>
  );
}
