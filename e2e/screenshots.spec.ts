import { expect, test } from "@playwright/test";
import { applyTheme, demoLogin, shoot, THEMES } from "./helpers";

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

  test("/me/role as a demo parent", async ({ page }) => {
    await demoLogin(page, "Parent");
    await shoot(page, "me-role", "/me/role");
  });
});

test.describe("squads, invites and home", () => {
  test("/home as member", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "home-member", "/home", { scrollSteps: 2 });
  });

  test("/home as leader", async ({ page }) => {
    await demoLogin(page, "Leader");
    await shoot(page, "home-leader", "/home", { scrollSteps: 2 });
    await shoot(page, "squad-invite", "/squad/invite");
    await shoot(page, "squad-settings", "/squad/settings", { scrollSteps: 3 });
  });

  test("/home as parent and /me/children", async ({ page }) => {
    await demoLogin(page, "Parent");
    await shoot(page, "home-parent", "/home");
    await shoot(page, "me-children", "/me/children", { scrollSteps: 1 });
  });

  test("/squad/new steps", async ({ page }) => {
    await demoLogin(page, "Leader");
    for (const theme of THEMES) {
      await applyTheme(page, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto("/squad/new");
      await page.waitForFunction((t) => document.documentElement.classList.contains(t), theme);
      await page.getByLabel("Squad name").fill("Brick Lane Fajr Crew");
      await page.getByLabel("Masjid").fill("Brick Lane Mosque");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-1-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByLabel("Meeting point").fill("Aldgate East, Exit 3");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-2-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-3-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-4-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-5-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-6-${theme}.png` });
    }
  });

  test("/join preview logged out and as an adult", async ({ page }) => {
    await shoot(page, "join-public", "/join/ELFAJR");
    await demoLogin(page, "Ansar");
    await shoot(page, "join-adult", "/join/ELFAJR");
  });
});
