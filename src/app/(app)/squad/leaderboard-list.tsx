"use client";

import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Avatar } from "@/components/saff/avatar";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { cn } from "@/lib/utils";

export interface LeaderboardRow {
  id: string;
  name: string;
  avatarSeed: string;
  points: number;
  rank: number;
  streak: number;
  isYou: boolean;
}

const MEDAL = ["", "bg-gold-fill text-midnight", "bg-slate-300 text-midnight", "bg-amber-700 text-white"];

/** Ranks reorder with a spring when points change (Framer layout). */
export function LeaderboardList({ rows }: { rows: LeaderboardRow[] }) {
  const reduce = useReducedMotion();
  return (
    <LayoutGroup>
      <ol className="space-y-2" aria-label="Squad leaderboard" data-testid="leaderboard">
        {rows.map((r) => (
          <motion.li
            key={r.id}
            layout={!reduce}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            data-testid={r.isYou ? "leaderboard-me" : undefined}
            className={cn(
              "glass flex min-h-16 items-center gap-3 rounded-2xl px-3 py-2",
              r.isYou && "shadow-[0_0_0_1.5px_rgb(16_185_129/0.7),0_12px_30px_-14px_rgb(16_185_129/0.7)]",
            )}
          >
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums",
                MEDAL[r.rank] ?? "",
                r.rank > 3 && "bg-foreground/8 text-muted-foreground",
              )}
              aria-label={`Rank ${r.rank}`}
            >
              {r.rank}
            </span>
            <Avatar seed={r.avatarSeed} name="" size="sm" />
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate font-semibold", r.isYou && "text-emerald")}>{r.isYou ? `${r.name} (you)` : r.name}</span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                <LanternStreak streak={r.streak} size={14} showLabel={false} className="-my-1" />
                {r.streak > 0 ? `${r.streak} day streak` : "Streak starts next prayer"}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-heading text-lg leading-none font-extrabold tabular-nums">{r.points}</span>
              <span className="text-[11px] text-muted-foreground">pts</span>
            </span>
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  );
}
