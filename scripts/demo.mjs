#!/usr/bin/env node
/**
 * One command for the demo: npm run demo
 * 1. Installs dependencies if node_modules is missing or stale.
 * 2. Validates the data file (stops on any error).
 * 3. Starts the dev server.
 */
import { spawnSync, spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

function run(cmd, args, label) {
  console.log(`\n▶ ${label}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) {
    console.error(`\n✖ ${label} failed. Fix the errors above and run "npm run demo" again.`);
    process.exit(r.status ?? 1);
  }
}

const needsInstall =
  !existsSync("node_modules") ||
  !existsSync("node_modules/.bin/vite") ||
  !existsSync("node_modules/.bin/tsx") ||
  statSync("package.json").mtimeMs > statSync("node_modules").mtimeMs;

if (needsInstall) run(npm, ["install"], "Installing dependencies");
else console.log("✔ Dependencies already installed");

run(npx, ["tsx", "scripts/validate-data.ts"], "Validating data (src/data/medgrid.json)");

console.log("\n▶ Starting MedGrid API server + Vite dev server. Open the URL below; add ?demo=1 for the recording.\n");
const api = spawn(npx, ["tsx", "server/index.ts"], { stdio: "inherit", shell: process.platform === "win32" });
const dev = spawn(npx, ["vite", "dev"], { stdio: "inherit", shell: process.platform === "win32" });

function shutdown(code = 0) {
  if (!api.killed) api.kill();
  if (!dev.killed) dev.kill();
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
dev.on("exit", (code) => shutdown(code ?? 0));
api.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`\n✖ API server exited with code ${code}`);
    shutdown(code);
  }
});
