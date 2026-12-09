"use client";

import { QrCode, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GlassCard } from "@/components/saff/glass-card";
import { SkeletonBlock } from "@/components/saff/skeletons";
import { scanParent, type ScanResult } from "@/server/actions/rides";

const inflight = new Map<string, Promise<ScanResult>>();

export function ScanRunner({ token }: { token: string }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  useEffect(() => {
    let alive = true;
    let pending = inflight.get(token);
    if (!pending) {
      pending = scanParent(token);
      inflight.set(token, pending);
    }
    pending.then((r) => alive && setResult(r)).catch(() => alive && setResult({ ok: false, error: "Couldn't reach Saff. Try the scan again" }));
    return () => {
      alive = false;
    };
  }, [token]);

  if (!result) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p role="status" className="pt-2 text-center font-heading text-xl font-bold text-sky-ink">
          Connecting…
        </p>
        <div className="glass grid h-48 place-items-center rounded-3xl">
          <SkeletonBlock className="size-20 rounded-full" />
        </div>
      </div>
    );
  }

  const link = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <GlassCard tone={result.ok ? "emerald" : "default"} className="flex flex-col items-center gap-3 py-8 text-center" data-testid="scan-result">
      <span className="grid size-16 place-items-center rounded-2xl bg-emerald/12 text-emerald [&_svg]:size-8" aria-hidden>
        {result.ok ? <ShieldCheck /> : <ShieldAlert />}
      </span>
      {result.ok ? (
        <>
          <h1 role="status" className="font-heading text-2xl font-extrabold">
            {result.verified ? `Connected with ${result.name.split(" ")[0]} ✓` : `Scanned ${result.name.split(" ")[0]}'s code`}
          </h1>
          <p className="max-w-xs text-sm text-muted-foreground">
            {result.verified ? "You've both scanned. You can now offer each other's kids rides." : "Now let them scan your code, and you're connected."}
          </p>
          <Link href={result.verified ? "/rides" : "/rides/connect"} className={`${link} bg-emerald text-primary-foreground`}>
            <QrCode className="size-5" aria-hidden />
            {result.verified ? "Go to rides" : "Show my code"}
          </Link>
        </>
      ) : (
        <>
          <h1 role="status" className="font-heading text-2xl font-extrabold">
            {result.error}
          </h1>
          <Link href="/rides" className={`${link} glass`}>
            Back to rides
          </Link>
        </>
      )}
    </GlassCard>
  );
}
