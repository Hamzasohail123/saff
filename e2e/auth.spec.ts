import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const BANNER = "Demo data · everything here is made up";
const E2E_DOMAIN = "e2e.saff.test";

const ROLES = [
  { button: "Enter as Leader", role: "Leader" },
  { button: "Enter as Member", role: "Member" },
  { button: "Enter as Parent", role: "Parent" },
  { button: "Enter as Ansar", role: "Ansar" },
  { button: "Enter as Partner", role: "Partner" },
];

async function loginWithForm(page: Page, identifier: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill(identifier);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test.afterAll(async () => {
  const db = new PrismaClient();
  await db.user.deleteMany({ where: { email: { endsWith: `@${E2E_DOMAIN}` } } });
  await db.$disconnect();
});

test.describe("demo role switcher", () => {
  for (const { button, role } of ROLES) {
    test(`${role} demo button logs in and shows the demo banner`, async ({ page }) => {
      await page.goto("/login");
      await page.getByRole("button", { name: button }).click();
      await page.waitForURL("**/home");
      await expect(page.getByText(BANNER)).toBeVisible();
      await expect(page.getByTestId("active-role")).toHaveText(role);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    });
  }
});

test.describe("login form", () => {
  test("wrong password shows the generic error", async ({ page }) => {
    await loginWithForm(page, "member@demo.saff.app", "definitely-wrong");
    await expect(page.getByRole("alert").filter({ hasText: "match" })).toHaveText("That email and password don't match");
    await expect(page).toHaveURL(/\/login/);
    // What the user typed survives the failed attempt
    await expect(page.getByLabel("Email or username")).toHaveValue("member@demo.saff.app");
  });

  test("unknown account shows the same generic error", async ({ page }) => {
    await loginWithForm(page, "nobody@demo.saff.app", "whatever-123");
    await expect(page.getByRole("alert").filter({ hasText: "match" })).toHaveText("That email and password don't match");
  });

  test("an under-13 logs in with the username their parent made", async ({ page }) => {
    await loginWithForm(page, "omar.k", process.env.DEMO_PASSWORD || "saff-demo-2026");
    await page.waitForURL("**/home");
    await expect(page.getByRole("heading", { name: "Omar" })).toBeVisible();
  });
});

test.describe("route protection", () => {
  test("/home without a session redirects to /login and keeps next", async ({ page }) => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login\?next=%2Fhome$/);
  });

  test("a forged session cookie is rejected", async ({ page, context }) => {
    await context.addCookies([{ name: "saff_session", value: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwicm9sZSI6IkxFQURFUiJ9.bad", url: "http://localhost:3100" }]);
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login returns to the page you asked for", async ({ page }) => {
    await page.goto("/me/role");
    await expect(page).toHaveURL(/next=%2Fme%2Frole/);
    await page.getByRole("button", { name: "Enter as Parent" }).click();
    await page.waitForURL("**/me/role");
    await expect(page.getByRole("heading", { name: "Switch role" })).toBeVisible();
  });
});

test.describe("roles and logout", () => {
  test("a multi-role parent switches to Ansar and logs out", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Enter as Parent" }).click();
    await page.waitForURL("**/home");
    await page.getByRole("link", { name: "Switch role" }).click();
    await page.getByRole("button", { name: /^Ansar/ }).click();
    await page.waitForURL("**/home");
    await expect(page.getByTestId("active-role")).toHaveText("Ansar");
    await page.getByRole("button", { name: "Log out" }).click();
    await page.waitForURL("**/login");
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("signup", () => {
  test("under-13 is told to ask a parent and cannot submit", async ({ page }) => {
    await page.goto("/signup");
    await page.getByText("Under 13").click();
    await expect(page.getByText("Ask your parent to add you")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeDisabled();
  });

  test("short password and missing roles are flagged", async ({ page }) => {
    await page.goto("/signup");
    await page.getByText("18+").click();
    await page.getByLabel("Your name").fill("Test Adult");
    await page.getByLabel("Email").fill(`adult-${Date.now()}@${E2E_DOMAIN}`);
    await page.getByLabel("Password").fill("short");
    await page.getByText("Member", { exact: true }).click(); // untick the default
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("At least 8 characters").first()).toBeVisible();
    await expect(page.getByText("Pick at least one")).toBeVisible();
    await expect(page.getByLabel("Your name")).toHaveValue("Test Adult");
  });

  test("a teen signs up as a member and lands home", async ({ page }) => {
    await page.goto("/signup");
    await page.getByText("13–17").click();
    await page.getByLabel("Your name").fill("Test Teen");
    await page.getByLabel("Email").fill(`teen-${Date.now()}@${E2E_DOMAIN}`);
    await page.getByLabel("Password").fill("good-password-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/home");
    await expect(page.getByTestId("active-role")).toHaveText("Member");
    // Real accounts never see the demo banner
    await expect(page.getByText(BANNER)).toHaveCount(0);
  });
});

test.describe("welcome", () => {
  test("onboarding cards advance and offer both ways in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Nobody walks to Fajr alone" })).toBeVisible();
    await page.getByRole("button", { name: "Next card" }).click();
    await expect(page.getByRole("heading", { name: "Scan in, fill the row" })).toBeVisible();
    await page.getByRole("button", { name: /Card 3/ }).click();
    await expect(page.getByRole("heading", { name: "The whole community's got you" })).toBeVisible();
    await page.getByRole("link", { name: "Try the demo" }).click();
    await page.waitForURL("**/login#demo");
    await expect(page.getByRole("button", { name: "Enter as Leader" })).toBeVisible();
  });
});
