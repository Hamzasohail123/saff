import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { flags } from "./flags";
import { demoLogin } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();

test.afterAll(async () => {
  // Leave the demo story as seeded: Yusuf hasn't pinged
  const yusuf = await db.user.findUnique({ where: { email: "member@demo.saff.app" } });
  if (yusuf) await db.goingPing.deleteMany({ where: { userId: yusuf.id } });
  await db.$disconnect();
});

test("member taps I'm going → Walk, the count goes up and the leader sees it", async ({ page, browser }) => {
  await demoLogin(page, "Member");
  const card = page.getByTestId("next-prayer");
  await expect(card).toBeVisible();
  const prayer = (await card.getByRole("heading", { level: 2 }).textContent())!.trim();
  const before = Number(await page.getByTestId("going-count").textContent());

  await page.getByRole("button", { name: "I'm going · Walk" }).click();
  // Optimistic: the button and count flip straight away
  await expect(page.getByRole("button", { name: "Going · Walk" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("going-count")).toHaveText(String(before + 1));
  await expect(page.getByTestId("going-copy")).toContainText(before === 0 ? "You're the first" : `You + ${before} heading to ${prayer}`);

  // Persisted
  await expect
    .poll(async () => db.goingPing.count({ where: { user: { email: "member@demo.saff.app" }, mode: "WALK" } }))
    .toBe(1);

  // Switch to Drive keeps one ping
  await page.getByRole("button", { name: "I'm going · Drive" }).click();
  await expect(page.getByRole("button", { name: "Going · Drive" })).toBeVisible();
  await expect(page.getByTestId("going-count")).toHaveText(String(before + 1));

  const leaderCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const leader = await leaderCtx.newPage();
  await demoLogin(leader, "Leader");
  await expect(leader.getByTestId("next-prayer").getByRole("heading", { level: 2 })).toHaveText(prayer);
  await expect(leader.getByTestId("going-count")).toHaveText(String(before + 1));
  await expect(leader.getByTestId("going-copy")).toContainText(`Squad's ${before + 1}/`);

  // Member takes it back; the leader's screen catches up on its 5 s refresh
  await page.getByRole("button", { name: "Can't make it after all" }).click();
  await expect(page.getByTestId("going-count")).toHaveText(String(before));
  await expect(leader.getByTestId("going-count")).toHaveText(String(before), { timeout: 12_000 });
  await leaderCtx.close();
});

test("leader home shows tools, approvals and the warm-up crescent", async ({ page }) => {
  await demoLogin(page, "Leader");
  await expect(page.getByRole("link", { name: "Open check-in" })).toBeVisible();
  // Seeded: Tariq's pending gift, plus Musa's forfeit and Hamza's school request when those switches are on
  await expect(page.getByTestId("approvals-count")).toHaveText(String(1 + Number(flags.forfeits) + Number(flags.schoolCheckin)));
  await expect(page.getByText("Rajab Warm-up")).toBeVisible();
  await expect(page.getByRole("img", { name: "Day 12 of 30" })).toBeVisible();
  await expect(page.getByTestId("challenge-countdown")).toContainText("days to Ramadan");
  await expect(page.getByRole("img", { name: /^Streak: \d+ days?$/ })).toBeVisible();
});
