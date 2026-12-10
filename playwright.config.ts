import { defineConfig, devices } from "@playwright/test";

// Same env as the dev server (shell values win), so specs see the same feature switches
try {
  process.loadEnvFile?.(".env");
} catch {
  // No .env file
}

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  // The dev server compiles routes on first hit; on a loaded machine that takes >5 s
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    // PW_PROD=1 builds and runs production (service worker, Lighthouse-like checks);
    // PW_PROD=start reuses an existing .next build
    command: process.env.PW_PROD === "start" ? "npm start" : process.env.PW_PROD ? "npm run build && npm start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
