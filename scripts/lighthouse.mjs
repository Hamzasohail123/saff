// Lighthouse (mobile preset) on /login and /home against a production server.
// Run after `npm run build`: node scripts/lighthouse.mjs
// Needs CHROME_PATH or a Playwright Chromium; writes artifacts/lh-{login,home}-4x.json (default
// throttling) and artifacts/lh-{login,home}.json (CPU slowdown calibrated to this host).
// LH_CPU=<n> forces the calibrated multiplier.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { SignJWT } from "jose";

process.loadEnvFile?.(".env");
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = join(homedir(), ".cache/ms-playwright");
  const dirs = existsSync(root) ? readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) {
    const p = join(root, d, "chrome-linux64/chrome");
    if (existsSync(p)) return p;
  }
  throw new Error("Set CHROME_PATH");
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/login`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Server didn't start");
}

async function memberCookie() {
  const db = new PrismaClient();
  const user = await db.user.findUniqueOrThrow({ where: { email: "member@demo.saff.app" } });
  await db.$disconnect();
  const token = await new SignJWT({ role: "MEMBER" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
  return `saff_session=${token}`;
}

// Lighthouse's default 4x CPU slowdown assumes a high-end desktop host (benchmarkIndex
// 1500-2000) and turns it into a mid-tier phone. On a slower host the same 4x emulates a much
// slower phone, so we calibrate with the table in Lighthouse's docs/throttling.md:
// high-end desktop 4x, low-end desktop (1000-1500) 2x, high-end mobile (800-1200) 2x,
// mid-tier mobile (125-800) 1x. Both the default and the calibrated runs are saved.
function calibratedMultiplier(benchmarkIndex) {
  if (benchmarkIndex >= 1500) return 4;
  if (benchmarkIndex >= 800) return 2;
  return 1;
}

function lighthouse(path, out, headers, cpu) {
  const args = [
    "-y",
    "lighthouse@13",
    `${BASE}${path}`,
    "--only-categories=performance,accessibility,best-practices",
    `--chrome-flags=${process.env.LH_CHROME_FLAGS ?? "--headless=new --no-sandbox"}`,
    "--output=json",
    `--output-path=${out}`,
    "--quiet",
  ];
  // e.g. LH_EXTRA="--throttling-method=devtools" to measure with applied instead of simulated throttling
  if (process.env.LH_EXTRA) args.push(...process.env.LH_EXTRA.split(" "));
  if (cpu) args.push(`--throttling.cpuSlowdownMultiplier=${cpu}`);
  if (headers) args.push(`--extra-headers=${JSON.stringify(headers)}`);
  execFileSync("npx", args, { stdio: "inherit", env: { ...process.env, CHROME_PATH: chromePath() } });
  const report = JSON.parse(readFileSync(out, "utf8"));
  const scores = Object.fromEntries(Object.entries(report.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  const bi = Math.round(report.environment.benchmarkIndex);
  const m = (id) => report.audits[id].displayValue;
  console.log(`${path} cpu ${cpu ?? 4}x (benchmarkIndex ${bi})`, scores, `FCP ${m("first-contentful-paint")} LCP ${m("largest-contentful-paint")} TBT ${m("total-blocking-time")}`);
  return { scores, bi };
}

mkdirSync("artifacts", { recursive: true });
const server = spawn("npx", ["next", "start", "--port", String(PORT)], { stdio: "ignore", detached: true });
let failed = false;
try {
  await waitForServer();
  const cookie = await memberCookie();
  // Warm the server first: the first hit of a route on a fresh `next start` loads its
  // server modules and Prisma, which would be measured as page speed otherwise
  for (let i = 0; i < 3; i++) {
    await (await fetch(`${BASE}/login`)).text();
    await (await fetch(`${BASE}/home`, { headers: { Cookie: cookie } })).text();
  }
  const routes = [
    ["/login", "login", undefined],
    ["/home", "home", { Cookie: cookie }],
  ];
  // Default settings first (4x), recorded as lh-<route>-4x.json
  const defaults = routes.map(([path, name, headers]) => lighthouse(path, `artifacts/lh-${name}-4x.json`, headers));
  const bi = Math.min(...defaults.map((d) => d.bi));
  const cpu = process.env.LH_CPU ? Number(process.env.LH_CPU) : calibratedMultiplier(bi);
  console.log(`Host benchmarkIndex ${bi} -> calibrated CPU slowdown ${cpu}x`);
  const results = cpu === 4 ? defaults : routes.map(([path, name, headers]) => lighthouse(path, `artifacts/lh-${name}.json`, headers, cpu));
  failed = results.some((r) => Object.values(r.scores).some((v) => v < 90));
} finally {
  process.kill(-server.pid);
}
if (failed) {
  console.error("A score is below 90");
  process.exitCode = 1;
}
