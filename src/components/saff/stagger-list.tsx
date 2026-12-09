"use client";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
// `initial` stays the same on server and client (the reduced-motion preference is
// unknown during SSR); reduced motion zeroes the duration instead.
/** Staggered list: wrap each child item in <StaggerItem>. */
export function StaggerList({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }}
    >
      {children}
    </motion.div>
  );
}
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 10 },
        show: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.3 } },
      }}
    >
      {children}
    </motion.div>
  );
}
