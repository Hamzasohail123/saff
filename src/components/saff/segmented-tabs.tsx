"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedTab {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

/**
 * Glass segmented control with accessible tabs. The chosen tab is mirrored into
 * `?tab=` (without navigation) so a reload or the 5 s refresh keeps it.
 */
export function SegmentedTabs({
  tabs,
  defaultValue,
  label,
  className,
}: {
  tabs: SegmentedTab[];
  defaultValue?: string;
  label: string;
  className?: string;
}) {
  const initial = tabs.some((t) => t.value === defaultValue) ? defaultValue : tabs[0]?.value;
  return (
    <Tabs.Root
      defaultValue={initial}
      onValueChange={(value) => {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", String(value));
        window.history.replaceState(window.history.state, "", url);
      }}
      className={cn("space-y-4", className)}
    >
      <Tabs.List aria-label={label} className="glass relative flex rounded-full p-1">
        {tabs.map((t) => (
          <Tabs.Tab
            key={t.value}
            value={t.value}
            className="relative z-10 flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-active:text-midnight"
          >
            {t.label}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute top-1 left-0 z-0 h-[calc(100%-8px)] w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep shadow-[0_8px_24px_-10px_rgb(16_185_129/0.9)] transition-[translate,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" />
      </Tabs.List>
      {tabs.map((t) => (
        <Tabs.Panel key={t.value} value={t.value} className="outline-none">
          {t.content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
