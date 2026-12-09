"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-render the current route from the server every `intervalMs` while the tab is
 * visible (plan.md D11: polling instead of websockets). Refreshes once on return.
 */
export function useAutoRefresh(intervalMs = 5000) {
  const router = useRouter();
  useEffect(() => {
    let id: number | undefined;
    const start = () => {
      if (id === undefined) id = window.setInterval(() => router.refresh(), intervalMs);
    };
    const stop = () => {
      window.clearInterval(id);
      id = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router, intervalMs]);
}

/** Drop-in component for server pages. */
export function AutoRefresh({ intervalMs = 5000 }: { intervalMs?: number }) {
  useAutoRefresh(intervalMs);
  return null;
}
