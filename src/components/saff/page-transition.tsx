import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
/**
 * Fade and slide-up on page enter. Pure CSS (`animate-rise`) so server-rendered
 * content is visible before hydration; the global reduced-motion rule turns it off.
 * No client JS: every page uses it, so it must not pull Framer Motion into the bundle.
 */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("animate-rise", className)}>{children}</div>;
}
