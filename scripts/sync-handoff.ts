/**
 * Syncs MedGrid_Developer_Handoff (medgrid.db / CSVs) into src/data/medgrid.json.
 * Usage: npm run sync:handoff
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const scriptPath = resolve(process.cwd(), "scripts/sync-handoff.py");
const result = spawnSync("python3", [scriptPath], { stdio: "inherit" });

if (result.status !== 0) {
  console.error("✖ Failed to sync handoff data.");
  process.exit(result.status ?? 1);
}
