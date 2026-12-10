import { expect, test, type Page } from "@playwright/test";
import { signToken } from "../src/lib/qr-token";
import { flags, ridesOn } from "./flags";
import { applyTheme, DEMO_PASSWORD, demoLogin, formLogin, settle, shoot, THEMES } from "./helpers";

// Visual proof per screen at 390x844, dark + light. Always viewport-only (never fullPage);
// long screens use scrollSteps for extra viewport shots. Hidden features are shot only when on.

const MOODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;

/** Viewport screenshot in both themes after `prepare` (which runs on a freshly loaded page). */
async function shootAfter(page: Page, name: string, path: string, prepare: () => Promise<void>) {
  for (const theme of THEMES) {
    await applyTheme(page, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForFunction((t) => document.documentElement.classList.contains(t) && document.documentElement.dataset.hydrated === "true", theme);
    await prepare();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `artifacts/screenshots/${name}-${theme}.png`, fullPage: false });
  }
}

test.describe("design system", () => {
  for (const mood of MOODS) {
    test(`/design ${mood}`, async ({ page }) => {
      await shoot(page, `design-${mood}`, `/design?mood=${mood}`);
      await expect(page.locator("body")).toHaveAttribute("data-prayer", mood);
    });
  }
});

test.describe("welcome and auth", () => {
  test("/ welcome, all three steps", async ({ page }) => {
    await shoot(page, "welcome-1", "/");
    await shootAfter(page, "welcome-2", "/", () => page.getByRole("button", { name: "Next card" }).click());
    await shootAfter(page, "welcome-3", "/", () => page.getByRole("button", { name: /Card 3/ }).click());
  });

  test("/login and /signup", async ({ page }) => {
    await shoot(page, "login", "/login", { scrollSteps: 1 });
    await shoot(page, "signup", "/signup");
    await shootAfter(page, "signup-adult", "/signup", () => page.getByText("18+").click());
    if (!flags.parentRole) await shootAfter(page, "signup-under13", "/signup", () => page.getByText("Under 13").click());
  });
});

test.describe("Youth", () => {
  const started = new Date();
  let db: import("@prisma/client").PrismaClient;

  test.beforeAll(async () => {
    const { PrismaClient } = await import("@prisma/client");
    db = new PrismaClient();
  });

  test.afterAll(async () => {
    const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
    await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: s.id } } });
    await db.prayerSlot.updateMany({ where: { squadId: s.id }, data: { demoOpenUntil: null } });
    await db.$disconnect();
  });

  test("home, squad, check-in, /c, rewards, Eid, me, join", async ({ page }) => {
    test.setTimeout(300_000);
    // Leader opens the demo window so /c has a live slot
    await demoLogin(page, "Leader");
    await page.goto("/checkin");
    await settle(page);
    const sw = page.getByRole("switch", { name: "Demo: open window now" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await expect(page.locator("[data-testid=live-qr]:visible")).toHaveCount(1, { timeout: 45_000 });
    const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
    const slotId = (await (await page.request.get(`/api/squads/${s.id}/qr`)).json()).slotId as string;

    await demoLogin(page, "Youth");
    await shoot(page, "youth-home", "/home", { scrollSteps: 2 });
    await shoot(page, "youth-squad-row", "/squad?tab=saff", { scrollSteps: 1 });
    await shoot(page, "youth-squad-leaderboard", "/squad?tab=leaderboard", { scrollSteps: 1 });
    if (flags.squadVsSquad) await shoot(page, "youth-squad-versus", "/squad?tab=versus");
    await shoot(page, "youth-checkin", "/checkin", { scrollSteps: 1 });
    const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
    for (const theme of THEMES) {
      await db.checkIn.deleteMany({ where: { slotId, userId: yusuf.id } });
      await applyTheme(page, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto(`/c?t=${encodeURIComponent(signToken(slotId, Date.now()))}`);
      await expect(page.getByTestId("checkin-success")).toBeVisible();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `artifacts/screenshots/youth-c-success-${theme}.png`, fullPage: false });
    }
    await shoot(page, "youth-c-failure", `/c?t=${encodeURIComponent(signToken(slotId, Date.now() - 90_000))}`);
    await shoot(page, "youth-rewards", "/rewards", { scrollSteps: 1 });
    await shoot(page, "youth-eid-preview", "/rewards/eid?preview=1", { scrollSteps: 1 });
    const png = await (await page.request.get(`/api/certificate/${yusuf.id}`)).body();
    const { writeFile } = await import("node:fs/promises");
    await writeFile("artifacts/screenshots/certificate.png", png);
    await shoot(page, "youth-me", "/me", { scrollSteps: 1 });
    await shoot(page, "wall", "/wall", { scrollSteps: 1 });
    await shoot(page, "join-public", "/join/ELFAJR");
  });
});

test.describe("Leader", () => {
  test("home, new squad (collapsed and Advanced), dashboard, live QR, roll call, invite", async ({ page }) => {
    test.setTimeout(300_000);
    await demoLogin(page, "Leader");
    await shoot(page, "leader-home", "/home", { scrollSteps: 1 });
    await shoot(page, "leader-squad-new", "/squad/new");
    await shootAfter(page, "leader-squad-new-advanced", "/squad/new", async () => {
      await page.getByText("Advanced", { exact: true }).click();
      await page.getByRole("heading", { name: "Iqamah times" }).scrollIntoViewIfNeeded();
    });
    await shoot(page, "leader-dashboard", "/squad/leader", { scrollSteps: 1 });
    await shoot(page, "leader-checkin-qr", "/checkin");
    await shoot(page, "leader-rollcall", "/checkin?tab=rollcall");
    await shoot(page, "leader-invite", "/squad/invite");
    await shoot(page, "leader-rewards", "/rewards");
    // Logged-in 404: an unknown URL (and, with rides off, /rides)
    await shoot(page, "not-found", ridesOn ? "/no-such-page" : "/rides");
    if (flags.bonusPoints) {
      await shootAfter(page, "leader-bonus-sheet", "/squad/leader", async () => {
        await page.getByRole("list", { name: "Award a bonus" }).getByRole("button", { name: /Yusuf Khan/ }).click();
      });
    } else {
      await shootAfter(page, "leader-excuse-sheet", "/squad/leader", async () => {
        await page.getByRole("list", { name: "Excuse a day" }).getByRole("button", { name: /Yusuf Khan/ }).click();
      });
    }
  });
});

test.describe("Supporter", () => {
  test("home, rewards, offer a gift (each tile), Eid", async ({ page }) => {
    test.setTimeout(300_000);
    await demoLogin(page, "Supporter");
    await shoot(page, "supporter-home", "/home");
    await shoot(page, "supporter-rewards", "/rewards", { scrollSteps: 1 });
    await shoot(page, "supporter-offer", "/rewards/new");
    for (const gift of ["Eidi", "Iftar", "Suhoor"]) {
      await shootAfter(page, `supporter-offer-${gift.toLowerCase()}`, "/rewards/new", async () => {
        await page.getByRole("radiogroup", { name: "Gift" }).getByRole("radio", { name: new RegExp(`^${gift}`) }).click();
        await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
        await page.getByText("More options").click();
        await page.getByRole("heading", { name: "Describe it" }).scrollIntoViewIfNeeded();
      });
    }
    await shoot(page, "supporter-eid", "/rewards/eid?preview=1");
  });
});

test.describe("switched-on features", () => {
  test("parent, partner, rides and school screens", async ({ page }) => {
    test.skip(!flags.parentRole && !flags.partnerRole && !flags.schoolCheckin, "all off");
    test.setTimeout(300_000);
    if (flags.parentRole) {
      await demoLogin(page, "Parent");
      await shoot(page, "parent-home", "/home");
      await shoot(page, "parent-children", "/me/children");
      await shoot(page, "parent-role", "/me/role");
      if (ridesOn) {
        await shoot(page, "rides-parent", "/rides", { scrollSteps: 1 });
        await shoot(page, "rides-connect", "/rides/connect");
        await formLogin(page, "faisal@demo.saff.app", DEMO_PASSWORD);
        await page.waitForURL("**/home");
        await shoot(page, "rides-driver", "/rides");
      }
    }
    if (flags.partnerRole) {
      await demoLogin(page, "Partner");
      await shoot(page, "partner-rewards", "/rewards");
    }
    if (flags.schoolCheckin) {
      await demoLogin(page, "Youth");
      await shoot(page, "youth-school", "/checkin/school");
    }
  });
});
