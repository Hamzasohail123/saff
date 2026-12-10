import { BadgeCheck, MapPin, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { Avatar } from "@/components/saff/avatar";
import { CodeEntry } from "@/components/saff/code-entry";
import { DemoBanner } from "@/components/saff/demo-banner";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { SkeletonCard } from "@/components/saff/skeletons";
import { getCurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { loadFeatures } from "@/lib/features";
import { isInviteCode, normalizeInviteCode } from "@/lib/invite-code";
import { mapsLink } from "@/lib/squad-options";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join a squad" };

const PREVIEW_SPOTS = 7;

async function JoinBody({ params }: { params: PageProps<"/join/[code]">["params"] }) {
  const code = normalizeInviteCode((await params).code);
  const [user, f, squad] = await Promise.all([
    getCurrentUser(),
    loadFeatures(),
    isInviteCode(code)
      ? db.squad.findUnique({
          where: { inviteCode: code },
          include: {
            leader: { select: { name: true, masjidApproved: true } },
            members: { select: { userId: true, user: { select: { avatarSeed: true } } }, orderBy: { joinedAt: "asc" }, take: 40 },
            _count: { select: { members: true } },
          },
        })
      : null,
  ]);

  if (!squad) {
    return (
      <div className="space-y-4">
        <EmptyState icon={<SearchX />} title="That code doesn't match a squad" body="Check it with whoever sent it. Codes are 6 letters and numbers." />
        <GlassCard>
          <CodeEntry label="Try another code" />
        </GlassCard>
      </div>
    );
  }

  const already = user ? squad.members.some((m) => m.userId === user.id) : false;
  const next = `/join/${squad.inviteCode}`;
  const count = squad._count.members;
  const spots = squad.members.slice(0, PREVIEW_SPOTS);

  return (
    <div className="space-y-4">
      {user?.isDemo && <DemoBanner />}
      <header className="space-y-1 pt-6 pb-2 text-center text-sky-ink">
        <span lang="ar" aria-hidden data-logo className="block font-arabic text-5xl leading-none font-bold text-sky-accent light:text-gold drop-shadow-[0_4px_24px_var(--sky-accent)]">
          صف
        </span>
        <p data-small-label className="text-xs font-bold tracking-[0.14em] text-sky-ink-muted uppercase">You&apos;re invited to</p>
        <h1 className="font-heading text-[28px] leading-tight font-extrabold">{squad.name}</h1>
        <p className="text-base text-sky-ink-muted">
          {squad.masjidName} · {squad.city}
        </p>
      </header>

      <GlassCard tone="sky" className="space-y-4">
        {/* Logged-out visitors only see faces, never names */}
        <ul aria-label={`${count} in the squad`} className="flex justify-center -space-x-2.5">
          {spots.map((m, i) => (
            <li key={i}>
              <Avatar seed={m.user.avatarSeed} name="" size="md" className="ring-2 ring-background" />
            </li>
          ))}
          {count > spots.length && (
            <li className="grid size-12 place-items-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground ring-2 ring-background">
              +{count - spots.length}
            </li>
          )}
        </ul>
        <p className="text-center font-heading text-lg font-bold" data-testid="member-count">
          {count} in the squad
        </p>
        {user && (
          <div className="space-y-2 border-t border-border pt-4 text-base">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-muted-foreground">Led by</span>
              <span className="font-semibold">{squad.leader.name}</span>
              {squad.leader.masjidApproved && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald/12 whitespace-nowrap px-2 py-0.5 text-xs font-semibold text-emerald">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  Masjid-approved
                </span>
              )}
            </p>
            <a
              href={mapsLink(squad.meetPoint, squad.city)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 font-semibold text-emerald underline-offset-4 hover:underline"
            >
              <MapPin className="size-4" aria-hidden />
              Meet at {squad.meetPoint}
            </a>
          </div>
        )}
      </GlassCard>

      {!user ? (
        <div className="space-y-3">
          <Link
            href={`/signup?next=${encodeURIComponent(next)}`}
            className="flex h-13 w-full items-center justify-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            Sign up to join
          </Link>
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            className="glass flex h-12 w-full items-center justify-center rounded-full text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            I already have an account
          </Link>
          {f.parentRole && <p className="px-4 text-center text-base text-muted-foreground">Under 13? A parent adds you from their account.</p>}
        </div>
      ) : already ? (
        <GlassCard className="space-y-3 text-center">
          <p className="font-heading text-lg font-bold">You&apos;re already in this squad</p>
          <Link href="/home" className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald px-6 font-semibold text-primary-foreground">
            Go to Home
          </Link>
        </GlassCard>
      ) : (
        <JoinForm code={squad.inviteCode} ageBand={user.ageBand} squadName={squad.name} parentRole={f.parentRole} />
      )}
    </div>
  );
}

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <AppShell tabBar={false}>
      <PageTransition>
        <Suspense
          fallback={
            <div className="space-y-4 pt-8">
              <SkeletonCard lines={3} />
              <SkeletonCard lines={1} />
            </div>
          }
        >
          <JoinBody params={params} />
        </Suspense>
      </PageTransition>
    </AppShell>
  );
}
