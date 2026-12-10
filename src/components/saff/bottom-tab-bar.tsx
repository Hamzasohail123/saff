"use client";

import { Gift, House, ScanLine, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface Tab {
  href: string;
  label: string;
  icon: LucideIcon;
}

const LEFT: Tab[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/squad", label: "Squad", icon: UsersRound },
];
const RIGHT: Tab[] = [
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/me", label: "Me", icon: UserRound },
];
const CHECKIN = "/checkin";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface BottomTabBarProps {
  /** Override the active tab (used by the /design gallery). */
  activeHref?: string;
  /** Red dot on Rewards when something is waiting. */
  rewardsBadge?: boolean;
}

/** Home · Squad · Check-in (centre FAB) · Rewards · Me */
export function BottomTabBar({ activeHref, rewardsBadge = false }: BottomTabBarProps) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;

  const renderTab = (tab: Tab) => {
    const active = isActive(current, tab.href);
    const Icon = tab.icon;
    return (
      <Link
        key={tab.href}
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-xs font-semibold transition-colors",
          active ? "text-emerald" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <span className="relative">
          <Icon className="size-6" strokeWidth={active ? 2.4 : 2} aria-hidden />
          {tab.href === "/rewards" && rewardsBadge && (
            <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-gold-fill ring-2 ring-background" aria-hidden />
          )}
        </span>
        {tab.label}
        {active && <span className="absolute -top-px h-0.5 w-6 rounded-full bg-emerald" aria-hidden />}
      </Link>
    );
  };

  const checkinActive = isActive(current, CHECKIN);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] px-3 pb-[max(env(safe-area-inset-bottom),10px)]"
    >
      <div className="glass relative flex items-end rounded-[28px] px-2 pt-2 pb-1.5">
        {LEFT.map(renderTab)}
        <div className="flex flex-1 justify-center">
          <Link
            href={CHECKIN}
            aria-current={checkinActive ? "page" : undefined}
            className="group -mt-9 flex min-w-12 flex-col items-center gap-1 text-xs font-semibold text-foreground"
          >
            <span
              className={cn(
                "grid size-16 place-items-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-midnight ring-4 ring-background animate-glow transition-transform group-active:scale-95",
                checkinActive && "from-emerald-300",
              )}
            >
              <ScanLine className="size-7" strokeWidth={2.4} aria-hidden />
            </span>
            <span className={checkinActive ? "text-emerald" : undefined}>Check-in</span>
          </Link>
        </div>
        {RIGHT.map(renderTab)}
      </div>
    </nav>
  );
}
