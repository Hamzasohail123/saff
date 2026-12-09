// Lighthouse (mobile preset) on /login and /home against a production server.
// Run after `npm run build`: node scripts/lighthouse.mjs
// Needs CHROME_PATH or a Playwright Chromium; writes artifacts/lh-login.json and artifacts/lh-home.json.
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

function lighthouse(path, out, headers) {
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
  if (headers) args.push(`--extra-headers=${JSON.stringify(headers)}`);
  execFileSync("npx", args, { stdio: "inherit", env: { ...process.env, CHROME_PATH: chromePath() } });
  const report = JSON.parse(readFileSync(out, "utf8"));
  const scores = Object.fromEntries(Object.entries(report.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  console.log(path, scores);
  return scores;
}

mkdirSync("artifacts", { recursive: true });
const server = spawn("npx", ["next", "start", "--port", String(PORT)], { stdio: "ignore", detached: true });
let failed = false;
try {
  await waitForServer();
  const results = [lighthouse("/login", "artifacts/lh-login.json"), lighthouse("/home", "artifacts/lh-home.json", { Cookie: await memberCookie() })];
  failed = results.some((s) => Object.values(s).some((v) => v < 90));
} finally {
  process.kill(-server.pid);
}
if (failed) {
  console.error("A score is below 90");
  process.exitCode = 1;
}
