#!/usr/bin/env node
/**
 * npm run dev (alias: npm run demo)
 *  1. installs dependencies if they are missing,
 *  2. validates the seed data (stops on any error),
 *  3. starts the API on :3001 (restarts on change) and the React app on :8080.
 * Open http://localhost:8080
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const win = process.platform === "win32";
const npm = win ? "npm.cmd" : "npm";
const npx = win ? "npx.cmd" : "npx";
const opts = { stdio: "inherit", shell: win };

if (!existsSync("node_modules/.bin/vite") || !existsSync("node_modules/.bin/tsx")) {
  console.log("▶ Installing dependencies…");
  if (spawnSync(npm, ["install"], opts).status !== 0) process.exit(1);
}

console.log("▶ Validating seed data…");
if (spawnSync(npx, ["tsx", "scripts/validate-data.ts"], opts).status !== 0) {
  console.error('✖ Fix the data errors above, then run "npm run dev" again.');
  process.exit(1);
}

console.log("▶ Starting API (:3001) and web app (:8080). Open http://localhost:8080\n");
const api = spawn(npx, ["tsx", "watch", "--clear-screen=false", "server/index.ts"], opts);
const web = spawn(npx, ["vite", "--port", "8080"], opts);

const stop = (code = 0) => {
  api.kill();
  web.kill();
  process.exit(code);
};
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
web.on("exit", (c) => stop(c ?? 0));
api.on("exit", (c) => c && stop(c));
