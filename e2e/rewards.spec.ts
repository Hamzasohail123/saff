import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { demoLogin, gotoSettled } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();
const started = new Date();
const DESCRIPTION = "E2E £5 Eidi for 40 days";

async function squad() {
  return db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" }, include: { members: { include: { user: true } } } });
}

test.afterAll(async () => {
  await db.pledge.deleteMany({ where: { createdAt: { gte: started }, description: { startsWith: "E2E" } } });
  await db.$disconnect();
});

test("Ansar pledges Eidi → leader approves → member's chest count goes up", async ({ page }) => {
  // Member: note the chest count first
  await demoLogin(page, "Member");
  const chest = page.getByText(/rewards? waiting$/).first();
  await expect(chest).toBeVisible();
  const before = Number((await chest.textContent())!.match(/(\d+)/)![1]);
  await gotoSettled(page, "/rewards");
  await expect(page.getByTestId("reward-item").first()).toBeVisible();
  // He has earned the 7-day dates and sees the giver by name; anonymous givers stay hidden
  await expect(page.getByTestId("member-rewards")).toContainText("A box of Medjool dates at 7 days");
  await expect(page.getByTestId("member-rewards")).toContainText("Earned 🎉");

  // Ansar: make the pledge
  await demoLogin(page, "Ansar");
  await gotoSettled(page, "/rewards");
  await page.getByRole("link", { name: "Make a pledge" }).click();
  await page.waitForURL("**/rewards/new");
  await page.getByLabel("Squad name or code").fill("ELFAJR");
  await page.getByRole("button", { name: "Find" }).click();
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByRole("radio", { name: /Eidi/ }).click();
  await page.getByPlaceholder(/Eidi for every brother/).fill(DESCRIPTION);
  await page.getByRole("radio", { name: "40 days" }).click();
  await page.getByRole("button", { name: "Pledge to East London Fajr Squad" }).click();
  await page.waitForURL("**/rewards");
  const mine = page.getByTestId("giver-pledge").filter({ hasText: DESCRIPTION });
  await expect(mine).toContainText("Waiting for the leader");
  const row = await db.pledge.findFirstOrThrow({ where: { description: DESCRIPTION } });
  expect(row).toMatchObject({ status: "PENDING_APPROVAL", giverType: "ANSAR", kind: "EIDI", trigger: "MILESTONE", milestoneDays: 40 });

  // Leader: approve it from the dashboard
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/squad/leader");
  await page.getByRole("button", { name: `Approve pledge: ${DESCRIPTION}` }).click();
  await expect(page.getByText(`Approved. The squad can see “${DESCRIPTION}” now 🎁`)).toBeVisible();
  await expect.poll(async () => (await db.pledge.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("APPROVED");

  // Member: one more reward waiting
  await demoLogin(page, "Member");
  await expect(page.getByText(`🎁 ${before + 1} rewards waiting`)).toBeVisible();
  await gotoSettled(page, "/rewards");
  await expect(page.getByTestId("member-rewards")).toContainText(DESCRIPTION);
  await expect(page.getByTestId("reward-item").filter({ hasText: DESCRIPTION })).toContainText(/\d+ of 40 days/);
});

test("giver screens show squad names and headcounts, never youth names", async ({ page }) => {
  // First and last names of the youth (the judge account is an adult tester, not a youth)
  const names = (await squad()).members
    .filter((m) => !m.isLeader && m.user.email !== "judge@demo.saff.app")
    .flatMap((m) => m.user.name.split(" "));
  for (const role of ["Ansar", "Partner"] as const) {
    await demoLogin(page, role);
    await gotoSettled(page, "/rewards");
    const list = page.getByTestId("giver-pledges");
    await expect(list).toContainText("East London Fajr Squad");
    await expect(list).toContainText(/\d+ of \d+ earned this/);
    const text = (await page.locator("main, body").first().innerText()).replace(/Uncle Rashid|Rashid|Mahmood|Hassan|Qureshi/g, "");
    for (const n of names) expect(text, `${role} sees ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`));
  }
});

test("a parent can set a pledge aside for his own child only", async ({ page }) => {
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rewards/new");
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByPlaceholder(/prayer cap/).fill("E2E new trainers for Omar");
  await page.getByRole("radio", { name: "7 days" }).click();
  await expect(page.getByRole("radiogroup", { name: "For" })).toContainText("Omar");
  await expect(page.getByRole("radiogroup", { name: "For" })).not.toContainText("Ibrahim");
  await page.getByRole("radiogroup", { name: "For" }).getByRole("radio", { name: "Omar" }).click();
  await page.getByRole("button", { name: "Pledge to East London Fajr Squad" }).click();
  await page.waitForURL("**/rewards");
  const omar = await db.user.findUniqueOrThrow({ where: { username: "omar.k" } });
  const row = await db.pledge.findFirstOrThrow({ where: { description: "E2E new trainers for Omar" } });
  expect(row).toMatchObject({ giverType: "FAMILY", recipientUserId: omar.id, status: "PENDING_APPROVAL" });
});
