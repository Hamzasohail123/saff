import { PrismaClient } from "@prisma/client";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { signToken } from "../src/lib/qr-token";
import { flags } from "./flags";
import { DEMO_PASSWORD, demoLogin, formLogin, gotoSettled } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL and QR_SECRET directly
}

const db = new PrismaClient();
const started = new Date();
let slotId = "";

async function mobile(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  return { ctx, page: await ctx.newPage() };
}

async function squadId() {
  return (await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } })).id;
}

async function freshToken(leader: Page) {
  const res = await leader.request.get(`/api/squads/${await squadId()}/qr`);
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.open).toBe(true);
  slotId = body.slotId;
  return body.token as string;
}

test.afterAll(async () => {
  // Put the demo story back: drop the rows this spec made and close the demo window
  const sid = await squadId();
  await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: sid } } });
  await db.prayerSlot.updateMany({ where: { squadId: sid }, data: { demoOpenUntil: null } });
  await db.$disconnect();
});

test.describe.serial("QR check-in", () => {
  test("leader opens the demo window and sees a live rotating code", async ({ page }) => {
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/checkin");
    await expect(page.getByRole("heading", { name: "Check-in", level: 1 })).toBeVisible();
    const sw = page.getByRole("switch", { name: "Demo: open window now" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await expect(page.getByTestId("window-state")).toContainText(/Demo window|Check-in open/);
    // First hit compiles the QR route on the dev server
    await expect(page.getByTestId("live-qr")).toBeVisible({ timeout: 45_000 });
    const token = await page.getByTestId("live-qr").getAttribute("data-token");
    expect(token).toMatch(/^[a-z0-9]+\.\d+\.[A-Za-z0-9_-]{22}$/);
  });

  test("only the leader can fetch the code", async ({ page }) => {
    await demoLogin(page, "Member");
    const res = await page.request.get(`/api/squads/${await squadId()}/qr`);
    expect(res.status()).toBe(403);
  });

  test("member scans: +points, the row fills, a second scan says already in", async ({ page, browser }) => {
    const leader = await mobile(browser);
    await demoLogin(leader.page, "Leader");
    const token = await freshToken(leader.page);

    await demoLogin(page, "Member");
    await gotoSettled(page, `/c?t=${encodeURIComponent(token)}`);
    const success = page.getByTestId("checkin-success");
    await expect(success).toBeVisible();
    await expect(success.getByRole("status").first()).toHaveText(/^\+1[05] · (Fajr|Dhuhr|Asr|Maghrib|Isha|Taraweeh) in jama'ah 🌙/);
    await expect(success.getByRole("list", { name: /^Saff: \d+ of \d+ in the row$/ })).toBeVisible();
    await expect(success.getByText("You", { exact: true })).toBeVisible();
    await expect(success.locator("figure")).toBeVisible();

    const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
    const rows = await db.checkIn.findMany({ where: { slotId, userId: yusuf.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].method).toBe("QR");

    await gotoSettled(page, `/c?t=${encodeURIComponent(token)}`);
    await expect(page.getByTestId("checkin-success")).toContainText("Already in the row");
    expect(await db.checkIn.count({ where: { slotId, userId: yusuf.id } })).toBe(1);

    // The leader's live list shows him on the next refresh
    await gotoSettled(leader.page, "/checkin");
    await expect(leader.page.getByTestId("live-list")).toContainText("Yusuf Khan");
    await leader.ctx.close();
  });

  test("a forged code is rejected and writes nothing", async ({ page, browser }) => {
    const leader = await mobile(browser);
    await demoLogin(leader.page, "Leader");
    const token = await freshToken(leader.page);
    await leader.ctx.close();

    const [id, step, sig] = token.split(".");
    const forged = `${id}.${step}.${(sig[0] === "A" ? "B" : "A") + sig.slice(1)}`;
    await formLogin(page, "ibrahim@demo.saff.app", DEMO_PASSWORD);
    await page.waitForURL("**/home");
    await gotoSettled(page, `/c?t=${encodeURIComponent(forged)}`);
    await expect(page.getByTestId("checkin-failure")).toHaveAttribute("data-reason", "forged");
    await expect(page.getByTestId("checkin-failure").getByRole("alert")).toHaveText("That code isn't from your leader");
    const ibrahim = await db.user.findUniqueOrThrow({ where: { email: "ibrahim@demo.saff.app" } });
    expect(await db.checkIn.count({ where: { slotId, userId: ibrahim.id } })).toBe(0);
  });

  test("a code signed 90 seconds ago is expired and writes nothing", async ({ page }) => {
    expect(slotId).not.toBe("");
    const old = signToken(slotId, Date.now() - 90_000);
    await formLogin(page, "ibrahim@demo.saff.app", DEMO_PASSWORD);
    await page.waitForURL("**/home");
    await gotoSettled(page, `/c?t=${encodeURIComponent(old)}`);
    await expect(page.getByTestId("checkin-failure")).toHaveAttribute("data-reason", "expired");
    await expect(page.getByTestId("checkin-failure").getByRole("alert")).toHaveText("Code expired. Ask for a fresh one");
    const ibrahim = await db.user.findUniqueOrThrow({ where: { email: "ibrahim@demo.saff.app" } });
    expect(await db.checkIn.count({ where: { slotId, userId: ibrahim.id } })).toBe(0);
  });

  test("roll call marks a member present and the leader can take him off again", async ({ page }) => {
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/checkin?tab=rollcall");
    const list = page.getByRole("list", { name: "Roll call" });
    await list.getByRole("checkbox", { name: /Ibrahim Rahman/ }).click();
    await page.getByRole("button", { name: "Mark 1 present" }).click();
    await expect(page.getByText("1 marked present")).toBeVisible();
    const ibrahim = await db.user.findUniqueOrThrow({ where: { email: "ibrahim@demo.saff.app" } });
    await expect.poll(async () => (await db.checkIn.findFirst({ where: { slotId, userId: ibrahim.id } }))?.method).toBe("ROLLCALL");

    await page.getByRole("tab", { name: "Live code" }).click();
    await page.getByRole("button", { name: "Remove Ibrahim Rahman from this check-in" }).click();
    await expect.poll(async () => (await db.checkIn.findFirst({ where: { slotId, userId: ibrahim.id } }))?.removedAt).not.toBeNull();
    await expect(page.getByTestId("live-list")).not.toContainText("Ibrahim Rahman");
  });

  test("school prayer room: member requests, the MSA lead confirms for 5 points", async ({ page, browser }) => {
    test.skip(!flags.schoolCheckin, "FEATURE_SCHOOL_CHECKIN off");
    // Yusuf asks for Asr at school
    await demoLogin(page, "Member");
    await gotoSettled(page, "/checkin/school");
    await page.getByRole("button", { name: /^Asr/ }).click();
    await expect(page.getByText("Sent. Your MSA lead confirms Asr today")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Asr/ })).toBeDisabled();
    await expect(page.getByTestId("msa-queue")).toHaveCount(0);

    // Adam is the MSA lead: he sees Yusuf's and Hamza's (seeded) requests
    const adam = await mobile(browser);
    await formLogin(adam.page, "adam@demo.saff.app", DEMO_PASSWORD);
    await adam.page.waitForURL("**/home");
    await gotoSettled(adam.page, "/checkin/school");
    const queue = adam.page.getByTestId("msa-queue");
    await expect(queue).toContainText("Hamza Siddiqui");
    await queue.getByRole("button", { name: "Confirm Yusuf Khan" }).click();
    await expect(adam.page.getByText("Confirmed: +5 to Yusuf for Asr at school")).toBeVisible();
    await adam.ctx.close();

    const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
    await expect
      .poll(async () => (await db.checkIn.findFirst({ where: { userId: yusuf.id, method: "SCHOOL", createdAt: { gte: started } } }))?.points)
      .toBe(5);
    await db.schoolCheckInRequest.deleteMany({ where: { userId: yusuf.id } });
  });

  test("demo scan button checks a member in on one phone", async ({ page }) => {
    await formLogin(page, "zayd@demo.saff.app", DEMO_PASSWORD);
    await page.waitForURL("**/home");
    await gotoSettled(page, "/checkin");
    await page.getByRole("button", { name: "Demo: scan the leader's code" }).click();
    await page.waitForURL("**/c?t=*");
    await expect(page.getByTestId("checkin-success")).toBeVisible();
    const zayd = await db.user.findUniqueOrThrow({ where: { email: "zayd@demo.saff.app" } });
    expect(await db.checkIn.count({ where: { slotId, userId: zayd.id } })).toBe(1);
  });
});
