import { PrismaClient, type Ride } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { signRideLinkToken } from "../src/lib/ride-link-token";
import { ridesOn } from "./flags";
import { DEMO_PASSWORD, demoLogin, formLogin, gotoSettled, settle } from "./helpers";

test.skip(!ridesOn, "FEATURE_RIDES and FEATURE_PARENT_ROLE needed");

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const started = new Date();
let seededRide: Ride | null = null;

async function loginAs(page: Page, who: "faisal" | "imran" | "omar") {
  const id = who === "omar" ? "omar.k" : `${who}@demo.saff.app`;
  await formLogin(page, id, DEMO_PASSWORD);
  await page.waitForURL("**/home");
  await settle(page);
}

async function users() {
  const [tariq, faisal, imran, omar] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { email: "parent@demo.saff.app" } }),
    db.user.findUniqueOrThrow({ where: { email: "faisal@demo.saff.app" } }),
    db.user.findUniqueOrThrow({ where: { email: "imran@demo.saff.app" } }),
    db.user.findUniqueOrThrow({ where: { username: "omar.k" } }),
  ]);
  return { tariq, faisal, imran, omar };
}

test.beforeAll(async () => {
  // Park the seeded "Omar to tonight's Isha" ride so the spec can ask for a fresh one
  const { omar } = await users();
  seededRide = await db.ride.findFirst({ where: { childId: omar.id, createdAt: { lt: started } } });
  if (seededRide) await db.ride.update({ where: { id: seededRide.id }, data: { status: "CANCELLED" } });
});

test.afterAll(async () => {
  const { tariq, faisal, imran } = await users();
  const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
  await db.ride.deleteMany({ where: { createdAt: { gte: started } } });
  if (seededRide) await db.ride.update({ where: { id: seededRide.id }, data: { status: seededRide.status } });
  await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: s.id } } });
  await db.prayerSlot.updateMany({ where: { squadId: s.id }, data: { demoOpenUntil: null } });
  await db.parentScan.deleteMany({ where: { OR: [{ scannerId: imran.id }, { scannedId: imran.id }] } });
  await db.parentLink.deleteMany({ where: { OR: [{ parentAId: imran.id }, { parentBId: imran.id }] } });
  await db.parentLink.updateMany({ where: { OR: [{ parentAId: tariq.id }, { parentAId: faisal.id }] }, data: { blockedById: null } });
  await db.$disconnect();
});

test("Saath Chalo: Tariq asks → Faisal offers → Tariq approves → picked up → Omar's check-in → at masjid → dropped home", async ({ page }) => {
  test.setTimeout(120_000);
  const { omar } = await users();

  // Leader opens the demo window so Omar can check in later
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/checkin");
  const sw = page.getByRole("switch", { name: "Demo: open window now" });
  if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
  await expect(page.getByTestId("live-qr")).toBeVisible();
  const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
  const { slotId } = await (await page.request.get(`/api/squads/${s.id}/qr`)).json();

  // Tariq asks for a ride for Omar to that prayer
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rides");
  await expect(page.getByText("No chat, no live tracking.")).toBeVisible();
  await page.getByRole("radiogroup", { name: "Child" }).getByRole("radio", { name: "Omar" }).click();
  await page.locator(`[data-slot-id="${slotId}"]`).click();
  await page.getByRole("button", { name: "Ask for a ride for Omar" }).click();
  await expect(page.getByText("Asked. Parents you've met in person can offer now")).toBeVisible();
  await expect.poll(async () => (await db.ride.findFirst({ where: { childId: omar.id, slotId, createdAt: { gte: started } } }))?.status).toBe("REQUESTED");
  const rideId = (await db.ride.findFirstOrThrow({ where: { childId: omar.id, slotId, createdAt: { gte: started } } })).id;
  const status = async () => (await db.ride.findUniqueOrThrow({ where: { id: rideId } })).status;

  // Imran isn't connected to Tariq, so he never sees the request
  await loginAs(page, "imran");
  await gotoSettled(page, "/rides");
  await expect(page.getByRole("button", { name: "I can take them" })).toHaveCount(0);

  // Faisal (met Tariq in person) offers
  await loginAs(page, "faisal");
  await gotoSettled(page, "/rides");
  const card = page.getByTestId("ride-card").filter({ hasText: "Omar to" });
  await card.getByRole("button", { name: "I can take them" }).click();
  await expect.poll(status).toBe("OFFERED");

  // Tariq approves this ride
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rides");
  await page.getByTestId("ride-card").filter({ hasText: "Driver: Faisal Rahman" }).getByRole("button", { name: "Approve Faisal" }).click();
  await expect.poll(status).toBe("APPROVED");

  // Faisal picks Omar up
  await loginAs(page, "faisal");
  await gotoSettled(page, "/rides");
  await page.getByRole("button", { name: "Picked up Omar" }).click();
  await expect.poll(status).toBe("PICKED_UP");

  // Omar checks in at the masjid → the ride moves to At masjid by itself
  await loginAs(page, "omar");
  await gotoSettled(page, "/checkin");
  await page.getByRole("button", { name: "Demo: scan the leader's code" }).click();
  await page.waitForURL("**/c?t=*");
  await expect(page.getByTestId("checkin-success")).toBeVisible();
  await expect.poll(status).toBe("AT_MASJID");

  // Faisal drops him home; the timeline has every step stamped
  await loginAs(page, "faisal");
  await gotoSettled(page, "/rides");
  const driving = page.getByTestId("ride-card").filter({ hasText: "Omar to" });
  await expect(driving).toHaveAttribute("data-status", "AT_MASJID");
  await driving.getByRole("button", { name: "Dropped home" }).click();
  await expect.poll(status).toBe("DROPPED_HOME");
  const done = await db.ride.findUniqueOrThrow({ where: { id: rideId } });
  expect(Object.keys(done.timeline as object).sort()).toEqual(["APPROVED", "AT_MASJID", "DROPPED_HOME", "OFFERED", "PICKED_UP", "REQUESTED"].sort());
  await expect(page.getByTestId("ride-log")).toContainText("Home ✓");
});

test("parents connect by scanning in person; forged and one-way scans don't verify", async ({ page }) => {
  const { tariq, imran } = await users();

  // Imran scans a forged code
  await loginAs(page, "imran");
  await gotoSettled(page, `/rides/connect/scan?t=${tariq.id}.${Date.now() + 60_000}.${"A".repeat(22)}`);
  await expect(page.getByTestId("scan-result")).toContainText("That code isn't a Saath Chalo code");

  // Imran scans Tariq's real code: one-way, not verified yet
  await gotoSettled(page, `/rides/connect/scan?t=${encodeURIComponent(signRideLinkToken(tariq.id, Date.now()))}`);
  await expect(page.getByTestId("scan-result")).toContainText("Scanned Tariq's code");
  const [a, b] = [tariq.id, imran.id].sort();
  expect((await db.parentLink.findUniqueOrThrow({ where: { parentAId_parentBId: { parentAId: a, parentBId: b } } })).verifiedAt).toBeNull();

  // Tariq scans Imran back: verified
  await demoLogin(page, "Parent");
  await gotoSettled(page, `/rides/connect/scan?t=${encodeURIComponent(signRideLinkToken(imran.id, Date.now()))}`);
  await expect(page.getByTestId("scan-result")).toContainText("Connected with Imran ✓");
  expect((await db.parentLink.findUniqueOrThrow({ where: { parentAId_parentBId: { parentAId: a, parentBId: b } } })).verifiedAt).not.toBeNull();
  await gotoSettled(page, "/rides");
  await expect(page.getByTestId("connections")).toContainText("Imran Siddiqui");

  // Tariq's own code shows on /rides/connect
  await gotoSettled(page, "/rides/connect");
  await expect(page.getByTestId("connect-qr")).toBeVisible();
});

test("a block hides requests both ways", async ({ page }) => {
  const { omar } = await users();
  // Faisal blocks Tariq
  await loginAs(page, "faisal");
  await gotoSettled(page, "/rides");
  await page.getByRole("button", { name: "Block Tariq Khan" }).click();
  await expect(page.getByText("Blocked. You won't see each other's rides")).toBeVisible();

  // Tariq asks for a ride; Faisal doesn't see it
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rides");
  await page.getByRole("radiogroup", { name: "Child" }).getByRole("radio", { name: "Omar" }).click();
  await page.getByRole("radiogroup", { name: "Prayer" }).getByRole("radio").last().click();
  await page.getByRole("button", { name: "Ask for a ride for Omar" }).click();
  await expect.poll(async () => db.ride.count({ where: { childId: omar.id, status: "REQUESTED", createdAt: { gte: started } } })).toBe(1);

  await loginAs(page, "faisal");
  await gotoSettled(page, "/rides");
  await expect(page.getByRole("button", { name: "I can take them" })).toHaveCount(0);
  await page.getByRole("button", { name: "Unblock Tariq Khan" }).click();
  await expect(page.getByRole("button", { name: "I can take them" })).toHaveCount(1);
});
