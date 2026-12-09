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

  test("/offline", async ({ page }) => {
    await shoot(page, "offline", "/offline");
  });

  // Lower parts of the gallery: scroll and take more viewport shots (never fullPage).
  test("/design scrolled", async ({ page }) => {
    await shoot(page, "design-scroll", "/design?mood=isha", { scrollSteps: 3 });
  });
});
