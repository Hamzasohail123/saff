import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { flags } from "./flags";
import { DEMO_PASSWORD, demoLogin, E2E_DOMAIN, formLogin, gotoSettled } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const stamp = Date.now().toString(36);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE = Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
let squadId = "";

test.beforeAll(async () => {
  const leader = await db.user.create({
    data: {
      name: "E2E Join Leader",
      email: `join-leader-${stamp}@${E2E_DOMAIN}`,
      passwordHash: "x",
      roles: ["LEADER"],
      ageBand: "ADULT_18_PLUS",
      avatarSeed: "e2e-join-leader",
      masjidApproved: true,
    },
  });
  const squad = await db.squad.create({
    data: {
      name: "E2E Join Squad",
      masjidName: "Test Masjid",
      city: "London",
      country: "United Kingdom",
      latitude: 51.5174,
      longitude: -0.0652,
      timezone: "Europe/London",
      meetPoint: "The masjid gate",
      method: "MOONSIGHTING",
      asrSchool: "HANAFI",
      iqamahOffsets: { FAJR: 20, DHUHR: 15, ASR: 10, MAGHRIB: 5, ISHA: 15 },
      weekdayPrayers: ["FAJR", "MAGHRIB", "ISHA"],
      weekendPrayers: ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"],
      inviteCode: CODE,
      leaderId: leader.id,
      members: { create: { userId: leader.id, isLeader: true } },
    },
  });
  squadId = squad.id;
});

test.afterAll(async () => {
  await db.squad.deleteMany({ where: { id: squadId } });
  await db.user.deleteMany({ where: { OR: [{ email: { endsWith: `@${E2E_DOMAIN}` } }, { username: { startsWith: "e2e." } }] } });
  await db.$disconnect();
});

async function signupTeen(page: Page, email: string) {
  await page.getByText("13–17").click();
  await page.getByLabel("Your name").fill("Test Teen");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("good-password-1");
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("join by invite", () => {
  test("logged-out preview shows faces and a count, never names", async ({ page }) => {
    await page.goto("/join/ELFAJR");
    await expect(page.getByRole("heading", { name: "East London Fajr Squad" })).toBeVisible();
    await expect(page.getByTestId("member-count")).toContainText("11 in the squad");
    const text = await page.locator("main, body").first().innerText();
    for (const name of ["Yusuf", "Ibrahim", "Bilal", "Omar"]) expect(text).not.toContain(name);
    expect(await page.getByRole("img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("alt")).filter(Boolean))).toEqual([]);
    await expect(page.getByRole("link", { name: "Sign up to join" })).toBeVisible();
  });

  test("a teen signs up from the link, can't join without consent, then joins with it", async ({ page }) => {
    await page.goto(`/join/${CODE.toLowerCase()}`);
    await page.getByRole("link", { name: "Sign up to join" }).click();
    await page.waitForURL(/\/signup\?next=/);
    await signupTeen(page, `teen-join-${stamp}@${E2E_DOMAIN}`);
    await page.waitForURL(`**/join/${CODE}`);

    const join = page.getByRole("button", { name: "Join the squad" });
    await expect(join).toBeDisabled();
    // The server enforces it too: force-submit without the box ticked
    await join.evaluate((b: HTMLButtonElement) => {
      b.disabled = false;
      b.removeAttribute("aria-disabled");
    });
    await join.click();
    await expect(page.getByText("Tick this once your parent or guardian knows")).toBeVisible();
    expect(await db.squadMember.count({ where: { squadId, user: { email: `teen-join-${stamp}@${E2E_DOMAIN}` } } })).toBe(0);

    await page.getByText("My parent/guardian knows and agrees").click();
    await page.getByLabel("Parent's email (optional)").fill(`mum-${stamp}@example.com`);
    await page.getByRole("button", { name: "Join the squad" }).click();
    await page.waitForURL("**/home?joined=1");
    await expect(page.getByText("You're in E2E Join Squad. Welcome to your row (saff) 💪")).toBeVisible();
    const m = await db.squadMember.findFirstOrThrow({ where: { squadId, user: { email: `teen-join-${stamp}@${E2E_DOMAIN}` } } });
    expect(m).toMatchObject({ consentStatus: "SELF_ATTESTED", guardianEmail: `mum-${stamp}@example.com` });

    await page.goto(`/join/${CODE}`);
    await expect(page.getByText("You're already in this squad")).toBeVisible();
  });

  test("an under-13 is told to ask a parent and gets no join button (Parent role on)", async ({ page }) => {
    test.skip(!flags.parentRole, "FEATURE_PARENT_ROLE off: covered in auth.spec");
    await formLogin(page, "omar.k", DEMO_PASSWORD);
    await page.waitForURL("**/home");
    await page.goto(`/join/${CODE}`);
    await expect(page.getByText("Ask your parent to add you")).toBeVisible();
    await expect(page.getByRole("button", { name: "Join the squad" })).toHaveCount(0);
  });

  test("an unknown code says so and offers another try", async ({ page }) => {
    await page.goto("/join/ZZZZZZ");
    await expect(page.getByText("That code doesn't match a squad")).toBeVisible();
    await page.getByLabel("Try another code").fill("elfajr");
    await page.getByRole("button", { name: "Open squad" }).click();
    await page.waitForURL("**/join/ELFAJR");
    await expect(page.getByRole("heading", { name: "East London Fajr Squad" })).toBeVisible();
  });

  test("the home code field opens the preview", async ({ page }) => {
    await page.goto("/signup");
    await signupTeen(page, `teen-code-${stamp}@${E2E_DOMAIN}`);
    await page.waitForURL("**/home");
    await page.getByLabel("Have a squad code?").fill(CODE);
    await page.getByRole("button", { name: "Open squad" }).click();
    await page.waitForURL(`**/join/${CODE}`);
    await expect(page.getByRole("heading", { name: "E2E Join Squad" })).toBeVisible();
  });
});

test.describe("parent adds a child", () => {
  test.skip(!flags.parentRole, "FEATURE_PARENT_ROLE off");
  test("child account joins with guardian consent and logs in by username", async ({ page }) => {
    const username = `e2e.kid${stamp}`;
    await demoLogin(page, "Parent");
    await gotoSettled(page, "/me/children");
    await expect(page.getByRole("heading", { name: "Your children" })).toBeVisible();
    // Tariq's seeded children are listed
    await expect(page.getByText("Omar Khan", { exact: true })).toBeVisible();

    await page.getByLabel("Their name").fill("Zaid Test");
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password").fill("kid-password-1");
    await page.getByLabel("Squad code (optional)").fill(CODE);
    await page.getByRole("button", { name: "Add child" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Zaid is in E2E Join Squad. They log in with ${username}.` })).toBeVisible();

    const child = await db.user.findUniqueOrThrow({ where: { username }, include: { memberships: true, guardian: true } });
    expect(child).toMatchObject({ ageBand: "UNDER_13", roles: ["MEMBER"] });
    expect(child.guardian?.email).toBe("parent@demo.saff.app");
    expect(child.memberships[0]).toMatchObject({ squadId, consentStatus: "GUARDIAN_CONFIRMED" });

    // Duplicate usernames are refused
    await page.getByLabel("Their name").fill("Zaid Again");
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password").fill("kid-password-1");
    await page.getByRole("button", { name: "Add child" }).click();
    await expect(page.getByText("That username is taken, try another")).toBeVisible();

    await page.context().clearCookies();
    await formLogin(page, username, "kid-password-1");
    await page.waitForURL("**/home");
    await expect(page.getByRole("heading", { name: "Zaid" })).toBeVisible();
    await expect(page.getByText("E2E Join Squad").first()).toBeVisible();
  });

  test("only parents can open the children page", async ({ page }) => {
    await demoLogin(page, "Member");
    await page.goto("/me/children");
    await expect(page).toHaveURL(/\/home$/);
  });
});
