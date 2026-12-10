import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { flags } from "./flags";
import { DEMO_PASSWORD, demoLogin, formLogin, gotoSettled, settle } from "./helpers";

try {
  process.loadEnvFile?.(".env");
} catch {
  // CI provides DATABASE_URL directly
}

const db = new PrismaClient();

async function people() {
  const s = await db.squad.findUniqueOrThrow({ where: { inviteCode: "ELFAJR" }, include: { members: { include: { user: true } } } });
  const youth = s.members.filter((m) => !m.isLeader && m.user.email !== "judge@demo.saff.app").map((m) => m.user);
  return { squad: s, youth, yusuf: youth.find((u) => u.email === "member@demo.saff.app")! };
}

test.afterAll(async () => {
  const { squad } = await people();
  await db.pledge.updateMany({ where: { squadId: squad.id, status: "GIVEN" }, data: { status: "APPROVED", givenAt: null } });
  await db.pledgeFulfilment.updateMany({ where: { pledge: { squadId: squad.id } }, data: { handedOverAt: null } });
  await db.$disconnect();
});

test("before Eid the screen counts down; the demo preview shows earned rewards and the certificate", async ({ page }) => {
  await demoLogin(page, "Member");
  await gotoSettled(page, "/rewards/eid");
  await expect(page.getByTestId("eid-countdown")).toContainText("days to Eid");
  await page.getByRole("switch", { name: /Demo: Preview Eid Day/ }).click();
  await page.waitForURL("**/rewards/eid?preview=1");
  await settle(page);
  await expect(page.getByRole("heading", { level: 1, name: "Eid Mubarak! 🌙" })).toBeVisible();
  await expect(page.getByTestId("eid-earned")).toContainText("A box of Medjool dates at 7 days");
  const cert = page.getByTestId("certificate");
  await expect(cert).toBeVisible();
  await expect.poll(() => cert.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1080);
  await expect(page.getByRole("button", { name: "Share certificate" })).toBeVisible();
});

test("certificate: PNG for the member, guardian and leader; 404 for anyone else", async ({ page, browser }) => {
  const { yusuf } = await people();
  const url = `/api/certificate/${yusuf.id}`;

  // The guardian keeps access even with the Parent role off (log in with the form then)
  for (const role of ["Youth", "Parent", "Leader"] as const) {
    if (role === "Parent" && !flags.parentRole) {
      await formLogin(page, "parent@demo.saff.app", DEMO_PASSWORD);
      await page.waitForURL("**/home");
    } else await demoLogin(page, role);
    const res = await page.request.get(url);
    expect(res.status(), role).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    expect((await res.body()).subarray(1, 4).toString()).toBe("PNG");
  }

  for (const role of ["Supporter", "Partner"] as const) {
    if (role === "Partner" && !flags.partnerRole) {
      await formLogin(page, "partner@demo.saff.app", DEMO_PASSWORD);
      await page.waitForURL("**/home");
    } else await demoLogin(page, role);
    expect((await page.request.get(url)).status(), role).toBe(404);
  }
  // Another squad's leader
  await formLogin(page, "sulaiman@demo.saff.app", DEMO_PASSWORD);
  await page.waitForURL("**/home");
  expect((await page.request.get(url)).status()).toBe(404);
  // Logged out
  const anon = await browser.newContext();
  expect((await anon.request.get(`http://localhost:3100${url}`)).status()).toBe(404);
  await anon.close();
});

test("Eid Day: the Supporter taps Given seeing only counts; the leader hands a reward over", async ({ page }) => {
  const { youth, squad } = await people();
  await demoLogin(page, "Supporter");
  await gotoSettled(page, "/rewards/eid?preview=1");
  const card = page.getByTestId("giver-eid-pledge").filter({ hasText: "A box of Medjool dates at 7 days" });
  await expect(card.getByTestId("giver-earned")).toHaveText(/^\d+ of \d+ earned your gift$/);
  const text = await page.locator("body").innerText();
  for (const n of youth.flatMap((u) => u.name.split(" ")).filter((n) => n !== "Mahmood")) expect(text).not.toMatch(new RegExp(`\\b${n}\\b`));
  await card.getByRole("button", { name: "Given" }).click();
  await expect(card).toContainText("Given. JazakAllah khair");
  await expect.poll(async () => (await db.pledge.findFirstOrThrow({ where: { squadId: squad.id, description: "A box of Medjool dates at 7 days" } })).status).toBe("GIVEN");

  await demoLogin(page, "Leader");
  await gotoSettled(page, "/rewards/eid?preview=1");
  const handover = page.getByTestId("eid-handover");
  await expect(handover).toContainText("Yusuf Khan");
  await handover.getByRole("button", { name: "Hand over to Yusuf Khan" }).first().click();
  await expect(page.getByText("Yusuf's reward is handed over. Eid Mubarak!")).toBeVisible();
});

test("thank-you wall thanks Al-Noor Grill and never names a youth", async ({ page }) => {
  const { youth } = await people();
  for (const role of flags.partnerRole ? (["Youth", "Partner"] as const) : (["Youth", "Supporter"] as const)) {
    await demoLogin(page, role);
    await gotoSettled(page, "/wall");
    const wall = page.getByTestId("wall");
    await expect(wall).toContainText("Al-Noor Grill, Whitechapel");
    await expect(wall).toContainText("Uncle Rashid Mahmood");
    const text = (await wall.innerText()).replace(/Uncle Rashid Mahmood/g, "");
    for (const n of youth.flatMap((u) => u.name.split(" "))) expect(text, `${role} wall shows ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`));
  }
});
