"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { INVITE_LENGTH } from "@/lib/invite-code";
import { cn } from "@/lib/utils";

/** "Have a code?" field: opens /join/<code>, where the squad preview and consent step live. */
export function CodeEntry({ className, label = "Have a squad code?" }: { className?: string; label?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ready = clean.length === INVITE_LENGTH;
  return (
    <form
      className={cn("space-y-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) router.push(`/join/${clean}`);
      }}
    >
      <label htmlFor="squad-code" className="block px-1 text-base font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id="squad-code"
          value={code}
          onChange={(e) => setCode(e.target.value.slice(0, 8))}
          placeholder="ELFAJR"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 rounded-2xl border border-input bg-background/70 px-4 font-heading text-lg font-bold tracking-[0.2em] uppercase outline-none placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:tracking-[0.2em] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        <button
          type="submit"
          disabled={!ready}
          aria-label="Open squad"
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald text-primary-foreground outline-none transition-[transform,opacity] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 disabled:opacity-40"
        >
          <ArrowRight className="size-5" aria-hidden />
        </button>
      </div>
    </form>
  );
}
