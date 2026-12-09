import { expect, test } from "@playwright/test";
import { shoot } from "./helpers";

// Visual proof per screen at 390x844, dark + light. Later FEATs append screens here.

const MOODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;

test.describe("design system", () => {
  for (const mood of MOODS) {
    test(`/design ${mood}`, async ({ page }) => {
      await shoot(page, `design-${mood}`, `/design?mood=${mood}`);
      await expect(page.locator("body")).toHaveAttribute("data-prayer", mood);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Check-in" })).toBeVisible();
    });
  }

  test("/design full page", async ({ page }) => {
    await shoot(page, "design-full", "/design?mood=isha", { fullPage: true });
  });
});
