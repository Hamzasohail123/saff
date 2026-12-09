import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { DemoBanner } from "@/components/saff/demo-banner";
import { SkeletonCard, SkeletonList } from "@/components/saff/skeletons";
import { getCurrentUser } from "@/lib/auth/current-user";

async function DemoGate() {
  const user = await getCurrentUser();
  return user?.isDemo ? <DemoBanner className="mb-4" /> : null;
}

/** Tabbed screens: sky, demo banner for demo accounts, bottom tab bar. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <DemoGate />
      </Suspense>
      <Suspense
        fallback={
          <div className="space-y-4 pt-2">
            <SkeletonCard lines={2} />
            <SkeletonList rows={3} />
          </div>
        }
      >
        {children}
      </Suspense>
    </AppShell>
  );
}
