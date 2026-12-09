import { cn } from "@/lib/utils";

/** Skeleton block with a soft shimmer. Saff never uses spinners. */
export function SkeletonBlock({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-shimmer animate-shimmer rounded-xl", className)} />;
}

export function SkeletonCard({ className, lines = 2 }: { className?: string; lines?: number }) {
  return (
    <div role="status" aria-label="Loading" className={cn("glass space-y-4 rounded-3xl p-5", className)}>
      <div className="flex items-center gap-3">
        <SkeletonBlock className="size-12 rounded-full" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-4 w-2/3" />
          <SkeletonBlock className="h-3 w-1/3" />
        </div>
      </div>
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonBlock key={i} className={cn("h-3", i === lines - 1 ? "w-4/5" : "w-full")} />
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={cn("glass divide-y divide-border rounded-3xl", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <SkeletonBlock className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-1/2" />
            <SkeletonBlock className="h-3 w-1/4" />
          </div>
          <SkeletonBlock className="h-6 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}
