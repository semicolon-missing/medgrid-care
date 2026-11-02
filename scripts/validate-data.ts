/**
 * Validates src/data/medgrid.json against the schema and the MedGrid hard rules.
 * Usage: npm run validate   (exits 1 on any error)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DATA_FILE, validateData } from "../src/data/rules";

const path = resolve(process.cwd(), DATA_FILE);
let raw: unknown;
try {
  raw = JSON.parse(readFileSync(path, "utf8"));
} catch (e) {
  console.error(`✖ ${DATA_FILE}: cannot read or parse JSON\n  ${(e as Error).message}`);
  process.exit(1);
}

const issues = validateData(raw);
const errors = issues.filter((i) => i.level === "error");
const warnings = issues.filter((i) => i.level === "warning");

for (const w of warnings) {
  console.warn(`⚠ ${w.file} · field: ${w.field}${w.id ? ` · id: ${w.id}` : ""}\n  ${w.message}`);
}
for (const e of errors) {
  console.error(`✖ ${e.file} · field: ${e.field}${e.id ? ` · id: ${e.id}` : ""}\n  ${e.message}`);
}

if (errors.length) {
  console.error(`\nData validation failed: ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`✔ ${DATA_FILE} is valid${warnings.length ? ` (${warnings.length} warning(s))` : ""}.`);
