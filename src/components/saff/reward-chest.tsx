import Link from "next/link";
import { cn } from "@/lib/utils";

export interface RewardChestProps {
  count: number;
  href?: string;
  className?: string;
}

/** A gift box that shakes every few seconds while rewards are waiting. */
export function RewardChest({ count, href, className }: RewardChestProps) {
  const waiting = count > 0;
  const label = waiting ? `🎁 ${count} ${count === 1 ? "reward" : "rewards"} waiting` : "No rewards yet. Keep showing up";

  const body = (
    <>
      <svg
        viewBox="0 0 64 64"
        width="64"
        height="64"
        aria-hidden
        className={cn("shrink-0 origin-bottom", waiting && "animate-shake")}
      >
        {waiting && <circle cx="32" cy="36" r="30" fill="#FACC15" opacity="0.18" />}
        <rect x="10" y="28" width="44" height="28" rx="4" fill="#059669" />
        <rect x="6" y="19" width="52" height="11" rx="3" fill="#10B981" />
        <rect x="28" y="19" width="8" height="37" fill="#FACC15" />
        <path d="M32 19c-4-9-15-11-15-4 0 4 7 5 15 4zM32 19c4-9 15-11 15-4 0 4-7 5-15 4z" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.2" />
        <rect x="10" y="30" width="44" height="3" fill="#047857" opacity="0.6" />
      </svg>
      <div className="min-w-0">
        <p className={cn("font-heading text-base font-bold", waiting ? "text-foreground" : "text-muted-foreground")}>{label}</p>
        {waiting && <p data-small-label className="text-xs text-muted-foreground">From your squad&apos;s supporters</p>}
      </div>
      {waiting && (
        <span className="ml-auto grid size-7 shrink-0 place-items-center rounded-full bg-gold-fill text-xs font-bold text-midnight tabular-nums">
          {count}
        </span>
      )}
    </>
  );

  const classes = cn("glass flex items-center gap-4 rounded-3xl p-4", waiting && "ring-1 ring-gold/40", className);
  return href ? (
    <Link href={href} className={cn(classes, "min-h-12 transition-transform active:scale-[0.98]")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
