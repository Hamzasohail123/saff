"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Dices } from "lucide-react";
import { useState, useTransition } from "react";
import { avatarUrl } from "@/lib/avatar-url";
import { rerollAvatar } from "@/server/actions/profile";

/** The big avatar with a reroll button. The new look shows straight away. */
export function AvatarReroll({ seed }: { seed: string }) {
  const [current, setCurrent] = useState(seed);
  const [spin, setSpin] = useState(0);
  const [pending, start] = useTransition();
  const reduce = useReducedMotion();
  return (
    <div className="relative">
      <motion.img
        key={current}
        src={avatarUrl(current)}
        alt=""
        width={112}
        height={112}
        // Same initial on server and client (no hydration mismatch); reduced motion just skips the spring
        initial={{ scale: 0.8, rotate: -8, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 18 }}
        className="size-28 rounded-full bg-muted ring-4 ring-emerald/60 ring-offset-4 ring-offset-background"
        data-testid="me-avatar"
        data-seed={current}
      />
      <button
        type="button"
        aria-label="New avatar"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setSpin((s) => s + 1);
            const res = await rerollAvatar();
            setCurrent(res.seed);
          })
        }
        className="absolute -right-1 -bottom-1 grid size-11 place-items-center rounded-full bg-gold-fill text-midnight shadow-lg outline-none ring-4 ring-background focus-visible:ring-ring/50 active:scale-95 disabled:opacity-70"
      >
        <motion.span animate={{ rotate: spin * 180 }} transition={{ duration: reduce ? 0 : 0.4 }} className="grid place-items-center">
          <Dices className="size-5" aria-hidden />
        </motion.span>
      </button>
    </div>
  );
}
