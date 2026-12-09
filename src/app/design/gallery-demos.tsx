"use client";

import { Car, Footprints, RotateCcw, UserPlus } from "lucide-react";
import { useState } from "react";
import { AvatarStack } from "@/components/saff/avatar";
import { Celebration } from "@/components/saff/celebration";
import { Countdown } from "@/components/saff/countdown";
import { SaffRow, type SaffMember } from "@/components/saff/saff-row";
import { useNow } from "@/hooks/use-now";

const SQUAD: SaffMember[] = [
  { id: "1", name: "Yusuf", avatarSeed: "yusuf-demo", isYou: true },
  { id: "2", name: "Ibrahim", avatarSeed: "ibrahim-demo" },
  { id: "3", name: "Zayd", avatarSeed: "zayd-demo" },
  { id: "4", name: "Musa", avatarSeed: "musa-demo" },
  { id: "5", name: "Hamza", avatarSeed: "hamza-demo" },
  { id: "6", name: "Adam", avatarSeed: "adam-demo" },
  { id: "7", name: "Idris", avatarSeed: "idris-demo" },
];

const pillButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-transform active:scale-95";

/** Next-prayer hero: countdown to a sample iqamah 1h 23m after the current hour. */
export function NextPrayerDemo() {
  const now = useNow(60_000);
  const target = now === null ? null : Math.floor(now / 3_600_000) * 3_600_000 + 83 * 60_000 + 3_600_000;
  const [going, setGoing] = useState<"walk" | "drive" | null>(null);
  const goingCount = 4 + (going ? 1 : 0);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Next up</p>
          <h3 className="text-3xl font-extrabold">Isha</h3>
          <p className="text-sm text-muted-foreground tabular-nums">Adhan 17:35 · Iqamah 17:50</p>
        </div>
        {/* Countdown shows --:--:-- until hydrated, so target 0 is never visible */}
        <Countdown target={target ?? 0} label="Iqamah in" size="sm" className="items-end text-foreground" />

      </div>
      <div className="flex items-center gap-3">
        <AvatarStack people={SQUAD.slice(1, 1 + goingCount).map((m) => ({ seed: m.avatarSeed, name: m.name }))} />
        <p className="text-sm font-medium">
          Squad&apos;s <span className="font-bold text-emerald tabular-nums">{goingCount}/7</span> going, you coming?
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={going === "walk"}
          onClick={() => setGoing(going === "walk" ? null : "walk")}
          className={`${pillButton} ${going === "walk" ? "bg-primary text-primary-foreground" : "bg-primary/12 text-emerald ring-1 ring-emerald/40"}`}
        >
          <Footprints className="size-4" aria-hidden /> I&apos;m walking
        </button>
        <button
          type="button"
          aria-pressed={going === "drive"}
          onClick={() => setGoing(going === "drive" ? null : "drive")}
          className={`${pillButton} ${going === "drive" ? "bg-primary text-primary-foreground" : "bg-primary/12 text-emerald ring-1 ring-emerald/40"}`}
        >
          <Car className="size-4" aria-hidden /> I&apos;m driving
        </button>
      </div>
    </div>
  );
}

export function SaffRowDemo() {
  const [count, setCount] = useState(4);
  return (
    <div className="space-y-4">
      <SaffRow members={SQUAD.slice(0, count)} capacity={SQUAD.length} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setCount((c) => Math.min(SQUAD.length, c + 1))}
          disabled={count >= SQUAD.length}
          className={`${pillButton} flex-1 bg-primary text-primary-foreground disabled:opacity-50`}
        >
          <UserPlus className="size-4" aria-hidden /> Check someone in
        </button>
        <button
          type="button"
          onClick={() => setCount(2)}
          aria-label="Reset the row"
          className="glass grid size-11 shrink-0 place-items-center rounded-full text-foreground transition-transform active:scale-95"
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function CelebrationDemo() {
  const [run, setRun] = useState(1);
  const [overlay, setOverlay] = useState(false);
  return (
    <div className="space-y-3">
      <Celebration key={run} open inline points={15} prayer="Fajr" subline="Back in the row 💪 Your squad is 5/7 tonight" />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setRun((r) => r + 1)} className={`${pillButton} glass`}>
          Replay
        </button>
        <button type="button" onClick={() => setOverlay(true)} className={`${pillButton} bg-primary text-primary-foreground`}>
          Full screen
        </button>
      </div>
      <Celebration open={overlay} points={10} prayer="Maghrib" onClose={() => setOverlay(false)} />
    </div>
  );
}
