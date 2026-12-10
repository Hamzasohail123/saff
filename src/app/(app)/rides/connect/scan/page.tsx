import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures, ridesOn } from "@/lib/features";
import { ScanRunner } from "./scan-runner";

export const metadata: Metadata = { title: "Connecting" };

/** Camera scans of another parent's code land here. The GET never writes (same rule as /c). */
export default async function ParentScanPage({ searchParams }: PageProps<"/rides/connect/scan">) {
  const f = await loadFeatures();
  if (!ridesOn(f)) notFound();
  await requireUser();
  const { t } = await searchParams;
  return (
    <PageTransition>
      <ScanRunner token={typeof t === "string" ? t : ""} />
    </PageTransition>
  );
}
