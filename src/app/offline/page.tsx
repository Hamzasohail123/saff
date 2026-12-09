import { WifiOff } from "lucide-react";
import type { Metadata } from "next";
import { AppShell } from "@/components/saff/app-shell";
import { EmptyState } from "@/components/saff/empty-state";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <AppShell tabBar={false}>
      <div className="flex min-h-[80svh] flex-col items-center justify-center gap-6">
        <span lang="ar" data-logo className="font-arabic text-6xl font-bold text-sky-accent">
          صف
        </span>
        <EmptyState
          icon={<WifiOff />}
          title="You're offline"
          body="No signal right now. Your squad's still in the row. Reconnect and we'll catch you up."
          action={
            <a
              href="/home"
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </a>
          }
        />
      </div>
    </AppShell>
  );
}
