import { SkeletonBlock, SkeletonCard, SkeletonList } from "./skeletons";

/** Default loading.tsx body for tabbed screens: header, a card and a list. */
export function ScreenSkeleton() {
  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center gap-4">
        <SkeletonBlock className="size-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-3.5 w-1/4" />
          <SkeletonBlock className="h-6 w-1/2" />
        </div>
      </div>
      <SkeletonCard lines={2} />
      <SkeletonList rows={3} />
    </div>
  );
}
