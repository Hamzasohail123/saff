import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BottomTabBar } from "./bottom-tab-bar";
import { DemoBanner } from "./demo-banner";
import { SkyBackground } from "./sky-background";

export interface AppShellProps {
  children: ReactNode;
  /** Show the gold "Demo data" banner (any isDemo user). */
  demo?: boolean;
  /** Bottom tab bar; off for auth, onboarding and full-screen flows. */
  tabBar?: boolean;
  /** Forwarded to BottomTabBar (gallery only). */
  activeHref?: string;
  rewardsBadge?: boolean;
  className?: string;
}

/** Mobile frame: sky behind, centred 430px column, safe-area padding, tab bar. */
export function AppShell({ children, demo = false, tabBar = true, activeHref, rewardsBadge, className }: AppShellProps) {
  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      <SkyBackground />
      {/* The one <main> landmark for every screen */}
      <main
        className={cn(
          "mx-auto w-full max-w-[430px] px-4 pt-[max(env(safe-area-inset-top),16px)]",
          tabBar ? "pb-[calc(max(env(safe-area-inset-bottom),10px)+108px)]" : "pb-[max(env(safe-area-inset-bottom),24px)]",
          className,
        )}
      >
        {demo && <DemoBanner className="mb-4" />}
        {children}
      </main>
      {tabBar && <BottomTabBar activeHref={activeHref} rewardsBadge={rewardsBadge} />}
    </div>
  );
}
