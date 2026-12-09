import { expect, test } from "@playwright/test";

test("tab bar has five destinations with the Check-in FAB in the middle", async ({ page }) => {
  await page.goto("/design");
  const nav = page.getByRole("navigation", { name: "Main" });
  const labels = await nav.getByRole("link").allInnerTexts();
  expect(labels.map((l) => l.trim())).toEqual(["Home", "Squad", "Check-in", "Rewards", "Me"]);
  await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
});

test("mood switcher sets body[data-prayer]", async ({ page }) => {
  await page.goto("/design?mood=fajr");
  await expect(page.locator("body")).toHaveAttribute("data-prayer", "fajr");
  await page.getByRole("link", { name: "Maghrib" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-prayer", "maghrib");
});

test("theme toggle switches dark and light", async ({ page }) => {
  await page.goto("/design");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`no console errors or hydration mismatches (${reducedMotion})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
    page.on("pageerror", (err) => errors.push(err.message));
    await page.emulateMedia({ reducedMotion });
    await page.goto("/design?mood=fajr");
    await page.waitForLoadState("load");
    await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });
}

test("no spinners anywhere on the gallery", async ({ page }) => {
  await page.goto("/design");
  await expect(page.locator(".animate-spin")).toHaveCount(0);
});

test("reduced motion leaves the page static", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/design?mood=isha");
  await page.waitForLoadState("load");
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
  // No running CSS animations, no Framer transforms mid-flight
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 1).length,
  );
  expect(running).toBe(0);
  // The countdown ticks every second by design; everything else must hold still
  // (mask the whole fixed-width card: the digits' own box shifts by a pixel as they change)
  const mask = [page.locator('[data-slot="glass-card"]').filter({ has: page.locator("time") })];
  const a = await page.screenshot({ mask });
  await page.waitForTimeout(1500);
  const b = await page.screenshot({ mask });
  expect(Buffer.compare(a, b)).toBe(0);
});
