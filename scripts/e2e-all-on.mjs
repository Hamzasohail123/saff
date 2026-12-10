// Runs the Playwright suite with every FEATURE_* switch set to "true" (SAFF_SIMPLIFY.md §4).
// Extra arguments go to `playwright test`. Refuses to start if :3100 is already serving,
// because Playwright would reuse a dev server started with other switch values.
import { spawn } from "node:child_process";
import net from "node:net";

const KEYS = [
  "FEATURE_BONUS_POINTS",
  "FEATURE_COMEBACK",
  "FEATURE_FORFEITS",
  "FEATURE_SCHOOL_CHECKIN",
  "FEATURE_RIDES",
  "FEATURE_SQUAD_VS_SQUAD",
  "FEATURE_PARENT_ROLE",
  "FEATURE_PARTNER_ROLE",
];

const busy = await new Promise((resolve) => {
  const socket = net.connect(3100, "127.0.0.1");
  socket.once("connect", () => (socket.destroy(), resolve(true)));
  socket.once("error", () => resolve(false));
});
if (busy) {
  console.error("Port 3100 is already in use. Stop that server first so the suite starts one with every switch on.");
  process.exit(1);
}

const env = { ...process.env, ...Object.fromEntries(KEYS.map((k) => [k, "true"])) };
const child = spawn("npx", ["playwright", "test", ...process.argv.slice(2)], { stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 1));
