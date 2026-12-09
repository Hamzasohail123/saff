import { PrismaClient } from "@prisma/client";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { signToken } from "../src/lib/qr-token";
import { E2E_DOMAIN, demoLogin, gotoSettled, settle } from "./helpers";

/**
 * Cross-feature check on a brand-new, non-demo squad (no seeded data, no demo switches):
 * leader signs up and creates the squad → a teen joins from the invite with consent →
 * I'm going → the leader's real QR → scan via the /c URL → points, streak, Saff row →
 * bonus → forged/expired codes and wrong-role access are refused.
 * The prayer window is opened by moving today's next slot to "now" in the DB, which is
 * what the clock would do at adhan time.
 */
try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL and QR_SECRET directly
}
const db = new PrismaClient();
const stamp = Date.now();
const leaderEmail = `int-leader-${stamp}@${E2E_DOMAIN}`;
const teenEmail = `int-teen-${stamp}@${E2E_DOMAIN}`;
const PASSWORD = "good-password-1";

async function mobile(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  return { ctx, page: await ctx.newPage() };
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await settle(page);
  await page.getByLabel("Email or username").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/home");
  await settle(page);
}

test.afterAll(async () => {
  const users = await db.user.findMany({ where: { email: { in: [leaderEmail, teenEmail] } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  await db.squad.deleteMany({ where: { leaderId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

test("fresh squad: create → join → going → QR scan → points/streak/row → bonus → refusals", async ({ page, browser }) => {
  test.setTimeout(300_000);

  // 1. Leader signs up and creates a squad with the stepper (all defaults after step 2)
  await page.goto("/signup?next=/squad/new");
  await settle(page);
  await page.getByText("18+").click();
  await page.getByLabel("Your name").fill("Integration Leader");
  await page.getByLabel("Email").fill(leaderEmail);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByText("Member", { exact: true }).click();
  await page.getByText("Leader", { exact: true }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/squad/new");
  await settle(page);
  await page.getByLabel("Squad name").fill("E2E Integration Squad");
  await page.getByLabel("Masjid").fill("East London Mosque");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Meeting point").fill("Masjid gate");
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create squad" }).click();
  await page.waitForURL("**/squad/invite?new=1");
  const code = (await page.getByTestId("invite-code").textContent())!.trim();
  const squad = await db.squad.findUniqueOrThrow({ where: { inviteCode: code } });
  expect(squad.isDemo).toBe(false);

  // 2. Teen signs up from the invite link and joins with guardian consent
  const teen = await mobile(browser);
  await teen.page.goto(`/join/${code}`);
  await settle(teen.page);
  await teen.page.getByRole("link", { name: "Sign up to join" }).click();
  await teen.page.waitForURL(/\/signup\?next=/);
  await settle(teen.page);
  await teen.page.getByText("13–17").click();
  await teen.page.getByLabel("Your name").fill("Zain Tester");
  await teen.page.getByLabel("Email").fill(teenEmail);
  await teen.page.getByLabel("Password").fill(PASSWORD);
  await teen.page.getByRole("button", { name: "Create account" }).click();
  await teen.page.waitForURL(`**/join/${code}`);
  await settle(teen.page);
  await teen.page.getByText("My parent/guardian knows and agrees").click();
  await teen.page.getByRole("button", { name: "Join the squad" }).click();
  await teen.page.waitForURL("**/home?joined=1");
  await settle(teen.page);
  const teenUser = await db.user.findUniqueOrThrow({ where: { email: teenEmail } });
  const membership = await db.squadMember.findFirstOrThrow({ where: { squadId: squad.id, userId: teenUser.id } });
  expect(membership.consentStatus).toBe("SELF_ATTESTED");

  // 3. Open the real window: move today's next slot to adhan 5 min ago, iqamah in 5 min
  const now = Date.now();
  const slots = await db.prayerSlot.findMany({ where: { squadId: squad.id }, orderBy: { adhanAt: "asc" } });
  expect(slots.length).toBeGreaterThan(0);
  const target = slots.find((s) => s.adhanAt.getTime() > now) ?? slots[slots.length - 1];
  await db.prayerSlot.update({
    where: { id: target.id },
    data: { adhanAt: new Date(now - 5 * 60_000), iqamahAt: new Date(now + 5 * 60_000) },
  });

  // 4. Teen: I'm going (walk)
  await gotoSettled(teen.page, "/home");
  await teen.page.getByRole("button", { name: "I'm going · Walk" }).click();
  await expect(teen.page.getByRole("button", { name: "Going · Walk" })).toBeVisible();
  await expect.poll(async () => db.goingPing.count({ where: { userId: teenUser.id, mode: "WALK" } })).toBe(1);

  // 5. Leader: real live QR, and no demo helpers on a real squad
  await gotoSettled(page, "/checkin");
  await expect(page.getByTestId("window-state")).toContainText("Check-in open");
  await expect(page.getByTestId("live-qr")).toBeVisible();
  await expect(page.getByRole("switch", { name: "Demo: open window now" })).toHaveCount(0);
  const res = await page.request.get(`/api/squads/${squad.id}/qr`);
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({ open: true, slotId: target.id });
  expect(body.url).toMatch(/\/c\?t=/);
  const token: string = body.token;

  // 6. Refusals before the real scan: forged and expired codes write nothing
  const [id, step, sig] = token.split(".");
  const forged = `${id}.${step}.${(sig[0] === "A" ? "B" : "A") + sig.slice(1)}`;
  await gotoSettled(teen.page, `/c?t=${encodeURIComponent(forged)}`);
  await expect(teen.page.getByTestId("checkin-failure")).toHaveAttribute("data-reason", "forged");
  await gotoSettled(teen.page, `/c?t=${encodeURIComponent(signToken(target.id, Date.now() - 90_000))}`);
  await expect(teen.page.getByTestId("checkin-failure")).toHaveAttribute("data-reason", "expired");
  expect(await db.checkIn.count({ where: { slotId: target.id } })).toBe(0);

  // 7. Real scan via the QR URL (path + query the camera would open)
  const path = new URL(body.url).pathname + new URL(body.url).search;
  await gotoSettled(teen.page, path);
  const success = teen.page.getByTestId("checkin-success");
  await expect(success).toBeVisible();
  const headline = (await success.getByRole("status").first().textContent())!;
  const gained = Number(headline.match(/^\+(\d+)/)![1]);
  expect([10, 15]).toContain(gained);
  await expect(success.getByRole("list", { name: "Saff: 1 of 1 in the row" })).toBeVisible();
  await expect(success.getByText("You", { exact: true })).toBeVisible();
  const row = await db.checkIn.findUniqueOrThrow({ where: { slotId_userId: { slotId: target.id, userId: teenUser.id } } });
  expect(row).toMatchObject({ method: "QR", points: gained });

  // Points and streak on Home and the leaderboard
  await gotoSettled(teen.page, "/home");
  await expect(teen.page.getByLabel("Streak: 1 day").first()).toBeVisible();
  await gotoSettled(teen.page, "/squad?tab=leaderboard");
  const me = teen.page.getByTestId("leaderboard-me");
  await expect(me.locator("span.font-heading")).toHaveText(String(gained));
  await gotoSettled(teen.page, "/squad?tab=saff");
  await expect(teen.page.getByTestId("saff-row")).toBeVisible();

  // 8. Wrong roles: the teen can't fetch the code or open the leader dashboard;
  //    another squad's leader can't fetch it; a non-member's scan is refused
  expect((await teen.page.request.get(`/api/squads/${squad.id}/qr`)).status()).toBe(403);
  await teen.page.goto("/squad/leader");
  await expect(teen.page).not.toHaveURL(/\/squad\/leader/);
  const other = await mobile(browser);
  await demoLogin(other.page, "Leader");
  expect((await other.page.request.get(`/api/squads/${squad.id}/qr`)).status()).toBe(403);
  await demoLogin(other.page, "Member");
  const fresh = (await (await page.request.get(`/api/squads/${squad.id}/qr`)).json()).token as string;
  await gotoSettled(other.page, `/c?t=${encodeURIComponent(fresh)}`);
  await expect(other.page.getByTestId("checkin-failure")).toHaveAttribute("data-reason", "not-member");
  await other.ctx.close();
  const anon = await browser.newContext();
  expect((await anon.request.get(`http://localhost:3100/api/squads/${squad.id}/qr`, { maxRedirects: 0 })).status()).not.toBe(200);
  await anon.close();

  // 9. Leader awards a bonus; the teen's total rises by exactly that
  await gotoSettled(page, "/squad/leader");
  await page.getByRole("list", { name: "Award a bonus" }).getByRole("button", { name: /Zain Tester/ }).click();
  await page.getByRole("radio", { name: /Helped in the masjid/ }).click();
  await page.getByRole("radio", { name: "+2" }).click();
  await page.getByRole("button", { name: "Award +2 to Zain" }).click();
  await expect(page.getByText("+2 to Zain · Helped in the masjid")).toBeVisible();
  await gotoSettled(teen.page, "/squad?tab=leaderboard");
  await expect(teen.page.getByTestId("leaderboard-me").locator("span.font-heading")).toHaveText(String(gained + 2));
  await teen.ctx.close();
});
