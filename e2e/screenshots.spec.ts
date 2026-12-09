import { expect, test } from "@playwright/test";
import { signToken } from "../src/lib/qr-token";
import { applyTheme, DEMO_PASSWORD, demoLogin, formLogin, shoot, THEMES } from "./helpers";

// Visual proof per screen at 390x844, dark + light. Later FEATs append screens here.

const MOODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;

test.describe("design system", () => {
  for (const mood of MOODS) {
    test(`/design ${mood}`, async ({ page }) => {
      await shoot(page, `design-${mood}`, `/design?mood=${mood}`);
      await expect(page.locator("body")).toHaveAttribute("data-prayer", mood);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Check-in" })).toBeVisible();
    });
  }

  test("/offline", async ({ page }) => {
    await shoot(page, "offline", "/offline");
  });

  // Lower parts of the gallery: scroll and take more viewport shots (never fullPage).
  test("/design scrolled", async ({ page }) => {
    await shoot(page, "design-scroll", "/design?mood=isha", { scrollSteps: 3 });
  });
});

test.describe("auth screens", () => {
  test("/ welcome", async ({ page }) => {
    await shoot(page, "welcome", "/");
  });

  test("/login", async ({ page }) => {
    await shoot(page, "login", "/login", { scrollSteps: 1 });
  });

  test("/signup", async ({ page }) => {
    await shoot(page, "signup", "/signup");
  });

  test("/me/role as a demo parent", async ({ page }) => {
    await demoLogin(page, "Parent");
    await shoot(page, "me-role", "/me/role");
  });
});

test.describe("squads, invites and home", () => {
  test("/home as member", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "home-member", "/home", { scrollSteps: 2 });
  });

  test("/home as leader", async ({ page }) => {
    await demoLogin(page, "Leader");
    await shoot(page, "home-leader", "/home", { scrollSteps: 2 });
    await shoot(page, "squad-invite", "/squad/invite");
    await shoot(page, "squad-settings", "/squad/settings", { scrollSteps: 3 });
  });

  test("/home as parent and /me/children", async ({ page }) => {
    await demoLogin(page, "Parent");
    await shoot(page, "home-parent", "/home");
    await shoot(page, "me-children", "/me/children", { scrollSteps: 1 });
  });

  test("/squad/new steps", async ({ page }) => {
    await demoLogin(page, "Leader");
    for (const theme of THEMES) {
      await applyTheme(page, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto("/squad/new");
      await page.waitForFunction((t) => document.documentElement.classList.contains(t), theme);
      await page.getByLabel("Squad name").fill("Brick Lane Fajr Crew");
      await page.getByLabel("Masjid").fill("Brick Lane Mosque");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-1-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByLabel("Meeting point").fill("Aldgate East, Exit 3");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-2-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-3-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-4-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-5-${theme}.png` });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `artifacts/screenshots/squad-new-6-${theme}.png` });
    }
  });

  test("/join preview logged out and as an adult", async ({ page }) => {
    await shoot(page, "join-public", "/join/ELFAJR");
    await demoLogin(page, "Ansar");
    await shoot(page, "join-adult", "/join/ELFAJR");
  });
});

test.describe("check-in, squad and leader dashboard", () => {
  const started = new Date();
  let db: import("@prisma/client").PrismaClient;
  let slotId = "";

  test.beforeAll(async () => {
    try {
      process.loadEnvFile?.(".env");
    } catch {
      // env provided
    }
    const { PrismaClient } = await import("@prisma/client");
    db = new PrismaClient();
  });

  test.afterAll(async () => {
    const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
    await db.checkIn.deleteMany({ where: { createdAt: { gte: started }, slot: { squadId: s.id } } });
    await db.prayerSlot.updateMany({ where: { squadId: s.id }, data: { demoOpenUntil: null } });
    await db.$disconnect();
  });

  test("/checkin as leader, roll call and dashboard", async ({ page }) => {
    await demoLogin(page, "Leader");
    await page.goto("/checkin");
    const sw = page.getByRole("switch", { name: "Demo: open window now" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await expect(page.getByTestId("live-qr")).toBeVisible();
    const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" } });
    slotId = (await (await page.request.get(`/api/squads/${s.id}/qr`)).json()).slotId;
    await shoot(page, "checkin-leader", "/checkin", { scrollSteps: 1 });
    await shoot(page, "checkin-rollcall", "/checkin?tab=rollcall", { scrollSteps: 1 });
    await shoot(page, "squad-leader", "/squad/leader", { scrollSteps: 2 });
    for (const theme of THEMES) {
      await applyTheme(page, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto("/squad/leader");
      await page.waitForFunction((t) => document.documentElement.classList.contains(t), theme);
      await page.getByRole("list", { name: "Award a bonus" }).getByRole("button", { name: /Yusuf Khan/ }).click();
      await page.getByRole("radio", { name: /Quran in the masjid/ }).click();
      await page.getByRole("radio", { name: "+4" }).click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `artifacts/screenshots/bonus-sheet-${theme}.png` });
    }
  });

  test("/checkin as member, /c success and expired, school", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "checkin-member", "/checkin", { scrollSteps: 1 });
    const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
    for (const theme of THEMES) {
      await db.checkIn.deleteMany({ where: { slotId, userId: yusuf.id } });
      await applyTheme(page, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto(`/c?t=${encodeURIComponent(signToken(slotId, Date.now()))}`);
      await expect(page.getByTestId("checkin-success")).toBeVisible();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `artifacts/screenshots/c-success-${theme}.png` });
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.9));
      await page.waitForTimeout(200);
      await page.screenshot({ path: `artifacts/screenshots/c-success-1-${theme}.png` });
    }
    await shoot(page, "c-expired", `/c?t=${encodeURIComponent(signToken(slotId, Date.now() - 90_000))}`);
    await shoot(page, "checkin-school", "/checkin/school");
  });

  test("/rewards for every role and the pledge form", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "rewards-member", "/rewards", { scrollSteps: 2 });
    await demoLogin(page, "Leader");
    await shoot(page, "rewards-leader", "/rewards", { scrollSteps: 1 });
    await demoLogin(page, "Ansar");
    await shoot(page, "rewards-ansar", "/rewards", { scrollSteps: 1 });
    await shoot(page, "rewards-new", "/rewards/new", { scrollSteps: 2 });
    await demoLogin(page, "Partner");
    await shoot(page, "rewards-partner", "/rewards");
    await shoot(page, "wall", "/wall", { scrollSteps: 1 });
  });

  test("/rewards/eid before and in preview, certificate PNG", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "eid-countdown", "/rewards/eid");
    await shoot(page, "eid-member", "/rewards/eid?preview=1", { scrollSteps: 1 });
    const yusuf = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
    const png = await (await page.request.get(`/api/certificate/${yusuf.id}`)).body();
    const { writeFile } = await import("node:fs/promises");
    await writeFile("artifacts/screenshots/certificate.png", png);
    await demoLogin(page, "Leader");
    await shoot(page, "eid-leader", "/rewards/eid?preview=1", { scrollSteps: 1 });
    await demoLogin(page, "Ansar");
    await shoot(page, "eid-ansar", "/rewards/eid?preview=1");
  });

  test("/rides as the child's parent and as the driver, /rides/connect", async ({ page }) => {
    await demoLogin(page, "Parent");
    await shoot(page, "rides-parent", "/rides", { scrollSteps: 2 });
    await shoot(page, "rides-connect", "/rides/connect", { scrollSteps: 1 });
    await shoot(page, "home-parent", "/home");
    await formLogin(page, "faisal@demo.saff.app", DEMO_PASSWORD);
    await page.waitForURL("**/home");
    await shoot(page, "rides-driver", "/rides", { scrollSteps: 1 });
  });

  test("/me as member, leader and parent", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "me-member", "/me", { scrollSteps: 1 });
    await demoLogin(page, "Leader");
    await shoot(page, "me-leader", "/me");
    await demoLogin(page, "Parent");
    await shoot(page, "me-parent", "/me");
  });

  test("/squad tabs as member", async ({ page }) => {
    await demoLogin(page, "Member");
    await shoot(page, "squad-saff", "/squad?tab=saff");
    await shoot(page, "squad-leaderboard", "/squad?tab=leaderboard", { scrollSteps: 2 });
    await shoot(page, "squad-versus", "/squad?tab=versus");
  });
});
