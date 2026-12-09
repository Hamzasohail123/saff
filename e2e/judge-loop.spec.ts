import { PrismaClient, type Ride } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { DEMO_PASSWORD, demoLogin, formLogin, gotoSettled, settle } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const started = new Date();
const EIDI = "Judge loop £10 Eidi at 7 days";
const SUHOOR = "Judge loop suhoor boxes for the squad";
let seededRide: Ride | null = null;

/** Fails the test on any console error or uncaught page error. */
function guardConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

async function login(page: Page, who: string) {
  await formLogin(page, who, DEMO_PASSWORD);
  await page.waitForURL("**/home");
  await settle(page);
}

async function pledge(page: Page, kind: "Eidi" | "Meal", description: string, setTrigger: () => Promise<void>) {
  await gotoSettled(page, "/rewards");
  await page.getByRole("link", { name: "Make a pledge" }).click();
  await page.waitForURL("**/rewards/new");
  await settle(page);
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByRole("radiogroup", { name: "Kind" }).getByRole("radio", { name: new RegExp(kind) }).click();
  await page.getByRole("textbox", { name: "Describe it" }).fill(description);
  await setTrigger();
  await page.getByRole("button", { name: "Pledge to East London Fajr Squad" }).click();
  await page.waitForURL("**/rewards");
  await expect(page.getByTestId("giver-pledge").filter({ hasText: description })).toContainText("Waiting for the leader");
}

test.beforeAll(async () => {
  const omar = await db.user.findUniqueOrThrow({ where: { username: "omar.k" } });
  seededRide = await db.ride.findFirst({ where: { childId: omar.id, createdAt: { lt: started } } });
  if (seededRide) await db.ride.update({ where: { id: seededRide.id }, data: { status: "CANCELLED" } });
});

test.afterAll(async () => {
  const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
  const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
  await db.pledge.deleteMany({ where: { description: { startsWith: "Judge loop" } } });
  await db.ride.deleteMany({ where: { createdAt: { gte: started } } });
  if (seededRide) await db.ride.update({ where: { id: seededRide.id }, data: { status: seededRide.status } });
  await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: s.id } } });
  await db.bonusAward.deleteMany({ where: { createdAt: { gte: started }, squadId: s.id } });
  await db.forfeit.deleteMany({ where: { squadId: s.id, userId: yusuf.id } });
  await db.goingPing.deleteMany({ where: { userId: yusuf.id } });
  await db.prayerSlot.updateMany({ where: { squadId: s.id }, data: { demoOpenUntil: null } });
  await db.$disconnect();
});

test("full judge loop with zero console errors", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = guardConsole(page);

  // ── P0: leader opens the window, Yusuf goes, scans, climbs; khidmah; bonus
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/checkin");
  const sw = page.getByRole("switch", { name: "Demo: open window now" });
  if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
  await expect(page.getByTestId("live-qr")).toBeVisible();
  const squad = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
  const { slotId } = await (await page.request.get(`/api/squads/${squad.id}/qr`)).json();

  await demoLogin(page, "Member");
  const walk = page.getByRole("button", { name: "I'm going · Walk" });
  if (await walk.isVisible()) await walk.click();
  await expect(page.getByRole("button", { name: "Going · Walk" })).toBeVisible();
  const chestBefore = Number((await page.getByText(/rewards? waiting$/).first().textContent())!.match(/(\d+)/)![1]);
  await gotoSettled(page, "/squad?tab=leaderboard");
  await expect(page.getByTestId("comeback-text")).toBeVisible();
  await gotoSettled(page, "/checkin");
  await page.getByRole("button", { name: "Demo: scan the leader's code" }).click();
  await page.waitForURL("**/c?t=*");
  await expect(page.getByTestId("checkin-success")).toBeVisible();
  await gotoSettled(page, "/home");
  const card = page.getByTestId("forfeit-card");
  await card.getByRole("radio", { name: /Chief Shoe Officer/ }).click();
  await card.getByRole("button", { name: "I'll do it" }).click();
  await card.getByRole("button", { name: "Done it" }).click();
  await expect(card).toContainText("Waiting for Bilal to confirm");

  // ── Ansar pledges Eidi, Partner sponsors suhoor
  await demoLogin(page, "Ansar");
  await pledge(page, "Eidi", EIDI, () => page.getByRole("radio", { name: "7 days" }).click());
  await demoLogin(page, "Partner");
  await pledge(page, "Meal", SUHOOR, async () => {
    await page.getByRole("radio", { name: "Suhoor" }).click();
    await page.getByRole("radiogroup", { name: "When" }).getByRole("radio", { name: /Squad night/ }).click();
  });

  // ── Leader: approvals (khidmah, both pledges) and a bonus
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/squad/leader");
  await page.getByRole("button", { name: "Confirm Yusuf Khan's khidmah" }).click();
  await expect(page.getByText("Yusuf's Chief Shoe Officer is confirmed")).toBeVisible();
  for (const d of [EIDI, SUHOOR]) {
    await page.getByRole("button", { name: `Approve pledge: ${d}` }).click();
    await expect(page.getByText(`Approved. The squad can see “${d}” now 🎁`)).toBeVisible();
  }
  await page.getByRole("list", { name: "Award a bonus" }).getByRole("button", { name: /Yusuf Khan/ }).click();
  await page.getByRole("radio", { name: /Quran in the masjid/ }).click();
  await page.getByRole("radio", { name: "+4" }).click();
  await page.getByRole("button", { name: "Award +4 to Yusuf" }).click();
  await expect(page.getByText("+4 to Yusuf · Quran in the masjid")).toBeVisible();

  // ── Member: two more rewards waiting, Eid preview, certificate
  await demoLogin(page, "Member");
  await expect(page.getByText(`🎁 ${chestBefore + 2} rewards waiting`)).toBeVisible();
  await gotoSettled(page, "/rewards");
  await expect(page.getByTestId("member-rewards")).toContainText(EIDI);
  await expect(page.getByTestId("member-rewards")).toContainText("Al-Noor Grill, Whitechapel");
  await gotoSettled(page, "/rewards/eid?preview=1");
  await expect(page.getByTestId("eid-earned")).toContainText(EIDI);
  const cert = page.getByTestId("certificate");
  await expect.poll(() => cert.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1080);
  const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
  const png = await page.request.get(`/api/certificate/${yusuf.id}`);
  expect(png.headers()["content-type"]).toBe("image/png");

  // ── Saath Chalo: Tariq asks, Faisal offers, Tariq approves, pick-up, Omar checks in, drop-off
  const omar = await db.user.findUniqueOrThrow({ where: { username: "omar.k" } });
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rides");
  await page.getByRole("radiogroup", { name: "Child" }).getByRole("radio", { name: "Omar" }).click();
  await page.locator(`[data-slot-id="${slotId}"]`).click();
  await page.getByRole("button", { name: "Ask for a ride for Omar" }).click();
  await expect(page.getByText("Asked. Parents you've met in person can offer now")).toBeVisible();
  const status = async () => (await db.ride.findFirst({ where: { childId: omar.id, slotId, createdAt: { gte: started } } }))?.status;

  await login(page, "faisal@demo.saff.app");
  await gotoSettled(page, "/rides");
  await page.getByTestId("ride-card").filter({ hasText: "Omar to" }).getByRole("button", { name: "I can take them" }).click();
  await expect.poll(status).toBe("OFFERED");
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rides");
  await page.getByRole("button", { name: "Approve Faisal" }).click();
  await expect.poll(status).toBe("APPROVED");
  await login(page, "faisal@demo.saff.app");
  await gotoSettled(page, "/rides");
  await page.getByRole("button", { name: "Picked up Omar" }).click();
  await expect.poll(status).toBe("PICKED_UP");
  await login(page, "omar.k");
  await gotoSettled(page, "/checkin");
  await page.getByRole("button", { name: "Demo: scan the leader's code" }).click();
  await page.waitForURL("**/c?t=*");
  await expect(page.getByTestId("checkin-success")).toBeVisible();
  await expect.poll(status).toBe("AT_MASJID");
  await login(page, "faisal@demo.saff.app");
  await gotoSettled(page, "/rides");
  await page.getByTestId("ride-card").filter({ hasText: "Omar to" }).getByRole("button", { name: "Dropped home" }).click();
  await expect.poll(status).toBe("DROPPED_HOME");

  // ── The wall thanks the givers, and Me works
  await gotoSettled(page, "/wall");
  await expect(page.getByTestId("wall")).toContainText("Al-Noor Grill, Whitechapel");
  await demoLogin(page, "Member");
  await gotoSettled(page, "/me");
  await expect(page.getByTestId("me-stats")).toBeVisible();

  expect(errors, errors.join("\n")).toEqual([]);
});
