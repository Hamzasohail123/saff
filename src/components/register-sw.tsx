"use client";

import { useEffect } from "react";

/** Registers /sw.js in production only, so dev never serves stale pages. */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Installability is a nice-to-have; the app works without it.
    });
  }, []);
  return null;
}
