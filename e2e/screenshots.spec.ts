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

test.describe("auth screens", () => {
  test("/ welcome", async ({ page }) => {
    await shoot(page, "welcome", "/");
  });

  test("/login", async ({ page }) => {
    await shoot(page, "login", "/login", { scrollSteps: 1 });
  });

  test("/signup", async ({ page }) => {
    await shoot(page, "signup", "/signup");
  });

  test("/home and /me/role as a demo parent", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Enter as Parent" }).click();
    await page.waitForURL("**/home");
    await shoot(page, "home-placeholder", "/home");
    await shoot(page, "me-role", "/me/role");
  });
});
