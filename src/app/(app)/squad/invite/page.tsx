import { Plus, Settings, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { getLedSquad } from "@/lib/squads";
import { PageHeader } from "../page-header";
import { CopyCode, ShareRow } from "./invite-actions";

export const metadata: Metadata = { title: "Invite the squad" };

function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
}

export default async function InvitePage({ searchParams }: PageProps<"/squad/invite">) {
  const user = await requireUser("LEADER");
  const [squad, sp] = await Promise.all([getLedSquad(user.id), searchParams]);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Invite the squad" back={{ href: "/home", label: "Home" }} />
        <EmptyState
          icon={<UsersRound />}
          title="Start a squad first"
          body="Once it's set up you'll get a code and a link to drop in the group chat."
          action={
            <Link href="/squad/new" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald px-5 font-semibold text-primary-foreground">
              <Plus className="size-4" aria-hidden />
              Start a squad
            </Link>
          }
        />
      </PageTransition>
    );
  }

  const link = `${appUrl()}/join/${squad.inviteCode}`;
  const message = `Salaam! Join ${squad.name} on Saff 🌙 We head to ${squad.masjidName} together for jama'ah. Tap to join: ${link} (code ${squad.inviteCode})`;
  const fresh = sp.new === "1";
  const others = squad._count.members - 1;

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        title={fresh ? "Your squad is live 🌙" : "Invite the squad"}
        subtitle={fresh ? "Now get the boys in. Drop this in the group chat." : squad.name}
        back={{ href: "/home", label: "Home" }}
      />

      <GlassCard tone="emerald" className="space-y-5">
        <div className="space-y-1 text-center">
          <p data-small-label className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">Invite code</p>
          <p className="font-heading text-lg font-bold">{squad.name}</p>
          <p className="text-base text-muted-foreground">
            {squad.masjidName} · {squad.city}
          </p>
        </div>
        <CopyCode code={squad.inviteCode} />
        <ShareRow link={link} message={message} />
        <p data-small-label className="text-center text-xs break-all text-muted-foreground">{link}</p>
      </GlassCard>

      <GlassCard className="space-y-2 text-sm">
        <p className="font-heading text-base font-bold">
          {others > 0 ? `${others} already in the squad` : "Nobody's joined yet"}
        </p>
        <ul className="space-y-1.5 text-muted-foreground">
          <li>13–17s confirm their parent or guardian knows when they join.</li>
          <li>Under 13s are added by a parent from their own account.</li>
          <li>No chat, no DMs. Everyone just sees who&apos;s heading to the masjid.</li>
        </ul>
      </GlassCard>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/home"
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep px-4 font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          Go to Home
        </Link>
        <Link
          href="/squad/settings"
          className="glass inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          <Settings className="size-4" aria-hidden />
          Settings
        </Link>
      </div>
    </PageTransition>
  );
}
