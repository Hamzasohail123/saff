import { expect, test } from "@playwright/test";
import { demoLogin, gotoSettled } from "../e2e/helpers";

// Browser-only smoke test against the deployed site (no direct DB access).
test.describe.serial("live site on Vercel + Neon", () => {
  let token = "";

  test("leader demo login reads seeded squad data from Neon", async ({ page }) => {
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/squad");
    await expect(page.getByText("East London Fajr Squad").first()).toBeVisible();
  });

  test("leader opens the demo window and gets a live QR token", async ({ page }) => {
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/checkin");
    const sw = page.getByRole("switch", { name: "Demo: open window now" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await expect(page.getByTestId("window-state")).toContainText(/Demo window|Check-in open/);
    token = (await page.getByTestId("live-qr").getAttribute("data-token")) ?? "";
    expect(token).toMatch(/^[a-z0-9]+\.\d+\.[A-Za-z0-9_-]{22}$/);
  });

  test("member checks in with that token (write to Neon)", async ({ page }) => {
    await demoLogin(page, "Member");
    await gotoSettled(page, `/c?t=${encodeURIComponent(token)}`);
    const ok = page.getByTestId("checkin-success");
    const already = page.getByTestId("checkin-failure");
    await expect(ok.or(already)).toBeVisible();
    if (await ok.isVisible()) {
      await expect(ok.getByRole("status").first()).toHaveText(/in jama'ah/);
    } else {
      await expect(already).toContainText(/already/i);
    }
  });

  test("a forged token is rejected", async ({ page }) => {
    await demoLogin(page, "Member");
    const forged = token.replace(/.$/, (c) => (c === "A" ? "B" : "A"));
    await gotoSettled(page, `/c?t=${encodeURIComponent(forged)}`);
    await expect(page.getByTestId("checkin-failure").getByRole("alert")).toHaveText("That code isn't from your leader");
  });
});
