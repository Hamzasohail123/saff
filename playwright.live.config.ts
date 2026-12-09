import { defineConfig, devices } from "@playwright/test";

// Smoke test against a deployed URL: LIVE_URL=https://... npx playwright test -c playwright.live.config.ts
export default defineConfig({
  testDir: "./e2e-live",
  workers: 1,
  retries: 1,
  reporter: [["list"]],
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.LIVE_URL || "https://saff-steel.vercel.app",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
});
