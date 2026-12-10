import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { flags, ridesOn } from "./flags";
import { applyTheme, demoLogin, THEMES, type Theme } from "./helpers";
// WCAG AA for text drawn straight on the Night to Dawn sky. axe (and so Lighthouse) marks
// text over gradients as "incomplete", so this measures it from pixels: record every text
// element with no card, pill or backdrop behind it, hide all text and icons, screenshot the
// viewport, then compare the text colour with every background pixel under its box.
// The 1-2 px twinkling stars are hidden for the measurement; everything else (gradient,
// accent glow, scrim) is measured as drawn.
const MOODS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
type Mood = (typeof MOODS)[number];
interface TextBox {
  text: string;
  color: [number, number, number];
  large: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
async function skyTextBoxes(page: Page): Promise<TextBox[]> {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return [];
    const opaque = (el: Element) => {
      const cs = getComputedStyle(el);
      const bg = cs.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
      const alpha = bg.length === 4 ? bg[3] : 1;
      return alpha > 0 || cs.backgroundImage !== "none" || (cs.backdropFilter && cs.backdropFilter !== "none");
    };
    // The fixed tab bar covers whatever scrolls under it
    const nav = document.querySelector('nav[aria-label="Main"]');
    const floor = nav ? Math.min(...[nav, ...nav.querySelectorAll("*")].map((n) => n.getBoundingClientRect().top)) : window.innerHeight;
    const out: TextBox[] = [];
    for (const el of main.querySelectorAll("*")) {
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()).map((n) => n.textContent!.trim());
      // The صف mark is the logo; WCAG 1.4.3 exempts logotypes
      if (!own.length || el.hasAttribute("data-logo")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
      // Skip anything sitting on a card, pill, button or input
      let covered = false;
      for (let a: Element | null = el; a && a !== main; a = a.parentElement) if (opaque(a)) covered = true;
      if (covered) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
      const [cr, cg, cb] = cs.color.match(/[\d.]+/g)!.map(Number);
      const size = parseFloat(cs.fontSize);
      const bold = Number(cs.fontWeight) >= 700;
      // Text ranges only (not the whole block box), clipped to the viewport
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      const top = Math.max(0, tr.top);
      const bottom = Math.min(floor, tr.bottom);
      if (bottom <= top) continue;
      out.push({
        text: own.join(" ").slice(0, 60),
        color: [cr, cg, cb],
        large: size >= 24 || (size >= 18.66 && bold),
        x: Math.max(0, Math.floor(tr.left)),
        y: Math.floor(top),
        w: Math.ceil(Math.min(tr.width, window.innerWidth - tr.left)),
        h: Math.ceil(bottom - top),
      });
    }
    return out;
  });
}
async function auditPage(page: Page, path: string, theme: Theme, mood: Mood) {
  await page.goto(path);
  await page.waitForLoadState("load");
  await page.waitForFunction(
    (t) => document.documentElement.classList.contains(t) && document.documentElement.dataset.hydrated === "true" && !document.querySelector('div[hidden][id^="S:"]'),
    theme,
  );
  // Force the mood, and keep it forced if a late PrayerMoodSync effect resets it
  await page.evaluate((m) => {
    document.body.dataset.prayer = m;
    new MutationObserver(() => {
      if (document.body.dataset.prayer !== m) document.body.dataset.prayer = m;
    }).observe(document.body, { attributes: true, attributeFilter: ["data-prayer"] });
  }, mood);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const boxes = (await skyTextBoxes(page)).filter((b) => b.w > 0 && b.h > 0);
  await page.addStyleTag({
    content: "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important} svg,img{visibility:hidden!important} .sky-stars{display:none!important}",
  });
  await page.waitForTimeout(100);
  const shot = await page.screenshot({ fullPage: false });
  const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  const fails: string[] = [];
  let worst = Infinity;
  for (const b of boxes) {
    const tl = lum(b.color);
    let min = Infinity;
    let at = "";
    for (let y = b.y; y < Math.min(info.height, b.y + b.h); y++) {
      for (let x = b.x; x < Math.min(info.width, b.x + b.w); x++) {
        const i = (y * info.width + x) * info.channels;
        const c = ratio(tl, lum([data[i], data[i + 1], data[i + 2]]));
        if (c < min) {
          min = c;
          at = `rgb(${data[i]},${data[i + 1]},${data[i + 2]}) at ${x},${y}`;
        }
      }
    }
    worst = Math.min(worst, min);
    const need = b.large ? 3 : 4.5;
    if (min < need) fails.push(`${path} ${theme} ${mood}: "${b.text}" ${min.toFixed(2)}:1 (needs ${need}), text rgb(${b.color.join(",")}) on ${at}`);
  }
  return { fails, worst, count: boxes.length };
}
const SCREENS: { role: "Member" | "Leader" | "Parent" | null; paths: string[] }[] = [
  { role: null, paths: ["/login", "/signup"] },
  {
    role: "Member",
    paths: ["/home", "/squad", "/squad?tab=leaderboard", ...(flags.squadVsSquad ? ["/squad?tab=versus"] : []), "/rewards", "/rewards/eid", "/wall", "/me"],
  },
  { role: "Leader", paths: ["/home", "/checkin", "/squad/leader"] },
  ...(ridesOn ? [{ role: "Parent" as const, paths: ["/home", "/rides"] }] : []),
];
for (const theme of THEMES) {
  test(`text on the sky passes AA in every mood (${theme})`, async ({ page }) => {
    test.setTimeout(600_000);
    await applyTheme(page, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const fails: string[] = [];
    const summary: string[] = [];
    for (const { role, paths } of SCREENS) {
      if (role) await demoLogin(page, role);
      for (const path of paths) {
        for (const mood of MOODS) {
          const r = await auditPage(page, path, theme, mood);
          fails.push(...r.fails);
          summary.push(`${role ?? "-"} ${path} ${mood}: ${r.count} sky texts, lowest ${r.worst === Infinity ? "n/a" : r.worst.toFixed(2)}:1`);
        }
      }
      if (role) await page.context().clearCookies();
    }
    console.log(summary.join("\n"));
    expect(fails, fails.join("\n")).toEqual([]);
  });
}
