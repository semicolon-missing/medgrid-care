import { z } from "zod";
import { SYSTEMS } from "../../shared/types";

/**
 * Contract for server/seed/medgrid-seed.json, the sample data loaded into SQLite.
 * `npm run validate` runs this before the demo starts; the server refuses to seed
 * from an invalid file.
 */

const id = z.string().min(1);
const text = z.string().min(1);
const list = z.array(text);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Use an ISO date, e.g. 2026-11-20");
const system = z.enum(SYSTEMS);
const ayushSystem = z.enum(["ayurveda", "yoga", "naturopathy", "unani", "siddha", "homeopathy"]);
const provenance = { sourceId: id, recordedAt: date };

export const seedSchema = z.object({
  meta: z.object({
    version: text,
    languages: list.min(1),
    countries: list.min(1),
    emergency: z.object({ number: text, label: text }),
    travelDisclaimer: text,
    scoringWeights: z.object({
      travel: z.number().min(0),
      capability: z.number().min(0),
      capacity: z.number().min(0),
      reliability: z.number().min(0),
    }),
    capacityStaleAfterHours: z.number().positive(),
    arrivalPoints: z
      .array(z.object({ code: text, name: text, lat: z.number(), lng: z.number() }))
      .min(1),
    demo: z.object({
      quotePrefill: z.object({
        name: text,
        country: text,
        language: text,
        treatmentId: id,
        packageId: id.optional(),
        arrivalCode: text,
        message: z.string().optional(),
      }),
      comparePackageIds: z.tuple([id, id]),
    }),
  }),
  dataSources: z.array(
    z.object({
      id,
      name: text,
      kind: z.enum(["registry", "provider", "partner", "government"]),
      url: z.string().nullable(),
    }),
  ),
  verificationLevels: z.array(
    z.object({ level: z.number().int().min(0).max(4), code: text, label: text, description: text }),
  ),
  evidenceLabels: z.array(z.object({ id, label: text, rank: z.number().int(), description: text })),
  facilities: z.array(
    z.object({
      id,
      kind: z.enum(["hospital", "ayush_centre"]),
      name: text,
      city: text,
      accreditation: text,
      verified: z.boolean(),
      bedsTotal: z.number().int().positive().nullable(),
      specialties: list.min(1),
      systems: z.array(system).min(1),
      languages: list.min(1),
      erAvailable: z.boolean(),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      reliability: z.number().min(0).max(1),
      ...provenance,
    }),
  ),
  capacityUpdates: z.array(
    z.object({
      facilityId: id,
      band: z.enum(["high", "medium", "low", "full"]),
      channel: text,
      ageHours: z.number().nonnegative(),
      note: z.string(),
      sourceId: id,
    }),
  ),
  doctors: z.array(
    z.object({
      id,
      name: text,
      specialty: text,
      facilityId: id,
      languages: list.min(1),
      experienceYears: z.number().int().nonnegative(),
      verificationLevel: z.number().int().min(0).max(4),
      registryName: text,
      ...provenance,
    }),
  ),
  ayushPractitioners: z.array(
    z.object({
      id,
      name: text,
      system: ayushSystem,
      registry: text,
      verificationLevel: z.number().int().min(0).max(4),
      facilityId: id,
      ...provenance,
    }),
  ),
  treatments: z.array(
    z.object({
      id,
      name: text,
      system,
      description: text,
      typicalDays: z.number().int().positive(),
      keywords: z.array(z.string()),
      requiredSpecialties: z.array(z.string()),
      relatedSpecialties: z.array(z.string()),
      requiredRecords: list.min(1),
      ...provenance,
    }),
  ),
  packages: z.array(
    z.object({
      id,
      treatmentId: id,
      facilityId: id,
      priceUSD: z.number().positive(),
      isAssumption: z.literal(true),
      inclusions: list.min(1),
      exclusions: list.min(1),
      stayDays: z.number().int().positive(),
      ...provenance,
    }),
  ),
  ayushPrograms: z.array(
    z.object({
      id,
      treatmentId: id,
      name: text,
      system: ayushSystem,
      days: z.number().int().positive(),
      priceUSD: z.number().positive(),
      isAssumption: z.literal(true),
      inclusions: list.min(1),
      evidenceLabelId: id,
      evidenceNote: z.string(),
      practitionerIds: z.array(id).min(1),
      safetyNote: text,
      ...provenance,
    }),
  ),
  travelGuidance: z.array(
    z.object({
      id,
      category: z.enum(["visa", "stay", "transfer"]),
      title: text,
      summary: text,
      points: list.min(1),
      isAyush: z.boolean(),
      ...provenance,
    }),
  ),
});

export type SeedData = z.infer<typeof seedSchema>;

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

/** Words that would imply how MedGrid earns money (commercial model is out of scope, §1.3). */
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

export interface SeedIssue {
  path: string;
  message: string;
}

function findBanned(value: string, words: string[]) {
  return words.filter((w) => new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i").test(value));
}

function walk(value: unknown, path: string, cb: (s: string, p: string) => void) {
  if (typeof value === "string") cb(value, path);
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, cb));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, cb);
}

export function validateSeed(raw: unknown): { data: SeedData | null; issues: SeedIssue[] } {
  const parsed = seedSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      data: null,
      issues: parsed.error.issues.map((e) => ({ path: e.path.join("."), message: e.message })),
    };
  }
  const d = parsed.data;
  const issues: SeedIssue[] = [];
  const err = (path: string, message: string) => issues.push({ path, message });

  const unique = (name: string, ids: string[]) => {
    const seen = new Set<string>();
    ids.forEach((x, i) => {
      if (seen.has(x)) err(`${name}[${i}].id`, `Duplicate id "${x}"`);
      seen.add(x);
    });
    return seen;
  };
  const sources = unique(
    "dataSources",
    d.dataSources.map((s) => s.id),
  );
  const facilities = unique(
    "facilities",
    d.facilities.map((f) => f.id),
  );
  unique(
    "doctors",
    d.doctors.map((x) => x.id),
  );
  const practitioners = unique(
    "ayushPractitioners",
    d.ayushPractitioners.map((x) => x.id),
  );
  const treatments = new Map(d.treatments.map((t) => [t.id, t]));
  unique(
    "treatments",
    d.treatments.map((x) => x.id),
  );
  const packages = unique(
    "packages",
    d.packages.map((x) => x.id),
  );
  unique(
    "ayushPrograms",
    d.ayushPrograms.map((x) => x.id),
  );
  const evidence = new Set(d.evidenceLabels.map((e) => e.id));
  const levels = new Set(d.verificationLevels.map((l) => l.level));

  for (const l of [0, 1, 2, 3, 4])
    if (!levels.has(l)) err("verificationLevels", `Level L${l} is missing`);

  const checkSource = (path: string, sid: string) => {
    if (!sources.has(sid)) err(`${path}.sourceId`, `Unknown source "${sid}"`);
  };
  d.facilities.forEach((f, i) => checkSource(`facilities[${i}]`, f.sourceId));
  d.capacityUpdates.forEach((c, i) => {
    if (!facilities.has(c.facilityId))
      err(`capacityUpdates[${i}].facilityId`, `Unknown facility "${c.facilityId}"`);
    checkSource(`capacityUpdates[${i}]`, c.sourceId);
  });
  d.doctors.forEach((x, i) => {
    if (!facilities.has(x.facilityId))
      err(`doctors[${i}].facilityId`, `Unknown facility "${x.facilityId}"`);
    checkSource(`doctors[${i}]`, x.sourceId);
  });
  d.ayushPractitioners.forEach((x, i) => {
    if (!facilities.has(x.facilityId))
      err(`ayushPractitioners[${i}].facilityId`, `Unknown facility "${x.facilityId}"`);
    checkSource(`ayushPractitioners[${i}]`, x.sourceId);
  });
  d.treatments.forEach((t, i) => checkSource(`treatments[${i}]`, t.sourceId));
  d.packages.forEach((p, i) => {
    const t = treatments.get(p.treatmentId);
    if (!t) err(`packages[${i}].treatmentId`, `Unknown treatment "${p.treatmentId}"`);
    else if (t.system !== "allopathy")
      err(`packages[${i}].treatmentId`, "Hospital packages are for allopathy treatments");
    if (!facilities.has(p.facilityId))
      err(`packages[${i}].facilityId`, `Unknown facility "${p.facilityId}"`);
    checkSource(`packages[${i}]`, p.sourceId);
  });
  d.ayushPrograms.forEach((a, i) => {
    const t = treatments.get(a.treatmentId);
    if (!t) err(`ayushPrograms[${i}].treatmentId`, `Unknown treatment "${a.treatmentId}"`);
    if (!evidence.has(a.evidenceLabelId))
      err(
        `ayushPrograms[${i}].evidenceLabelId`,
        "Every AYUSH programme needs a known evidence label",
      );
    a.practitionerIds.forEach((pid, j) => {
      if (!practitioners.has(pid))
        err(`ayushPrograms[${i}].practitionerIds[${j}]`, `Unknown practitioner "${pid}"`);
    });
    checkSource(`ayushPrograms[${i}]`, a.sourceId);
  });
  d.travelGuidance.forEach((x, i) => checkSource(`travelGuidance[${i}]`, x.sourceId));

  const w = d.meta.scoringWeights;
  const sum = w.travel + w.capability + w.capacity + w.reliability;
  if (Math.abs(sum - 1) > 1e-9)
    err("meta.scoringWeights", `Weights w1..w4 must sum to 1 (they sum to ${sum})`);
  d.meta.demo.comparePackageIds.forEach((pid, i) => {
    if (!packages.has(pid)) err(`meta.demo.comparePackageIds[${i}]`, `Unknown package "${pid}"`);
  });
  if (!treatments.has(d.meta.demo.quotePrefill.treatmentId))
    err("meta.demo.quotePrefill.treatmentId", "Unknown treatment");
  if (!d.meta.arrivalPoints.some((a) => a.code === d.meta.demo.quotePrefill.arrivalCode))
    err("meta.demo.quotePrefill.arrivalCode", "Unknown arrival point");

  const ayushText: [unknown, string][] = [
    ...d.treatments
      .filter((t) => t.system !== "allopathy")
      .map((t, i) => [t, `treatments(ayush)[${i}]`] as [unknown, string]),
    ...d.ayushPrograms.map((a, i) => [a, `ayushPrograms[${i}]`] as [unknown, string]),
    ...d.travelGuidance
      .filter((x) => x.isAyush)
      .map((x, i) => [x, `travelGuidance(ayush)[${i}]`] as [unknown, string]),
  ];
  for (const [value, path] of ayushText)
    walk(value, path, (s, p) => {
      const hits = findBanned(s, BANNED_AYUSH_WORDS);
      if (hits.length) err(p, `AYUSH text contains banned word(s): ${hits.join(", ")}`);
    });
  walk(d, "", (s, p) => {
    const hits = findBanned(s, BANNED_REVENUE_WORDS);
    if (hits.length) err(p, `Revenue claim word(s) not allowed: ${hits.join(", ")}`);
  });

  return { data: d, issues };
}
