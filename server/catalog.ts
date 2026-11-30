import { db } from "./db";
import type {
  AyushPractitioner,
  AyushProgram,
  CapacityStatus,
  Catalog,
  CatalogMeta,
  DataSource,
  Doctor,
  EvidenceLabel,
  Facility,
  Package,
  TravelGuidance,
  Treatment,
  VerificationLevel,
} from "../shared/types";

type Row = Record<string, unknown>;
const arr = (v: unknown) => JSON.parse(String(v)) as string[];
const str = (v: unknown) => String(v);
const num = (v: unknown) => Number(v);

export function getMeta(): CatalogMeta {
  const row = db.prepare("SELECT value FROM system_config WHERE key = 'meta'").get() as
    Row | undefined;
  if (!row) throw new Error("Database is not seeded");
  return JSON.parse(str(row["value"])) as CatalogMeta;
}

/** Latest capacity update per facility. */
export function latestCapacity(
  staleAfterHours: number,
  now = Date.now(),
): Map<string, CapacityStatus> {
  const rows = db
    .prepare(
      `SELECT c.* FROM capacity_updates c
       WHERE c.id = (SELECT c2.id FROM capacity_updates c2 WHERE c2.facility_id = c.facility_id
                     ORDER BY c2.recorded_at DESC, c2.id DESC LIMIT 1)`,
    )
    .all() as Row[];
  const out = new Map<string, CapacityStatus>();
  for (const r of rows) {
    const recordedAt = str(r["recorded_at"]);
    out.set(str(r["facility_id"]), {
      band: str(r["band"]) as CapacityStatus["band"],
      recordedAt,
      channel: str(r["channel"]),
      sourceId: str(r["source_id"]),
      stale: now - Date.parse(recordedAt) > staleAfterHours * 3600_000,
    });
  }
  return out;
}

export function getCatalog(): Catalog {
  const meta = getMeta();
  const capacity = latestCapacity(meta.capacityStaleAfterHours);

  const dataSources = (db.prepare("SELECT * FROM data_sources ORDER BY id").all() as Row[]).map(
    (r): DataSource => ({
      id: str(r["id"]),
      name: str(r["name"]),
      kind: str(r["kind"]) as DataSource["kind"],
      url: r["url"] == null ? null : str(r["url"]),
    }),
  );

  const verificationLevels = (
    db.prepare("SELECT * FROM verification_levels ORDER BY level").all() as Row[]
  ).map((r): VerificationLevel => ({
    level: num(r["level"]) as VerificationLevel["level"],
    code: str(r["code"]),
    label: str(r["label"]),
    description: str(r["description"]),
  }));

  const evidenceLabels = (
    db.prepare("SELECT * FROM evidence_labels ORDER BY rank DESC").all() as Row[]
  ).map((r): EvidenceLabel => ({
    id: str(r["id"]),
    label: str(r["label"]),
    rank: num(r["rank"]),
    description: str(r["description"]),
  }));

  const facilities = (
    db.prepare("SELECT * FROM facilities ORDER BY kind, name").all() as Row[]
  ).map((r): Facility => ({
    id: str(r["id"]),
    kind: str(r["kind"]) as Facility["kind"],
    name: str(r["name"]),
    city: str(r["city"]),
    accreditation: str(r["accreditation"]),
    verified: r["verified"] === 1,
    bedsTotal: r["beds_total"] == null ? null : num(r["beds_total"]),
    specialties: arr(r["specialties"]),
    systems: arr(r["systems"]) as Facility["systems"],
    languages: arr(r["languages"]),
    erAvailable: r["er_available"] === 1,
    lat: num(r["lat"]),
    lng: num(r["lng"]),
    reliability: num(r["reliability"]),
    sourceId: str(r["source_id"]),
    recordedAt: str(r["recorded_at"]),
    capacity: capacity.get(str(r["id"])) ?? null,
  }));

  const doctors = (db.prepare("SELECT * FROM doctors ORDER BY name").all() as Row[]).map(
    (r): Doctor => ({
      id: str(r["id"]),
      name: str(r["name"]),
      specialty: str(r["specialty"]),
      facilityId: str(r["facility_id"]),
      languages: arr(r["languages"]),
      experienceYears: num(r["experience_years"]),
      verificationLevel: num(r["verification_level"]),
      registryName: str(r["registry_name"]),
      sourceId: str(r["source_id"]),
      recordedAt: str(r["recorded_at"]),
    }),
  );

  const ayushPractitioners = (
    db.prepare("SELECT * FROM ayush_practitioners ORDER BY name").all() as Row[]
  ).map((r): AyushPractitioner => ({
    id: str(r["id"]),
    name: str(r["name"]),
    system: str(r["system"]) as AyushPractitioner["system"],
    registry: str(r["registry"]),
    verificationLevel: num(r["verification_level"]),
    facilityId: str(r["facility_id"]),
    sourceId: str(r["source_id"]),
    recordedAt: str(r["recorded_at"]),
  }));

  const treatments = (db.prepare("SELECT * FROM treatments").all() as Row[]).map(
    (r): Treatment => ({
      id: str(r["id"]),
      name: str(r["name"]),
      system: str(r["system"]) as Treatment["system"],
      description: str(r["description"]),
      typicalDays: num(r["typical_days"]),
      keywords: arr(r["keywords"]),
      requiredSpecialties: arr(r["required_specialties"]),
      relatedSpecialties: arr(r["related_specialties"]),
      requiredRecords: arr(r["required_records"]),
      sourceId: str(r["source_id"]),
      recordedAt: str(r["recorded_at"]),
    }),
  );

  const packages = (db.prepare("SELECT * FROM packages ORDER BY price_usd").all() as Row[]).map(
    (r): Package => ({
      id: str(r["id"]),
      treatmentId: str(r["treatment_id"]),
      facilityId: str(r["facility_id"]),
      priceUSD: num(r["price_usd"]),
      isAssumption: true,
      inclusions: arr(r["inclusions"]),
      exclusions: arr(r["exclusions"]),
      stayDays: num(r["stay_days"]),
      sourceId: str(r["source_id"]),
      recordedAt: str(r["recorded_at"]),
    }),
  );

  const ayushPrograms = (db.prepare("SELECT * FROM ayush_programs").all() as Row[]).map(
    (r): AyushProgram => ({
      id: str(r["id"]),
      treatmentId: str(r["treatment_id"]),
      name: str(r["name"]),
      system: str(r["system"]) as AyushProgram["system"],
      days: num(r["days"]),
      priceUSD: num(r["price_usd"]),
      isAssumption: true,
      inclusions: arr(r["inclusions"]),
      evidenceLabelId: str(r["evidence_label_id"]),
      evidenceNote: str(r["evidence_note"]),
      practitionerIds: arr(r["practitioner_ids"]),
      safetyNote: str(r["safety_note"]),
      sourceId: str(r["source_id"]),
      recordedAt: str(r["recorded_at"]),
    }),
  );

  const travelGuidance = (db.prepare("SELECT * FROM travel_guidance").all() as Row[]).map(
    (r): TravelGuidance => ({
      id: str(r["id"]),
      category: str(r["category"]) as TravelGuidance["category"],
      title: str(r["title"]),
      summary: str(r["summary"]),
      points: arr(r["points"]),
      isAyush: r["is_ayush"] === 1,
      sourceId: str(r["source_id"]),
      recordedAt: str(r["recorded_at"]),
    }),
  );

  return {
    meta,
    dataSources,
    verificationLevels,
    evidenceLabels,
    facilities,
    doctors,
    ayushPractitioners,
    treatments,
    packages,
    ayushPrograms,
    travelGuidance,
    generatedAt: new Date().toISOString(),
  };
}

/* ── Search (Discover: by treatment or by system of medicine) ─────────── */

function normalise(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SYSTEM_ALIASES: Record<string, string> = {
  homoeopathy: "homeopathy",
  ayush: "ayush",
  allopathic: "allopathy",
  modern: "allopathy",
  ayurvedic: "ayurveda",
};

export function searchTreatments(catalog: Catalog, query: string, system?: string): Treatment[] {
  let list = catalog.treatments;
  if (system === "ayush") list = list.filter((t) => t.system !== "allopathy");
  else if (system) list = list.filter((t) => t.system === system);

  const q = normalise(query);
  if (!q) return [...list].sort((a, b) => a.name.localeCompare(b.name));
  const tokens = q.split(" ").map((tok) => SYSTEM_ALIASES[tok] ?? tok);

  const scored = list
    .map((t) => {
      const programs = catalog.ayushPrograms
        .filter((p) => p.treatmentId === t.id)
        .map((p) => p.name);
      const name = normalise(t.name);
      const systemWords = t.system === "allopathy" ? "allopathy" : `${t.system} ayush`;
      const hay = normalise(
        [t.name, t.description, systemWords, ...t.keywords, ...programs].join(" "),
      );
      if (!tokens.every((tok) => hay.includes(tok))) return null;
      let score = 0;
      if (name === q) score += 100;
      if (name.includes(q)) score += 50;
      tokens.forEach((tok) => name.includes(tok) && (score += 10));
      if (t.keywords.some((k) => normalise(k) === q)) score += 40;
      return { t, score };
    })
    .filter((x): x is { t: Treatment; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.t.name.localeCompare(b.t.name));
  return scored.map((x) => x.t);
}
