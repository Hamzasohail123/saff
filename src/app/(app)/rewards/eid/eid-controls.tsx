"use client";

import { Download, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SkeletonBlock } from "@/components/saff/skeletons";
import { cn } from "@/lib/utils";

/** The certificate PNG with a share button: native share sheet with the file, or a download. */
export function Certificate({ userId, name }: { userId: string; name: string }) {
  const src = `/api/certificate/${userId}`;
  const [loaded, setLoaded] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // The PNG can finish loading before hydration, when onLoad has no listener yet
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth > 0) setLoaded(true);
  }, []);
  const [busy, setBusy] = useState(false);
  const file = `saff-eid-${name.split(" ")[0].toLowerCase()}.png`;

  const share = async () => {
    setBusy(true);
    try {
      const blob = await (await fetch(src, { cache: "no-store" })).blob();
      const f = new File([blob], file, { type: "image/png" });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: "My Saff Eid certificate", text: "Eid Mubarak from the row 🌙" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Certificate saved");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("Couldn't share it just now");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-3xl shadow-[0_24px_60px_-24px_rgb(250_204_21/0.6)] ring-1 ring-gold/40">
        {!loaded && <SkeletonBlock className="absolute inset-0 rounded-none" />}
        {/* A generated PNG from our own route; next/image adds nothing here */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={img}
          src={src}
          alt={`Eid certificate for ${name}`}
          width={1080}
          height={1350}
          onLoad={() => setLoaded(true)}
          className={cn("size-full object-cover transition-opacity duration-500 motion-reduce:transition-none", loaded ? "opacity-100" : "opacity-0")}
          data-testid="certificate"
        />
      </div>
      <button
        type="button"
        onClick={share}
        disabled={busy}
        className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-60"
      >
        <Share2 className="size-5" aria-hidden />
        Share certificate
      </button>
      <a
        href={src}
        download={file}
        className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-emerald outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Download className="size-4" aria-hidden />
        Download PNG
      </a>
    </div>
  );
}
