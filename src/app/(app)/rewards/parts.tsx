import type { PledgeKind, PledgeStatus } from "@prisma/client";
import { ChevronRight, HeartHandshake } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Crescent } from "@/components/saff/celebration";
import { KIND_LABELS } from "@/lib/rewards";
import type { EidInfo } from "@/lib/rewards-data";
import { cn } from "@/lib/utils";

export function KindBadge({ kind, className }: { kind: PledgeKind; className?: string }) {
  return (
    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl bg-gold/15 text-2xl", className)} aria-hidden>
      {KIND_LABELS[kind].emoji}
    </span>
  );
}

export function ProgressBar({ current, target, done, label }: { current: number; target: number; done: boolean; label: string }) {
  const pct = target > 0 ? Math.round((Math.min(current, target) / target) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(current, target)}
        className="h-2.5 overflow-hidden rounded-full bg-foreground/10"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none",
            done ? "bg-gradient-to-r from-gold-fill to-amber-400" : "bg-gradient-to-r from-emerald-deep to-emerald-400",
          )}
          style={{ width: `${Math.max(pct, current > 0 ? 6 : 0)}%` }}
        />
      </div>
      <p className="text-xs font-semibold text-muted-foreground tabular-nums">{label}</p>
    </div>
  );
}

const STATUS: Record<PledgeStatus, { label: string; className: string }> = {
  PENDING_APPROVAL: { label: "Waiting for the leader", className: "bg-foreground/8 text-muted-foreground" },
  APPROVED: { label: "Approved", className: "bg-emerald/12 text-emerald" },
  GIVEN: { label: "Given 🤲", className: "bg-gold/15 text-gold light:bg-gold-fill light:text-midnight" },
  REJECTED: { label: "Not this time", className: "bg-foreground/8 text-muted-foreground" },
};

export function StatusChip({ status }: { status: PledgeStatus }) {
  const s = STATUS[status];
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap", s.className)}>{s.label}</span>;
}

export function Chip({ children, tone = "emerald" }: { children: ReactNode; tone?: "emerald" | "gold" | "muted" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap",
        tone === "emerald" && "bg-emerald/12 text-emerald",
        tone === "gold" && "bg-gold/15 text-gold light:bg-gold-fill light:text-midnight",
        tone === "muted" && "bg-foreground/8 text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** Crescent + Eid countdown, linking to the Eid Day screen. */
export function EidLinkCard({ eid }: { eid: EidInfo | null }) {
  const days = eid?.daysLeft ?? null;
  return (
    <Link
      href="/rewards/eid"
      className="glass flex min-h-20 items-center gap-4 rounded-3xl p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
      data-testid="eid-link"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold/15" aria-hidden>
        <Crescent size={30} color="#FACC15" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-base font-bold">{eid?.isEid ? "Eid Mubarak! 🌙" : "Eid Day"}</span>
        <span className="block text-sm text-muted-foreground">
          {eid?.isEid ? "Rewards, certificates and thank-yous" : days !== null ? `${days} ${days === 1 ? "day" : "days"} to go · rewards and certificates` : "Rewards and certificates"}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export function WallLinkCard() {
  return (
    <Link
      href="/wall"
      className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald/12 text-emerald" aria-hidden>
        <HeartHandshake className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-base font-bold">Thank-you wall</span>
        <span className="block text-sm text-muted-foreground">The elders and sponsors backing the row</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    // Glass pill: on a short page this heading lands on the horizon band of the sky
    <h2 id={id} className="glass w-fit rounded-full px-3.5 py-1 font-heading text-lg font-bold text-foreground">
      {children}
    </h2>
  );
}
