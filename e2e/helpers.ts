import type { Page } from "@playwright/test";

export type Theme = "dark" | "light";
export const THEMES: Theme[] = ["dark", "light"];

/** Set the next-themes choice before any page script runs, and match the OS colour scheme. */
export async function applyTheme(page: Page, theme: Theme) {
  await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
  await page.emulateMedia({ colorScheme: theme });
}

/**
 * Screenshot the current page in both themes into artifacts/screenshots/<name>-<theme>.png.
 * Navigates to `path` once per theme. Motion is reduced so captures are stable.
 */
export async function shoot(page: Page, name: string, path: string, opts: { fullPage?: boolean } = {}) {
  for (const theme of THEMES) {
    await applyTheme(page, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(
      (t) => document.documentElement.classList.contains(t) && document.documentElement.dataset.hydrated === "true",
      theme,
    );
    // Let effects (prayer mood, countdown) settle after hydration
    await page.waitForTimeout(300);
    await page.screenshot({ path: `artifacts/screenshots/${name}-${theme}.png`, fullPage: opts.fullPage ?? false });
  }
}
