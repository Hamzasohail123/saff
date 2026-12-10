import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { flags } from "./flags";
import { demoLogin, gotoSettled } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const started = new Date();
const COMEBACK = /^\d+ pts to climb \d+ places?\. [A-Za-z' ]+ = \+\d+$/;

async function squad() {
  return db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" }, include: { members: { include: { user: true } } } });
}

async function myPoints(page: Page) {
  await gotoSettled(page, "/squad?tab=leaderboard");
  const me = page.getByTestId("leaderboard-me");
  await expect(me).toHaveCount(1);
  const rank = Number((await me.getByLabel(/^Rank \d+$/).textContent())!.trim());
  const pts = Number((await me.locator("span.font-heading").textContent())!.trim());
  return { rank, pts };
}

test.afterAll(async () => {
  // Leave the seeded story as it was for the other specs and the judges
  const s = await squad();
  const yusuf = s.members.find((m) => m.user.email === "member@demo.saff.app")!.userId;
  await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: s.id } } });
  await db.bonusAward.deleteMany({ where: { createdAt: { gte: started }, squadId: s.id } });
  await db.forfeit.deleteMany({ where: { squadId: s.id, userId: yusuf } });
  await db.goingPing.deleteMany({ where: { userId: yusuf } });
  await db.forfeit.updateMany({ where: { squadId: s.id, task: "Chief Shoe Officer", user: { email: "musa@demo.saff.app" } }, data: { status: "DONE_BY_MEMBER", confirmedAt: null } });
  await db.prayerSlot.updateMany({ where: { squadId: s.id }, data: { demoOpenUntil: null } });
  await db.$disconnect();
});

test("P0 judge loop: going → scan → celebration → leaderboard (+ comeback, khidmah, bonus when switched on)", async ({ page, browser }) => {
  test.setTimeout(120_000);

  // Leader: the squad shows, open the demo window
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/squad");
  await expect(page.getByRole("heading", { level: 1, name: "East London Fajr Squad" })).toBeVisible();
  await gotoSettled(page, "/checkin");
  const sw = page.getByRole("switch", { name: "Demo: open window now" });
  if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
  await expect(page.getByTestId("live-qr")).toBeVisible();

  // Member (Yusuf): I'm going
  await demoLogin(page, "Youth");
  const walk = page.getByRole("button", { name: "I'm going · Walk" });
  if (await walk.isVisible()) await walk.click();
  await expect(page.getByRole("button", { name: "Going · Walk" })).toBeVisible();

  const before = await myPoints(page);
  // Comeback card is private to Yusuf and names nobody
  if (flags.comeback) {
    const comeback = page.getByTestId("comeback-text");
    await expect(comeback).toHaveText(COMEBACK);
    const names = (await squad()).members.map((m) => m.user.name.split(" ")[0]);
    const text = (await comeback.textContent())!;
    for (const n of names) expect(text).not.toContain(n);
  } else {
    await expect(page.getByTestId("comeback")).toHaveCount(0);
  }

  // Demo scan → celebration
  await gotoSettled(page, "/checkin");
  await page.getByRole("button", { name: "Demo: scan the leader's code" }).click();
  await page.waitForURL("**/c?t=*");
  const success = page.getByTestId("checkin-success");
  await expect(success).toBeVisible();
  await expect(success.getByRole("status").first()).toHaveText(/^\+(10|15) · \w+ in jama'ah 🌙/);
  const gained = Number((await success.getByRole("status").first().textContent())!.match(/^\+(\d+)/)![1]);

  // Leaderboard: Yusuf moved up (more points, same or better rank)
  const after = await myPoints(page);
  expect(after.pts).toBe(before.pts + gained);
  expect(after.rank).toBeLessThanOrEqual(before.rank);

  // Saff tab and the board never mention misses
  await gotoSettled(page, "/squad?tab=saff");
  await expect(page.getByTestId("saff-row")).toBeVisible();
  await expect(page.getByTestId("saff-row")).not.toContainText(/miss/i);

  // Khidmah: pick Chief Shoe Officer on Home, mark it done
  await gotoSettled(page, "/home");
  const card = page.getByTestId("forfeit-card");
  if (flags.forfeits) {
    await expect(card).toContainText("Pick a khidmah");
    await card.getByRole("radio", { name: /Chief Shoe Officer/ }).click();
    await card.getByRole("button", { name: "I'll do it" }).click();
    await expect(card.getByRole("button", { name: "Done it" })).toBeVisible();
    await card.getByRole("button", { name: "Done it" }).click();
    await expect(card).toContainText("Waiting for Bilal to confirm");
  } else {
    // With forfeits off, a missed prayer simply shows nothing
    await expect(card).toHaveCount(0);
  }

  // Another member sees no comeback card and no forfeit of Yusuf's
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const op = await other.newPage();
  await demoLogin(op, "Leader");
  await gotoSettled(op, "/squad?tab=leaderboard");
  await expect(op.getByTestId("leaderboard")).toBeVisible();
  await expect(op.getByTestId("comeback")).toHaveCount(0);
  await expect(op.getByTestId("leaderboard")).not.toContainText(/miss|khidmah|Shoe/i);
  if (flags.squadVsSquad) {
    await gotoSettled(op, "/squad?tab=versus");
    await expect(op.getByTestId("squad-vs-squad")).toContainText("Dearborn Dawn Squad");
    await expect(op.getByTestId("squad-vs-squad")).not.toContainText("Yusuf");
  }
  await other.close();

  // Leader confirms the khidmah and awards Quran in the masjid +4
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/squad/leader");
  const s = await squad();
  const yusufId = s.members.find((m) => m.user.email === "member@demo.saff.app")!.userId;
  if (flags.forfeits) {
    await page.getByRole("button", { name: "Confirm Yusuf Khan's khidmah" }).click();
    await expect(page.getByText("Yusuf's Chief Shoe Officer is confirmed")).toBeVisible();
    await expect.poll(async () => (await db.forfeit.findFirst({ where: { userId: yusufId } }))?.status).toBe("CONFIRMED");
  }
  if (!flags.bonusPoints) {
    await expect(page.getByRole("list", { name: "Award a bonus" })).toHaveCount(0);
    return;
  }

  const roster = page.getByRole("list", { name: "Award a bonus" });
  await roster.getByRole("button", { name: /Yusuf Khan/ }).click();
  await page.getByRole("radio", { name: /Quran in the masjid/ }).click();
  await page.getByRole("radio", { name: "+4" }).click();
  await page.getByRole("button", { name: "Award +4 to Yusuf" }).click();
  await expect(page.getByText("+4 to Yusuf · Quran in the masjid")).toBeVisible();
  await expect
    .poll(async () => db.bonusAward.count({ where: { userId: yusufId, category: "QURAN", points: 4, createdAt: { gte: started } } }))
    .toBe(1);

  // The server refuses to go past the day's cap
  let refused = false;
  for (let i = 0; i < 8 && !refused; i++) {
    await roster.getByRole("button", { name: /Yusuf Khan/ }).click();
    await page.getByRole("radio", { name: /Special/ }).click();
    await page.getByRole("radio", { name: "+10" }).click();
    await page.getByRole("button", { name: "Award +10 to Yusuf" }).click();
    const cap = page.getByText(/^(Today's bonus cap reached \(\d+ pts\)|Only \d+ bonus pts left today \(cap \d+ pts\))$/);
    const closed = page.getByRole("button", { name: "Award +10 to Yusuf" });
    await expect.poll(async () => (await cap.count()) > 0 || (await closed.count()) === 0).toBe(true);
    refused = (await cap.count()) > 0;
    if (refused) await page.keyboard.press("Escape");
  }
  expect(refused).toBe(true);
});
