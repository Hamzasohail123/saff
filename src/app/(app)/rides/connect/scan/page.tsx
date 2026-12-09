import type { Metadata } from "next";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { ScanRunner } from "./scan-runner";

export const metadata: Metadata = { title: "Connecting" };

/** Camera scans of another parent's code land here. The GET never writes (same rule as /c). */
export default async function ParentScanPage({ searchParams }: PageProps<"/rides/connect/scan">) {
  await requireUser();
  const { t } = await searchParams;
  return (
    <PageTransition>
      <ScanRunner token={typeof t === "string" ? t : ""} />
    </PageTransition>
  );
}
