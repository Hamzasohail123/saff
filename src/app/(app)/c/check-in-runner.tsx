"use client";

import { Clock3, Home, ScanLine, ShieldAlert, TimerOff, Trophy, UserX } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Celebration } from "@/components/saff/celebration";
import { GlassCard } from "@/components/saff/glass-card";
import { NiyyahLine } from "@/components/saff/niyyah-line";
import { SaffRow } from "@/components/saff/saff-row";
import { SkeletonBlock, SkeletonCard } from "@/components/saff/skeletons";
import { checkIn, type CheckInFailure, type CheckInResult } from "@/server/actions/checkin";

// One request per token, even when React runs the effect twice in development
const inflight = new Map<string, Promise<CheckInResult>>();

const OFFLINE: CheckInResult = {
  ok: false,
  reason: "malformed",
  title: "Couldn't reach Saff",
  body: "Check your connection, then scan the code again.",
};

/** Runs the check-in Server Action once the page is on screen (the GET never writes). */
export function CheckInRunner({ token }: { token: string }) {
  const [result, setResult] = useState<CheckInResult | null>(null);

  useEffect(() => {
    let alive = true;
    let pending = inflight.get(token);
    if (!pending) {
      pending = checkIn(token);
      inflight.set(token, pending);
    }
    pending
      .then((r) => {
        if (!alive) return;
        if (r.ok && !r.already) navigator.vibrate?.([30, 40, 30]);
        setResult(r);
      })
      .catch(() => alive && setResult(OFFLINE));
    return () => {
      alive = false;
    };
  }, [token]);

  if (!result) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p role="status" className="pt-2 text-center font-heading text-xl font-bold text-sky-ink">
          Checking you in…
        </p>
        <div className="glass grid h-64 place-items-center rounded-3xl">
          <SkeletonBlock className="size-24 rounded-full" />
        </div>
        <SkeletonCard lines={2} />
      </div>
    );
  }

  if (!result.ok) return <Failure result={result} />;

  return (
    <div className="space-y-5" data-testid="checkin-success">
      <Celebration
        open
        inline
        points={result.points}
        prayer={result.prayer}
        headline={result.already ? `Already in the row for ${result.prayer} ✓` : undefined}
        subline={result.already ? "You checked in earlier. Nothing more to do." : `${result.squadName} · back in the row 💪`}
      />
      <GlassCard className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-base font-bold">{result.prayer} row</h2>
          <p data-small-label className="text-sm font-semibold text-muted-foreground tabular-nums">
            {result.row.length}/{result.capacity}
          </p>
        </div>
        <SaffRow members={result.row} capacity={Math.min(result.capacity, 10)} />
      </GlassCard>
      <GlassCard tone="gold">
        <NiyyahLine arabic={result.niyyah.arabic} english={result.niyyah.english} source={result.niyyah.source} />
      </GlassCard>
      <div className="grid grid-cols-2 gap-3">
        <ActionLink href="/home" icon={<Home className="size-4" aria-hidden />} primary>
          Home
        </ActionLink>
        <ActionLink href="/squad?tab=leaderboard" icon={<Trophy className="size-4" aria-hidden />}>
          Leaderboard
        </ActionLink>
      </div>
    </div>
  );
}

const ICONS: Record<CheckInFailure, ReactNode> = {
  forged: <ShieldAlert />,
  malformed: <ShieldAlert />,
  expired: <TimerOff />,
  "not-open": <Clock3 />,
  closed: <Clock3 />,
  "not-member": <UserX />,
  removed: <UserX />,
  leader: <ScanLine />,
};

function Failure({ result }: { result: Extract<CheckInResult, { ok: false }> }) {
  const warn = result.reason === "forged" || result.reason === "malformed";
  return (
    <div className="space-y-4 pt-4" data-testid="checkin-failure" data-reason={result.reason}>
      <GlassCard className="flex flex-col items-center gap-3 px-6 py-8 text-center">
        <div
          className={
            warn
              ? "grid size-16 place-items-center rounded-2xl bg-destructive/12 text-destructive [&_svg]:size-8"
              : "grid size-16 place-items-center rounded-2xl bg-gold/15 text-gold [&_svg]:size-8"
          }
          aria-hidden
        >
          {ICONS[result.reason]}
        </div>
        <h1 role="alert" className="font-heading text-xl font-bold text-balance">
          {result.title}
        </h1>
        <p className="max-w-xs text-base leading-relaxed text-muted-foreground">{result.body}</p>
      </GlassCard>
      <div className="grid grid-cols-2 gap-3">
        <ActionLink href="/checkin" icon={<ScanLine className="size-4" aria-hidden />} primary>
          Check-in
        </ActionLink>
        <ActionLink href="/home" icon={<Home className="size-4" aria-hidden />}>
          Home
        </ActionLink>
      </div>
    </div>
  );
}

function ActionLink({ href, icon, children, primary = false }: { href: string; icon: ReactNode; children: ReactNode; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep px-4 font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          : "glass inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
      }
    >
      {icon}
      {children}
    </Link>
  );
}
