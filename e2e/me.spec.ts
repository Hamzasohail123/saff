import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { flags, ridesOn } from "./flags";
import { demoLogin, gotoSettled } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();

test.afterAll(async () => {
  await db.user.update({ where: { email: "member@demo.saff.app" }, data: { avatarSeed: "yusuf-saff" } });
  await db.$disconnect();
});

test("Me: stats, avatar reroll, theme toggle, links and log out", async ({ page }) => {
  await demoLogin(page, "Youth");
  await gotoSettled(page, "/me");
  await expect(page.getByRole("heading", { level: 1, name: "Yusuf Khan" })).toBeVisible();
  await expect(page.getByTestId("me-stats")).toContainText("prayed together");
  await expect(page.getByRole("navigation", { name: "Your stuff" }).getByRole("link", { name: /Rewards/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Your children/ })).toHaveCount(0);

  // Reroll: new seed on screen and in the database, served as an SVG
  await page.getByRole("button", { name: "New avatar" }).click();
  const avatar = page.getByTestId("me-avatar");
  await expect(avatar).not.toHaveAttribute("data-seed", "yusuf-saff");
  const seed = (await avatar.getAttribute("data-seed"))!;
  await expect.poll(async () => (await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } })).avatarSeed).toBe(seed);
  const svg = await page.request.get(`/avatar/${seed}.svg`);
  expect(svg.headers()["content-type"]).toContain("image/svg+xml");

  // Theme toggle flips the class on <html>
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(/\/(login)?$/);
});

test("Me: a parent gets children and rides links, a leader the dashboard", async ({ page }) => {
  if (flags.parentRole) {
    await demoLogin(page, "Parent");
    await gotoSettled(page, "/me");
    await expect(page.getByRole("link", { name: /Your children/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Saath Chalo rides/ })).toHaveCount(ridesOn ? 1 : 0);
    await expect(page.getByRole("link", { name: /Switch role/ })).toBeVisible();
  }
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/me");
  await expect(page.getByRole("link", { name: /Leader dashboard/ })).toBeVisible();
  await expect(page.getByText("masjid-approved")).toBeVisible();
});
