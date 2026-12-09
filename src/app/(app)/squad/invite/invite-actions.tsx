"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function useCanShare() {
  return useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === "function",
    () => false,
  );
}

async function copy(text: string, what: string, done: () => void) {
  try {
    await navigator.clipboard.writeText(text);
    done();
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Long-press to select it instead.");
  }
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => copy(code, "Code", () => setCopied(true))}
      aria-label={`Copy invite code ${code.split("").join(" ")}`}
      className="group flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald/50 bg-emerald/8 px-4 py-5 outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
    >
      <span className="font-heading text-[44px] leading-none font-extrabold tracking-[0.18em] text-foreground tabular-nums" data-testid="invite-code">
        {code}
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald">
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Tap to copy"}
      </span>
    </button>
  );
}

export function ShareRow({ link, message }: { link: string; message: string }) {
  const canShare = useCanShare();
  const [copied, setCopied] = useState(false);
  const wa = `https://wa.me/?text=${encodeURIComponent(message)}`;
  return (
    <div className="space-y-3">
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-13 w-full items-center justify-center gap-2.5 rounded-full bg-[#25D366] text-base font-bold text-midnight shadow-[0_12px_32px_-14px_#25D366] outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
      >
        <WhatsAppIcon />
        Share on WhatsApp
      </a>
      <div className={cn("grid gap-3", canShare ? "grid-cols-2" : "grid-cols-1")}>
        <button
          type="button"
          onClick={() => copy(link, "Link", () => setCopied(true))}
          className="glass inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          {copied ? <Check className="size-4 text-emerald" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? "Link copied" : "Copy link"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={() => navigator.share({ title: "Join my squad on Saff", text: message, url: link }).catch(() => {})}
            className="glass inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            <Share2 className="size-4" aria-hidden />
            More options
          </button>
        )}
      </div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.8-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
  );
}
