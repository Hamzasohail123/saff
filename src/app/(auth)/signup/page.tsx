import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { PageTransition } from "@/components/saff/page-transition";
import { SkeletonCard } from "@/components/saff/skeletons";
import { loadFeatures } from "@/lib/features";
import { BrandMark } from "../auth-ui";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

async function SignupBody({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const [sp, f] = await Promise.all([searchParams, loadFeatures()]);
  const raw = sp.next;
  const next = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/home";
  return <SignupForm next={next} parentRole={f.parentRole} partnerRole={f.partnerRole} />;
}

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AppShell tabBar={false}>
      <PageTransition>
        <BrandMark title="Save your spot" subtitle="One account for your squad and Eid rewards." />
        <Suspense fallback={<SkeletonCard lines={5} />}>
          <SignupBody searchParams={searchParams} />
        </Suspense>
      </PageTransition>
    </AppShell>
  );
}
