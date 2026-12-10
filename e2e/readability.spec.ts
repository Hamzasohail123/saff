import { expect, test, type Page } from "@playwright/test";
import { demoLogin, gotoSettled } from "./helpers";

/**
 * Easy for kids and elders (SAFF_SIMPLIFY.md §3): body text at least 16px and tap targets
 * at least 48×48. Kickers, counts and the small Arabic labels opt out with data-small-label;
 * inline text links inside a sentence opt out with data-tap-exempt.
 */
async function audit(page: Page) {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[aria-hidden='true'], .sr-only, [hidden]");
    };
    const smallText: string[] = [];
    for (const el of document.querySelectorAll("main p, main li")) {
      if (!visible(el) || el.closest("[data-small-label]") || !el.textContent?.trim()) continue;
      // Only text that sits directly in this element (a li wrapping a card is judged by its own p)
      const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      if (!own) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 16) smallText.push(`${size}px: ${el.textContent!.trim().slice(0, 60)}`);
    }
    const smallTargets: string[] = [];
    for (const el of document.querySelectorAll("a, button")) {
      if (!visible(el) || el.closest("[data-tap-exempt]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 47.5 || r.height < 47.5) {
        smallTargets.push(`${Math.round(r.width)}×${Math.round(r.height)}: ${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 50)}`);
      }
    }
    return { smallText, smallTargets };
  });
}

async function check(page: Page, path: string) {
  await gotoSettled(page, path);
  const { smallText, smallTargets } = await audit(page);
  expect(smallText, `${path}: text under 16px`).toEqual([]);
  expect(smallTargets, `${path}: tap targets under 48px`).toEqual([]);
}

test("welcome and login read at 16px+ with 48px tap targets", async ({ page }) => {
  await check(page, "/");
  await check(page, "/login");
});

test("Youth core screens read at 16px+ with 48px tap targets", async ({ page }) => {
  await demoLogin(page, "Youth");
  for (const path of ["/home", "/squad", "/squad?tab=leaderboard", "/checkin", "/rewards", "/me"]) await check(page, path);
});
