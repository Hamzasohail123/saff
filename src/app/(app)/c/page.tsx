import type { Metadata } from "next";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { CheckInRunner } from "./check-in-runner";

export const metadata: Metadata = { title: "Checking in" };

/**
 * Camera scans land here (`/c?t=<token>`). Rendering never writes: the client
 * calls the checkIn Server Action, so link prefetchers can't create check-ins (D9).
 */
export default async function ScanLandingPage({ searchParams }: PageProps<"/c">) {
  await requireUser();
  const { t } = await searchParams;
  return (
    <PageTransition>
      <CheckInRunner token={typeof t === "string" ? t : ""} />
    </PageTransition>
  );
}
