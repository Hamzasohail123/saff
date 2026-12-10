import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { allOff, allOn, flags, ridesOn } from "./flags";
import { demoButtonName, demoLogin, gotoSettled } from "./helpers";

/**
 * Feature switches end to end (SAFF_SIMPLIFY.md §2). The "off" block runs with the default
 * .env; the "on" block runs under `npm run test:e2e:all-on`. The server actions' refusals
 * are covered without a server in src/server/actions/feature-gates.test.ts.
 */
const db = new PrismaClient();
const NOTE = "e2e-features bonus";

test.afterAll(async () => {
  await db.bonusAward.deleteMany({ where: { note: NOTE } });
  await db.$disconnect();
});

const GATED: { path: string; heading: RegExp; on: boolean }[] = [
  { path: "/rides", heading: /Saath Chalo/, on: ridesOn },
  { path: "/rides/connect", heading: /Connect with a parent/i, on: ridesOn },
  { path: "/checkin/school", heading: /School prayer room/, on: flags.schoolCheckin },
  { path: "/me/children", heading: /Your children/, on: flags.parentRole },
];

async function expectNotFound(page: Page, path: string, heading: RegExp) {
  // Not gotoSettled: notFound() inside the streamed (app) layout leaves an empty hidden segment behind
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await expect(page.getByRole("heading", { name: heading })).toHaveCount(0);
}

function londonToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Adds a 6-point bonus for Yusuf today, straight into the database (as if awarded while the switch was on). */
async function addBonus() {
  const squad = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
  const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
  await db.bonusAward.create({
    data: { squadId: squad.id, userId: yusuf.id, date: londonToday(), category: "HELPED", points: 6, note: NOTE, byLeaderId: squad.leaderId },
  });
}

async function yusufNumbers(page: Page) {
  await gotoSettled(page, "/home");
  const today = Number(await page.getByTestId("today-points").textContent());
  await gotoSettled(page, "/squad?tab=leaderboard");
  const board = Number(await page.getByTestId("leaderboard-me").locator("span.font-heading").textContent());
  return { today, board };
}

test.describe("with every switch off (default)", () => {
  test.skip(!allOff, "some FEATURE_* switches are on");

  test("the demo switcher shows only Leader, Youth and Supporter", async ({ page }) => {
    await gotoSettled(page, "/login");
    const buttons = page.getByRole("button", { name: /^Enter as / });
    await expect(buttons).toHaveCount(3);
    await expect(buttons).toHaveText([/Enter as Leader/, /Enter as Youth/, /Enter as Supporter/]);
  });

  test("switched-off pages render Page not found (noindex) for a leader and a parent account", async ({ page }) => {
    await demoLogin(page, "Leader");
    for (const g of GATED) await expectNotFound(page, g.path, g.heading);
    // The Parent account (now shown as a Supporter) can't reach them either
    await page.goto("/login");
    await page.getByLabel("Email or username").fill("parent@demo.saff.app");
    await page.getByLabel("Password").fill(process.env.DEMO_PASSWORD || "saff-demo-2026");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL("**/home");
    await expect(page.getByTestId("active-role")).toHaveText("Supporter (Ansar)");
    for (const g of GATED) await expectNotFound(page, g.path, g.heading);
  });

  test("hidden features leave no buttons, cards or tabs behind", async ({ page }) => {
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/squad/leader");
    await expect(page.getByRole("heading", { name: "Gifts to approve" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Award a bonus" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Excuse a day (private)" })).toBeVisible();

    await demoLogin(page, "Youth");
    await gotoSettled(page, "/squad");
    await expect(page.getByRole("tab", { name: /vs squads/ })).toHaveCount(0);
    await expect(page.getByTestId("comeback")).toHaveCount(0);
    await gotoSettled(page, "/home");
    await expect(page.getByTestId("forfeit-card")).toHaveCount(0);
    await gotoSettled(page, "/checkin");
    await expect(page.getByRole("link", { name: /Prayed at school or uni/ })).toHaveCount(0);
    await gotoSettled(page, "/me");
    await expect(page.getByRole("link", { name: /Saath Chalo|Your children/ })).toHaveCount(0);
    await gotoSettled(page, "/squad?tab=versus");
    await expect(page.getByTestId("squad-vs-squad")).toHaveCount(0);
  });

  test("a disabled server action is refused: demo login as Parent", async ({ page }) => {
    // No button is shown, so post the role the way a crafted request would
    await gotoSettled(page, "/login");
    await page.evaluate(() => {
      const b = [...document.querySelectorAll<HTMLButtonElement>("button[name=role]")].find((x) => x.value === "ANSAR")!;
      b.value = "PARENT";
      b.click();
    });
    await expect(page.getByRole("alert").filter({ hasText: "This feature is switched off" })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("totals leave bonus points out: today's points and the leaderboard don't move", async ({ page }) => {
    await demoLogin(page, "Youth");
    const before = await yusufNumbers(page);
    await addBonus();
    expect(await yusufNumbers(page)).toEqual(before);
  });
});

test.describe("with every switch on", () => {
  test.skip(!allOn, "not every FEATURE_* switch is on");

  test("the demo switcher shows all five roles", async ({ page }) => {
    await gotoSettled(page, "/login");
    await expect(page.getByRole("button", { name: /^Enter as / })).toHaveCount(5);
    for (const r of ["Leader", "Youth", "Supporter", "Parent", "Partner"] as const) await expect(page.getByRole("button", { name: demoButtonName(r) })).toBeVisible();
  });

  test("switched-on pages load for the roles that use them", async ({ page }) => {
    await demoLogin(page, "Parent");
    for (const g of GATED.filter((x) => x.path !== "/checkin/school")) {
      await gotoSettled(page, g.path);
      await expect(page.getByRole("heading", { name: "Page not found" })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: g.heading }).first()).toBeVisible();
    }
    await demoLogin(page, "Youth");
    await gotoSettled(page, "/checkin/school");
    await expect(page.getByRole("heading", { name: "Page not found" })).toHaveCount(0);
    await gotoSettled(page, "/checkin");
    await expect(page.getByRole("link", { name: /Prayed at school or uni/ })).toBeVisible();
    await gotoSettled(page, "/squad");
    await expect(page.getByRole("tab", { name: /vs squads/ })).toBeVisible();
    await demoLogin(page, "Leader");
    await gotoSettled(page, "/squad/leader");
    await expect(page.getByRole("heading", { name: "Award a bonus" })).toBeVisible();
  });

  test("totals include bonus points: today's points and the leaderboard go up by the bonus", async ({ page }) => {
    await demoLogin(page, "Youth");
    const before = await yusufNumbers(page);
    await addBonus();
    expect(await yusufNumbers(page)).toEqual({ today: before.today + 6, board: before.board + 6 });
  });
});
