import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { PageTransition } from "@/components/saff/page-transition";
import { SkeletonCard } from "@/components/saff/skeletons";
import { DEMO_ACCOUNTS, demoRoles, isDemoMode } from "@/lib/demo";
import { loadFeatures } from "@/lib/features";
import { ROLE_LABELS } from "@/lib/roles";
import { BrandMark } from "../auth-ui";
import { DemoSwitcher } from "./demo-switcher";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

async function LoginBody({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const raw = (await searchParams).next;
  const next = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/home";
  // Read at request time so DEMO_MODE can be switched off without a rebuild
  const demo = isDemoMode();
  const f = await loadFeatures();
  const options = demoRoles(f).map((role) => ({
    role,
    label: DEMO_ACCOUNTS[role].label,
    sub: ROLE_LABELS[role].sub,
    who: DEMO_ACCOUNTS[role].who,
  }));
  return (
    <div className="space-y-6">
      <LoginForm next={next} />
      {demo && <DemoSwitcher options={options} next={next} />}
    </div>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AppShell tabBar={false}>
      <PageTransition>
        <BrandMark title="Back in the row" subtitle="Log in to see who's heading to the masjid." />
        <Suspense
          fallback={
            <div className="space-y-6">
              <SkeletonCard lines={3} />
              <SkeletonCard lines={1} />
            </div>
          }
        >
          <LoginBody searchParams={searchParams} />
        </Suspense>
      </PageTransition>
    </AppShell>
  );
}
