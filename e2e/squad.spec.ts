import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { demoButtonName, E2E_DOMAIN, settle } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const LONDON = { lat: 51.5174, lng: -0.0652 };

function londonKey(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function londonHHMM(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

test.afterAll(async () => {
  const users = await db.user.findMany({ where: { email: { endsWith: `@${E2E_DOMAIN}` } }, select: { id: true } });
  await db.squad.deleteMany({ where: { leaderId: { in: users.map((u) => u.id) } } });
  await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  await db.$disconnect();
});

test.describe.serial("leader creates a squad", () => {
  const email = `leader-${Date.now()}@${E2E_DOMAIN}`;

  test("signs up as a leader, fills the simple form, tweaks Advanced and lands on the invite", async ({ page }) => {
    await page.goto("/signup?next=/squad/new");
    await page.getByText("18+").click();
    await page.getByLabel("Your name").fill("Test Leader");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("good-password-1");
    await page.getByText("Youth", { exact: true }).click();
    await page.getByText("Leader", { exact: true }).click();
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/squad/new");
    await settle(page);

    // Only three boxes are on show; Advanced starts closed
    await expect(page.getByTestId("advanced")).not.toHaveAttribute("open");
    await page.getByRole("button", { name: "Create squad" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Add a squad name" })).toBeVisible();
    await page.getByLabel("Squad name").fill("E2E Whitechapel Squad");
    await page.getByLabel("Masjid", { exact: true }).fill("East London Mosque");
    await page.getByLabel("Meeting point").fill("Whitechapel Station, Exit 2");
    await expect(page.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=Whitechapel%20Station%2C%20Exit%202%2C%20London",
    );
    await expect(page.getByText("Prayer times for London, filled in for you.")).toBeVisible();

    // Advanced: London defaults to Moonsighting + Hanafi; Isha iqamah 15 → 20
    await page.getByText("Advanced", { exact: true }).click();
    await expect(page.getByTestId("advanced")).toHaveAttribute("open");
    await expect(page.getByRole("radio", { name: /Moonsighting/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /Hanafi/ })).toBeChecked();
    await page.getByRole("button", { name: "Isha iqamah later" }).click();
    await expect(page.getByRole("group", { name: "Isha iqamah offset" })).toContainText("+20 min");
    await expect(page.getByRole("checkbox", { name: "Maghrib" }).first()).toBeChecked();
    await expect(page.getByLabel("Challenge name")).toHaveValue("Ramadan 1448 Jama'ah Challenge");
    await page.getByRole("button", { name: "Create squad" }).click();

    await page.waitForURL("**/squad/invite?new=1");
    await expect(page.getByRole("heading", { name: "Your squad is live 🌙" })).toBeVisible();
    const code = (await page.getByTestId("invite-code").textContent())!.trim();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const wa = await page.getByRole("link", { name: "Share on WhatsApp" }).getAttribute("href");
    expect(decodeURIComponent(wa!)).toContain(`/join/${code}`);

    const squad = await db.squad.findUniqueOrThrow({ where: { inviteCode: code }, include: { challenges: true } });
    expect(squad).toMatchObject({ timezone: "Europe/London", method: "MOONSIGHTING", asrSchool: "HANAFI", latitude: LONDON.lat });
    expect(squad.iqamahOffsets).toMatchObject({ ISHA: 20 });
    expect(squad.challenges[0]).toMatchObject({ startDate: "2027-02-08", days: 30, taraweeh: true, eidDate: "2027-03-09" });
  });

  test("today's adhan times match Aladhan and a reload reuses the cached day", async ({ page, request }) => {
    const leader = await db.user.findUniqueOrThrow({ where: { email } });
    const squad = await db.squad.findFirstOrThrow({ where: { leaderId: leader.id } });
    const today = londonKey();
    const [y, m, d] = today.split("-");
    const res = await request.get(
      `https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${LONDON.lat}&longitude=${LONDON.lng}&method=15&school=1`,
    );
    const timings = (await res.json()).data.timings as Record<string, string>;
    const slots = await db.prayerSlot.findMany({ where: { squadId: squad.id, date: today } });
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      if (s.prayer === "TARAWEEH") continue;
      const name = s.prayer[0] + s.prayer.slice(1).toLowerCase();
      expect(londonHHMM(s.adhanAt), `${s.prayer} adhan`).toBe(timings[name].slice(0, 5));
    }
    const isha = slots.find((s) => s.prayer === "ISHA")!;
    expect(isha.iqamahAt.getTime() - isha.adhanAt.getTime()).toBe(20 * 60_000);

    const before = await db.prayerDay.findUniqueOrThrow({ where: { squadId_date: { squadId: squad.id, date: today } } });
    await page.goto("/login");
    await page.getByLabel("Email or username").fill(email);
    await page.getByLabel("Password").fill("good-password-1");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL("**/home");
    await settle(page);
    await expect(page.getByTestId("next-prayer")).toBeVisible();
    await page.reload();
    await settle(page);
    await expect(page.getByTestId("next-prayer")).toBeVisible();
    const after = await db.prayerDay.findMany({ where: { squadId: squad.id, date: today } });
    expect(after).toHaveLength(1);
    expect(after[0].fetchedAt.getTime()).toBe(before.fetchedAt.getTime());

    // Leader home shows the leader tools and the challenge countdown
    await expect(page.getByRole("link", { name: "Open check-in" })).toBeVisible();
    await expect(page.getByTestId("challenge-countdown")).toContainText("days to Ramadan");
  });

  test("settings save new offsets and re-time today's slots", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email or username").fill(email);
    await page.getByLabel("Password").fill("good-password-1");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL("**/home");
    await page.goto("/squad/settings");
    await settle(page);
    await page.getByText("Advanced", { exact: true }).click();
    await page.getByRole("button", { name: "Isha iqamah later" }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Saved. Today's times are updated.")).toBeVisible();
    const leader = await db.user.findUniqueOrThrow({ where: { email } });
    const squad = await db.squad.findFirstOrThrow({ where: { leaderId: leader.id } });
    expect(squad.iqamahOffsets).toMatchObject({ ISHA: 25 });
    const isha = await db.prayerSlot.findFirst({ where: { squadId: squad.id, date: londonKey(), prayer: "ISHA" } });
    if (isha) expect(isha.iqamahAt.getTime() - isha.adhanAt.getTime()).toBe(25 * 60_000);
  });
});

test("a leader creates a squad with just the three boxes, using the default times", async ({ page }) => {
  const quick = `quick-${Date.now()}@${E2E_DOMAIN}`;
  await page.goto("/signup?next=/squad/new");
  await page.getByText("18+").click();
  await page.getByLabel("Your name").fill("Quick Leader");
  await page.getByLabel("Email").fill(quick);
  await page.getByLabel("Password").fill("good-password-1");
  await page.getByText("Youth", { exact: true }).click();
  await page.getByText("Leader", { exact: true }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/squad/new");
  await settle(page);
  await page.getByLabel("Squad name").fill("E2E Quick Squad");
  await page.getByLabel("Masjid", { exact: true }).fill("East London Mosque");
  await page.getByLabel("Meeting point").fill("Masjid gate");
  await page.getByRole("button", { name: "Create squad" }).click();
  await page.waitForURL("**/squad/invite?new=1");
  const code = (await page.getByTestId("invite-code").textContent())!.trim();
  const squad = await db.squad.findUniqueOrThrow({ where: { inviteCode: code } });
  expect(squad).toMatchObject({ timezone: "Europe/London", method: "MOONSIGHTING", meetPoint: "Masjid gate" });
  expect(squad.iqamahOffsets).toMatchObject({ FAJR: 20, ISHA: 15 });
});

test.describe("leader-only pages", () => {
  test("a member can't open squad creation or settings", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: demoButtonName("Member") }).click();
    await page.waitForURL("**/home");
    await page.goto("/squad/new");
    await expect(page).toHaveURL(/\/home$/);
    await page.goto("/squad/settings");
    await expect(page).toHaveURL(/\/home$/);
    await page.goto("/squad/invite");
    await expect(page).toHaveURL(/\/home$/);
  });

  test("logged-out visitors are sent to login", async ({ page }) => {
    await page.goto("/squad/new");
    await expect(page).toHaveURL(/\/login\?next=%2Fsquad%2Fnew/);
  });
});
