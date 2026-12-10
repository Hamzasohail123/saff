import type { Page } from "@playwright/test";

export type Theme = "dark" | "light";
export const THEMES: Theme[] = ["dark", "light"];

/** Set the next-themes choice before any page script runs, and match the OS colour scheme. */
export async function applyTheme(page: Page, theme: Theme) {
  await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
  await page.emulateMedia({ colorScheme: theme });
}

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "saff-demo-2026";
export const E2E_DOMAIN = "e2e.saff.test";

export type DemoRoleName = "Leader" | "Youth" | "Member" | "Supporter" | "Ansar" | "Parent" | "Partner";

/** The demo button's name. Member/Youth and Ansar/Supporter match both the old and the new labels. */
export function demoButtonName(role: DemoRoleName): string | RegExp {
  if (role === "Member" || role === "Youth") return /^Enter as (Youth|Member)\b/;
  if (role === "Ansar" || role === "Supporter") return /^Enter as (Supporter|Ansar)\b/;
  return `Enter as ${role}`;
}

/** One tap on the login page's demo switcher ("Leader", "Youth", "Supporter", ...). */
export async function demoLogin(page: Page, role: DemoRoleName) {
  await page.goto("/login");
  await settle(page);
  await page.getByRole("button", { name: demoButtonName(role) }).click();
  await page.waitForURL("**/home");
  await settle(page);
}

/**
 * Supporter flow: Rewards → "Offer a gift" → pick Eidi/Iftar/Suhoor → East London Fajr Squad → describe → Offer gift.
 * `more` runs after "More options" is opened (milestone for Eidi, headcount for meals).
 */
export async function offerGift(
  page: Page,
  gift: "Eidi" | "Iftar" | "Suhoor",
  description: string,
  more?: () => Promise<void>,
) {
  await gotoSettled(page, "/rewards");
  await page.getByRole("link", { name: "Offer a gift" }).click();
  await page.waitForURL("**/rewards/new");
  await settle(page);
  await page.getByRole("radiogroup", { name: "Gift" }).getByRole("radio", { name: new RegExp(`^${gift}`) }).click();
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByRole("textbox", { name: "What are you giving?" }).fill(description);
  if (more) {
    await page.getByText("More options").click();
    await more();
  }
  await page.getByRole("button", { name: "Offer gift" }).click();
  await page.waitForURL("**/rewards");
}

/**
 * Navigate and wait until React has swapped every streamed Suspense segment in.
 * Until then a hidden `<div id="S:n">` copy can sit next to the visible one,
 * which trips Playwright's strict mode on test ids.
 */
export async function gotoSettled(page: Page, path: string) {
  await page.goto(path);
  await settle(page);
}

export async function settle(page: Page) {
  // Also wait for hydration: a tap before React attaches handlers does nothing,
  // which made switch/checkbox clicks flaky on a loaded dev server.
  await page.waitForFunction(
    () => !document.querySelector('div[hidden][id^="S:"]') && document.documentElement.dataset.hydrated === "true",
  );
}

export async function formLogin(page: Page, identifier: string, password: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email or username").fill(identifier);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

/**
 * Screenshot the current page in both themes into artifacts/screenshots/<name>-<theme>.png.
 * Navigates to `path` once per theme. Motion is reduced so captures are stable.
 * Always viewport-only (390x844): full-page captures produce huge images. To cover
 * lower parts of a page, pass `scrollSteps` to also save <name>-<n>-<theme>.png
 * after scrolling one viewport at a time.
 */
export async function shoot(page: Page, name: string, path: string, opts: { scrollSteps?: number } = {}) {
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
    // Let effects (prayer mood, countdown) settle after hydration; countdowns render "--" until the clock ticks
    await page
      .waitForFunction(() => [...document.querySelectorAll("time[datetime]")].every((t) => t.hasAttribute("aria-label")), undefined, {
        timeout: 5000,
      })
      .catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: `artifacts/screenshots/${name}-${theme}.png`, fullPage: false });
    for (let step = 1; step <= (opts.scrollSteps ?? 0); step++) {
      await page.evaluate((n) => window.scrollTo(0, n * window.innerHeight * 0.9), step);
      await page.waitForTimeout(200);
      await page.screenshot({ path: `artifacts/screenshots/${name}-${step}-${theme}.png`, fullPage: false });
    }
  }
}
