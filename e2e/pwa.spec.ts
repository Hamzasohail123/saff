import { expect, test } from "@playwright/test";

test("manifest is installable: name, standalone, colours, 3+ icons incl. maskable", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest).toMatchObject({
    name: "Saff",
    short_name: "Saff",
    start_url: "/home",
    display: "standalone",
    theme_color: "#0B1120",
    background_color: "#0B1120",
  });
  const icons: { src: string; sizes: string; purpose?: string }[] = manifest.icons;
  expect(icons.length).toBeGreaterThanOrEqual(3);
  expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  for (const icon of icons) {
    const img = await request.get(icon.src);
    expect(img.ok(), icon.src).toBe(true);
    expect(img.headers()["content-type"]).toContain("image/png");
  }
});

test("pages link the manifest, theme colour and Apple web-app tags", async ({ page }) => {
  await page.goto("/design");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0B1120");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /apple-touch-icon\.png/);
});

test("service worker and offline page are served", async ({ request }) => {
  const sw = await request.get("/sw.js");
  expect(sw.ok()).toBe(true);
  expect(sw.headers()["content-type"]).toContain("javascript");
  const offline = await request.get("/offline");
  expect(offline.ok()).toBe(true);
  expect(await offline.text()).toContain("You&#x27;re offline");
});

// RegisterSW only runs in production builds. Run against `npm run build && npm start`
// with PW_PROD=1 to check registration (dev never registers, by design).
test("service worker registers in production", async ({ page }) => {
  test.skip(!process.env.PW_PROD, "needs a production server (PW_PROD=1)");
  await page.goto("/design");
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(new URL("/", page.url()).href);
});
