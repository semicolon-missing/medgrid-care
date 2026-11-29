import { medGridSchema, type MedGridData } from "./schema";

/**
 * Data rules shared by scripts/validate-data.ts and the unit tests.
 * Pure functions: no file access here.
 */

export const DATA_FILE = "src/data/medgrid.json";

/** Words that must never appear in AYUSH text (whole words, case-insensitive). */
export const BANNED_AYUSH_WORDS = [
  "cure",
  "cures",
  "cured",
  "curing",
  "treats",
  "heal",
  "heals",
  "healing",
  "guaranteed",
  "guarantee",
  "effective",
  "effectiveness",
];

/** Words that would imply how MedGrid earns money. */
export const BANNED_REVENUE_WORDS = [
  "our commission",
  "a commission",
  "commission on",
  "commission of",
  "commission fee",
  "booking fee",
  "platform fee",
  "service fee",
  "referral fee",
  "markup",
  "we earn",
  "medgrid earns",
];

export const EXPECTED_COUNTS = {
  packages: 11,
  hospitals: 20,
  doctors: 10,
  ayurvedaPrograms: 4,
  homeopathyPrograms: 3,
  ayushPractitioners: 12,
  ambulances: 5,
};

const EXPECTED_REGISTRIES: Record<string, readonly string[]> = {
  ayurveda: ["NCISM"],
  homeopathy: ["NCH", "CCRH"],
  yoga: ["Ministry of AYUSH", "CCRYN"],
  naturopathy: ["Ministry of AYUSH", "CCRYN"],
  unani: ["NCISM", "CCRUM"],
  siddha: ["NCISM", "CCRS"],
};

function isCompatibleAyushSystem(programSystem: string, practitionerSystem: string): boolean {
  if (programSystem === practitionerSystem) return true;
  // Yoga and naturopathy are combined under Yoga & Naturopathy in AYUSH
  const yogaNaturopathy = new Set(["yoga", "naturopathy"]);
  return yogaNaturopathy.has(programSystem) && yogaNaturopathy.has(practitionerSystem);
}

/**
 * Calculates quote-to-bill variance (Equation 3.1 in project report):
 * V = (Bfinal - Qquoted) / Qquoted * 100%
 */
export function calculateQuoteVariance(quotedAmount: number, finalBill: number): number {
  if (quotedAmount <= 0) throw new Error("Quoted amount must be positive");
  return ((finalBill - quotedAmount) / quotedAmount) * 100;
}

export interface DataIssue {
  file: string;
  /** Path to the field, e.g. "packages[2].priceUSD". */
  field: string;
  /** Entity id when known. */
  id?: string | undefined;
  message: string;
  level: "error" | "warning";
}

function findBanned(text: string, words: string[]): string[] {
  const hits: string[] = [];
  for (const w of words) {
    const re = new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (re.test(text)) hits.push(w);
  }
  return hits;
}

/** Walk every string inside a value, reporting its path. */
function walkStrings(value: unknown, path: string, cb: (text: string, path: string) => void) {
  if (typeof value === "string") cb(value, path);
  else if (Array.isArray(value)) value.forEach((v, i) => walkStrings(v, `${path}[${i}]`, cb));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) walkStrings(v, path ? `${path}.${k}` : k, cb);
}

function idAt(raw: unknown, path: (string | number)[]): string | undefined {
  let cur: unknown = raw;
  for (const key of path.slice(0, 2)) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  if (cur && typeof cur === "object" && "id" in cur) return String((cur as { id: unknown }).id);
  return undefined;
}

function formatPath(path: (string | number)[]): string {
  return path.reduce<string>(
    (acc, p) => (typeof p === "number" ? `${acc}[${p}]` : acc ? `${acc}.${p}` : p),
    "",
  );
}

export function validateData(raw: unknown, file = DATA_FILE): DataIssue[] {
  const issues: DataIssue[] = [];
  const err = (field: string, message: string, id?: string) =>
    issues.push({ file, field, id, message, level: "error" });

  // 1. Schema
  const parsed = medGridSchema.safeParse(raw);
  if (!parsed.success) {
    for (const e of parsed.error.issues) {
      err(formatPath(e.path), e.message, idAt(raw, e.path));
    }
    return issues;
  }
  const d: MedGridData = parsed.data;

  // 2. Unique ids
  const collections = {
    hospitals: d.hospitals,
    doctors: d.doctors,
    treatments: d.treatments,
    packages: d.packages,
    ayushPrograms: d.ayushPrograms,
    ayushPractitioners: d.ayushPractitioners,
    ambulances: d.ambulances,
  } as const;
  for (const [name, list] of Object.entries(collections)) {
    const seen = new Set<string>();
    list.forEach((item, i) => {
      if (seen.has(item.id)) err(`${name}[${i}].id`, `Duplicate id "${item.id}"`, item.id);
      seen.add(item.id);
    });
  }

  // 3. References
  const hospitalIds = new Set(d.hospitals.map((h) => h.id));
  const treatments = new Map(d.treatments.map((t) => [t.id, t]));
  const practitioners = new Map(d.ayushPractitioners.map((p) => [p.id, p]));

  d.doctors.forEach((doc, i) => {
    if (!hospitalIds.has(doc.hospitalId))
      err(`doctors[${i}].hospitalId`, `Unknown hospital "${doc.hospitalId}"`, doc.id);
  });
  d.packages.forEach((p, i) => {
    if (!hospitalIds.has(p.hospitalId))
      err(`packages[${i}].hospitalId`, `Unknown hospital "${p.hospitalId}"`, p.id);
    const t = treatments.get(p.treatmentId);
    if (!t) err(`packages[${i}].treatmentId`, `Unknown treatment "${p.treatmentId}"`, p.id);
    else if (t.system !== "allopathy")
      err(`packages[${i}].treatmentId`, `Packages are for allopathy only; "${t.id}" is ${t.system}`, p.id);
    if (p.isAssumption !== true)
      err(`packages[${i}].isAssumption`, "Every price must carry isAssumption=true", p.id);
  });
  d.ayushPrograms.forEach((a, i) => {
    const t = treatments.get(a.treatmentId);
    if (!t) err(`ayushPrograms[${i}].treatmentId`, `Unknown treatment "${a.treatmentId}"`, a.id);
    else if (t.system !== a.system)
      err(`ayushPrograms[${i}].system`, `System "${a.system}" does not match treatment "${t.id}" (${t.system})`, a.id);
    if (!a.evidenceLabel?.trim())
      err(`ayushPrograms[${i}].evidenceLabel`, "Every AYUSH program needs an evidence label", a.id);
    a.practitionerIds.forEach((pid, j) => {
      const p = practitioners.get(pid);
      if (!p) err(`ayushPrograms[${i}].practitionerIds[${j}]`, `Unknown practitioner "${pid}"`, a.id);
      else if (!isCompatibleAyushSystem(a.system, p.system))
        err(`ayushPrograms[${i}].practitionerIds[${j}]`, `Practitioner "${pid}" is ${p.system}, program is ${a.system}`, a.id);
    });
  });
  d.ayushPractitioners.forEach((p, i) => {
    const allowed = EXPECTED_REGISTRIES[p.system] ?? ["NCH"];
    if (!allowed.includes(p.registry))
      err(`ayushPractitioners[${i}].registry`, `${p.system} practitioners use ${allowed.join(" or ")}`, p.id);
  });
  d.ambulances.forEach((a, i) => {
    if (!hospitalIds.has(a.hospitalId))
      err(`ambulances[${i}].hospitalId`, `Unknown hospital "${a.hospitalId}"`, a.id);
  });
  d.hospitals.forEach((h, i) => {
    if (h.bedsAvailable > h.bedsTotal)
      err(`hospitals[${i}].bedsAvailable`, "bedsAvailable cannot exceed bedsTotal", h.id);
  });

  // 4. Banned words in AYUSH text
  const checkAyush = (value: unknown, path: string, id: string) =>
    walkStrings(value, path, (text, p) => {
      const hits = findBanned(text, BANNED_AYUSH_WORDS);
      if (hits.length) err(p, `AYUSH text contains banned word(s): ${hits.join(", ")}`, id);
    });
  d.treatments.forEach((t, i) => {
    if (t.system !== "allopathy") checkAyush(t, `treatments[${i}]`, t.id);
  });
  d.ayushPrograms.forEach((a, i) => checkAyush(a, `ayushPrograms[${i}]`, a.id));
  d.ayushPractitioners.forEach((p, i) => checkAyush(p, `ayushPractitioners[${i}]`, p.id));
  d.travelHelp.visa.forEach((v, i) => {
    if (v.isAyush) checkAyush(v, `travelHelp.visa[${i}]`, v.id);
  });

  // 5. No revenue claims anywhere
  walkStrings(d, "", (text, p) => {
    const hits = findBanned(text, BANNED_REVENUE_WORDS);
    if (hits.length) err(p, `Revenue claim word(s) not allowed: ${hits.join(", ")}`);
  });

  // 6. Demo references
  const pkgIds = new Set(d.packages.map((p) => p.id));
  d.meta.demo.comparePackageIds.forEach((pid, i) => {
    if (!pkgIds.has(pid)) err(`meta.demo.comparePackageIds[${i}]`, `Unknown package "${pid}"`);
  });
  if (!treatments.has(d.meta.demo.quotePrefill.treatmentId))
    err("meta.demo.quotePrefill.treatmentId", `Unknown treatment "${d.meta.demo.quotePrefill.treatmentId}"`);
  if (d.meta.demo.quotePrefill.packageId && !pkgIds.has(d.meta.demo.quotePrefill.packageId))
    err("meta.demo.quotePrefill.packageId", `Unknown package "${d.meta.demo.quotePrefill.packageId}"`);
  if (!d.hospitals.some((h) => h.erAvailable))
    err("hospitals", "At least one hospital needs erAvailable=true for the SOS flow");

  // 7. Seed counts (warnings: real data may differ)
  const warn = (field: string, message: string) =>
    issues.push({ file, field, message, level: "warning" });
  const counts = {
    packages: d.packages.length,
    hospitals: d.hospitals.length,
    doctors: d.doctors.length,
    ayurvedaPrograms: d.ayushPrograms.filter((a) => a.system === "ayurveda").length,
    homeopathyPrograms: d.ayushPrograms.filter((a) => a.system === "homeopathy").length,
    ayushPractitioners: d.ayushPractitioners.length,
    ambulances: d.ambulances.length,
  };
  for (const [k, expected] of Object.entries(EXPECTED_COUNTS)) {
    const actual = counts[k as keyof typeof counts];
    if (actual !== expected) warn(k, `Expected ${expected}, found ${actual}`);
  }

  return issues;
}
