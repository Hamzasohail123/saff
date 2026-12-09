"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";

export interface SaffMember {
  id: string;
  name: string;
  avatarSeed: string;
  isYou?: boolean;
}

export interface SaffRowProps {
  /** Members who are in the row (checked in). Order is the order they arrived. */
  members: SaffMember[];
  /** Total spots, usually the squad size. Empty spots never say who is missing. */
  capacity: number;
  className?: string;
}

const spring = { type: "spring", stiffness: 420, damping: 30 } as const;

/** The squad standing shoulder to shoulder on the prayer line. Each check-in fills a spot. */
export function SaffRow({ members, capacity, className }: SaffRowProps) {
  const filled = members.slice(0, Math.max(capacity, members.length));
  const empty = Math.max(0, capacity - filled.length);

  return (
    <LayoutGroup>
      <ul
        aria-label={`Saff: ${filled.length} of ${capacity} in the row`}
        className={cn("grid grid-cols-5 gap-x-1 gap-y-4", className)}
      >
        <AnimatePresence initial={false}>
          {filled.map((m) => (
            <motion.li
              key={m.id}
              layout
              initial={{ opacity: 0, y: -18, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={spring}
              className="flex flex-col items-center gap-1"
            >
              <div className="relative flex flex-col items-center">
                <Avatar seed={m.avatarSeed} name={m.name} size="md" ring={m.isYou} />
                <Rug filled />
              </div>
              <span className={cn("max-w-full truncate text-[11px] font-semibold", m.isYou ? "text-emerald" : "text-foreground")}>
                {m.isYou ? "You" : m.name.split(" ")[0]}
              </span>
            </motion.li>
          ))}
          {Array.from({ length: empty }, (_, i) => (
            <motion.li key={`empty-${i}`} layout transition={spring} className="flex flex-col items-center gap-1">
              <div className="relative flex flex-col items-center">
                <div className="grid size-12 place-items-center rounded-full border-2 border-dashed border-muted-foreground/60 text-lg text-muted-foreground">
                  <span aria-hidden>+</span>
                </div>
                <Rug />
              </div>
              <span className="text-center text-[10px] leading-tight font-medium text-muted-foreground">save his place</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </LayoutGroup>
  );
}

/** A small prayer rug under each spot; side by side they form the line. */
function Rug({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 60 12" className="-mt-1 h-3 w-[62px]" aria-hidden>
      <rect
        x="1"
        y="1"
        width="58"
        height="10"
        rx="3"
        fill={filled ? "#059669" : "currentColor"}
        fillOpacity={filled ? 0.9 : 0.12}
        className="text-muted-foreground"
      />
      <path
        d="M8 6h44"
        stroke={filled ? "#FACC15" : "currentColor"}
        strokeWidth="1.4"
        strokeDasharray="3 3"
        className="text-muted-foreground"
        opacity={filled ? 0.9 : 0.4}
      />
    </svg>
  );
}
