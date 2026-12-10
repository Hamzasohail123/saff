"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SkeletonBlock } from "@/components/saff/skeletons";
import { useNow } from "@/hooks/use-now";

type QrState = { dataUrl: string; token: string; expiresAt: number; ttl: number } | { error: string } | null;

const STEP_MS = 30_000;

/** The leader's rotating code: fetched from the server every 30 s, with a ring timer. */
export function LiveQr({ squadId, prayer }: { squadId: string; prayer: string }) {
  const [qr, setQr] = useState<QrState>(null);
  const router = useRouter();
  const reduce = useReducedMotion();
  const timer = useRef<number | undefined>(undefined);
  const now = useNow(250);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      window.clearTimeout(timer.current);
      try {
        const res = await fetch(`/api/squads/${squadId}/qr`, { cache: "no-store" });
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) return setQr({ error: body.error ?? "Couldn't load the code" });
        if (!body.open) {
          // The window just closed: let the page show the closed state
          router.refresh();
          return;
        }
        setQr({ dataUrl: body.dataUrl, token: body.token, expiresAt: Date.now() + body.expiresInMs, ttl: body.expiresInMs });
        timer.current = window.setTimeout(load, body.expiresInMs + 150);
      } catch {
        if (!cancelled) {
          setQr({ error: "No connection. Retrying…" });
          timer.current = window.setTimeout(load, 3000);
        }
      }
    };
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [squadId, router]);

  const ready = qr && "dataUrl" in qr ? qr : null;
  const left = ready && now !== null ? Math.max(0, ready.expiresAt - now) : STEP_MS;
  const seconds = Math.ceil(left / 1000);
  const R = 18;
  const C = 2 * Math.PI * R;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative rounded-[28px] bg-gradient-to-b from-emerald-400 to-emerald-deep p-2 shadow-[0_20px_60px_-20px_rgb(16_185_129/0.9)]">
        <div className="relative grid size-[264px] place-items-center overflow-hidden rounded-[22px] bg-white p-3">
          {ready ? (
            <AnimatePresence initial={false} mode="popLayout">
              <motion.img
                key={ready.token}
                src={ready.dataUrl}
                alt={`Check-in code for ${prayer}. Scan it with your phone camera.`}
                width={240}
                height={240}
                data-testid="live-qr"
                data-token={ready.token}
                initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.25 }}
                className="size-[240px] [image-rendering:pixelated]"
              />
            </AnimatePresence>
          ) : qr && "error" in qr ? (
            <p className="px-6 text-center text-base font-semibold text-midnight">{qr.error}</p>
          ) : (
            <SkeletonBlock className="size-[240px] rounded-xl bg-slate-200" />
          )}
        </div>
      </div>

      <div className="flex items-center gap-3" aria-live="off">
        <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90" aria-hidden>
          <circle cx="22" cy="22" r={R} fill="none" stroke="currentColor" strokeWidth="4" className="text-foreground/15" />
          <circle
            cx="22"
            cy="22"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - left / STEP_MS)}
            className="text-emerald transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
          />
        </svg>
        <p className="text-base">
          <span className="block font-semibold">New code in {ready ? `${seconds}s` : "…"}</span>
          <span className="block text-muted-foreground">Screenshots stop working after a minute</span>
        </p>
      </div>
    </div>
  );
}
