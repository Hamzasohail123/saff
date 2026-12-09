"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useNow } from "@/hooks/use-now";

/** The parent's own in-person code, with how long it has left and a refresh. */
export function ConnectCode({ dataUrl, expiresAt }: { dataUrl: string; expiresAt: number }) {
  const now = useNow(1000);
  const router = useRouter();
  const left = now === null ? null : Math.max(0, expiresAt - now);
  const expired = left === 0;
  const mm = left === null ? "--" : String(Math.floor(left / 60_000));
  const ss = left === null ? "--" : String(Math.floor((left % 60_000) / 1000)).padStart(2, "0");
  return (
    <>
      <div className="rounded-[28px] bg-gradient-to-b from-emerald-400 to-emerald-deep p-2 shadow-[0_20px_60px_-20px_rgb(16_185_129/0.9)]">
        <div className="grid size-[232px] place-items-center rounded-[22px] bg-white p-3">
          {/* A data URI QR; next/image adds nothing here */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={dataUrl}
            alt="Your Saath Chalo code. The other parent scans it with their camera."
            width={208}
            height={208}
            className={expired ? "size-[208px] opacity-20" : "size-[208px] [image-rendering:pixelated]"}
            data-testid="connect-qr"
          />
        </div>
      </div>
      {expired ? (
        <button
          type="button"
          onClick={() => router.refresh()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald px-5 text-sm font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <RefreshCw className="size-4" aria-hidden />
          New code
        </button>
      ) : (
        <p className="text-sm font-semibold tabular-nums" aria-live="off">
          Works for {mm}:{ss}
        </p>
      )}
    </>
  );
}
