import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { demoLogin, gotoSettled, offerGift } from "./helpers";
import { flags } from "./flags";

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

test("Supporter offers Eidi → leader approves → youth's chest count goes up", async ({ page }) => {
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
  await demoLogin(page, "Supporter");
  await gotoSettled(page, "/rewards");
  await page.getByRole("link", { name: "Offer a gift" }).click();
  await page.waitForURL("**/rewards/new");
  await page.getByRole("radiogroup", { name: "Gift" }).getByRole("radio", { name: /^Eidi/ }).click();
  await page.getByLabel("Squad name or code").fill("ELFAJR");
  await page.getByRole("button", { name: "Find" }).click();
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByPlaceholder(/Eidi for each/).fill(DESCRIPTION);
  await page.getByText("More options").click();
  await page.getByRole("radio", { name: "40 days" }).click();
  await page.getByRole("button", { name: "Offer gift" }).click();
  await page.waitForURL("**/rewards");
  const mine = page.getByTestId("giver-pledge").filter({ hasText: DESCRIPTION });
  await expect(mine).toContainText("Waiting for the leader");
  const row = await db.pledge.findFirstOrThrow({ where: { description: DESCRIPTION } });
  expect(row).toMatchObject({ status: "PENDING_APPROVAL", giverType: "ANSAR", kind: "EIDI", trigger: "MILESTONE", milestoneDays: 40 });

  // Leader: approve it from the dashboard
  await demoLogin(page, "Leader");
  await gotoSettled(page, "/squad/leader");
  await page.getByRole("button", { name: `Approve gift: ${DESCRIPTION}` }).click();
  await expect(page.getByText(`Approved. The squad can see “${DESCRIPTION}” now 🎁`)).toBeVisible();
  await expect.poll(async () => (await db.pledge.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("APPROVED");

  // Member: one more reward waiting
  await demoLogin(page, "Member");
  await expect(page.getByText(`🎁 ${before + 1} rewards waiting`)).toBeVisible();
  await gotoSettled(page, "/rewards");
  await expect(page.getByTestId("member-rewards")).toContainText(DESCRIPTION);
  await expect(page.getByTestId("reward-item").filter({ hasText: DESCRIPTION })).toContainText(/\d+ of 40 days/);
});

test("Supporter offers iftar and suhoor for a squad night, anonymously", async ({ page }) => {
  await demoLogin(page, "Supporter");
  await offerGift(page, "Iftar", "E2E iftar for the squad");
  await offerGift(page, "Suhoor", "E2E suhoor before Fajr", async () => {
    await page.getByRole("button", { name: "More", exact: true }).click();
  });
  await gotoSettled(page, "/rewards/new");
  await page.getByRole("radiogroup", { name: "Gift" }).getByRole("radio", { name: /^Iftar/ }).click();
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByRole("textbox", { name: "What are you giving?" }).fill("E2E anonymous iftar");
  await page.getByRole("switch", { name: "Stay anonymous" }).click();
  await page.getByRole("button", { name: "Offer gift" }).click();
  await page.waitForURL("**/rewards");
  const rows = await db.pledge.findMany({ where: { description: { in: ["E2E iftar for the squad", "E2E suhoor before Fajr", "E2E anonymous iftar"] } } });
  const by = Object.fromEntries(rows.map((r) => [r.description, r]));
  expect(by["E2E iftar for the squad"]).toMatchObject({ kind: "MEAL", mealType: "IFTAR", trigger: "SQUAD_NIGHT", giverType: "ANSAR", anonymous: false });
  expect(by["E2E suhoor before Fajr"]).toMatchObject({ kind: "MEAL", mealType: "SUHOOR", trigger: "SQUAD_NIGHT" });
  // Headcount defaults to the squad size capped at 8; "More" adds one
  expect(by["E2E suhoor before Fajr"].targetCount).toBe(by["E2E iftar for the squad"].targetCount! + 1);
  expect(by["E2E anonymous iftar"].anonymous).toBe(true);
});

test("giver screens show squad names and headcounts, never youth names", async ({ page }) => {
  // First and last names of the youth (the judge account is an adult tester, not a youth)
  const names = (await squad()).members
    .filter((m) => !m.isLeader && m.user.email !== "judge@demo.saff.app")
    .flatMap((m) => m.user.name.split(" "));
  for (const role of flags.partnerRole ? (["Supporter", "Partner"] as const) : (["Supporter"] as const)) {
    await demoLogin(page, role);
    await gotoSettled(page, "/rewards");
    const list = page.getByTestId("giver-pledges");
    await expect(list).toContainText("East London Fajr Squad");
    await expect(list).toContainText(/\d+ of \d+ earned this/);
    const text = (await page.locator("main, body").first().innerText()).replace(/Uncle Rashid|Rashid|Mahmood|Hassan|Qureshi/g, "");
    for (const n of names) expect(text, `${role} sees ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`));
  }
});

test("a parent can set a gift aside for his own child only", async ({ page }) => {
  test.skip(!flags.parentRole, "FEATURE_PARENT_ROLE off");
  await demoLogin(page, "Parent");
  await gotoSettled(page, "/rewards/new");
  await page.getByRole("radiogroup", { name: "Gift" }).getByRole("radio", { name: /^Eidi/ }).click();
  await page.getByRole("radio", { name: /East London Fajr Squad/ }).click();
  await page.getByPlaceholder(/Eidi for each/).fill("E2E new trainers for Omar");
  await page.getByText("More options").click();
  await page.getByRole("radio", { name: "7 days" }).click();
  await expect(page.getByRole("radiogroup", { name: "For" })).toContainText("Omar");
  await expect(page.getByRole("radiogroup", { name: "For" })).not.toContainText("Ibrahim");
  await page.getByRole("radiogroup", { name: "For" }).getByRole("radio", { name: "Omar" }).click();
  await page.getByRole("button", { name: "Offer gift" }).click();
  await page.waitForURL("**/rewards");
  const omar = await db.user.findUniqueOrThrow({ where: { username: "omar.k" } });
  const row = await db.pledge.findFirstOrThrow({ where: { description: "E2E new trainers for Omar" } });
  expect(row).toMatchObject({ giverType: "FAMILY", recipientUserId: omar.id, status: "PENDING_APPROVAL" });
});
