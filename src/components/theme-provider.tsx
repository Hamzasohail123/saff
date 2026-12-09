"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useEffect, type ComponentProps } from "react";

/** Dark-first theme (class on <html>) plus global Framer reduced-motion support. */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  // Marker for e2e screenshots: the client has hydrated
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange {...props}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  );
}
