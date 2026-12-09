"use client";

import { useSyncExternalStore } from "react";

/**
 * Current time in ms, ticking every `intervalMs`. Returns null during SSR and
 * hydration so server and client markup match; render a placeholder for null.
 */
export function useNow(intervalMs = 1000): number | null {
  return useSyncExternalStore(
    (onChange) => {
      const id = window.setInterval(onChange, intervalMs);
      return () => window.clearInterval(id);
    },
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => null,
  );
}

/** True after hydration on the client (for theme-dependent UI). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
