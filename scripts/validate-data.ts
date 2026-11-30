import fs from "node:fs";
import { SEED_FILE } from "../server/seed";
import { validateSeed } from "../server/seed/validate";

const raw = JSON.parse(fs.readFileSync(SEED_FILE, "utf-8"));
const { data, issues } = validateSeed(raw);
if (!data || issues.length) {
  console.error(`✖ ${SEED_FILE} has ${issues.length} problem(s):`);
  for (const i of issues) console.error(`  - ${i.path}: ${i.message}`);
  process.exit(1);
}
console.log(
  `✔ Seed data is valid: ${data.facilities.length} facilities, ${data.doctors.length} doctors, ` +
    `${data.ayushPractitioners.length} AYUSH practitioners, ${data.treatments.length} treatments, ` +
    `${data.packages.length} packages, ${data.ayushPrograms.length} AYUSH programmes.`,
);
