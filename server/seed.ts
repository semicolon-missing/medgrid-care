import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, createSchema, dropSchema, setSchemaVersion, SCHEMA_VERSION, tx } from "./db";
import { validateSeed, type SeedData } from "./seed/validate";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SEED_FILE = path.join(here, "seed", "medgrid-seed.json");

export function loadSeedFile(): SeedData {
  const raw = JSON.parse(fs.readFileSync(SEED_FILE, "utf-8"));
  const { data, issues } = validateSeed(raw);
  if (!data || issues.length) {
    const lines = issues.map((i) => `  - ${i.path}: ${i.message}`).join("\n");
    throw new Error(`Seed file ${SEED_FILE} is invalid:\n${lines}`);
  }
  return data;
}

const J = (v: unknown) => JSON.stringify(v);

/**
 * Drops and recreates all 18 tables, then loads the sample data.
 * Capacity updates are stored relative to "now" so data freshness is meaningful
 * whenever the demo is run.
 */
export function seed(now: Date = new Date()) {
  const d = loadSeedFile();
  dropSchema();
  createSchema();

  tx(() => {
    const cfg = db.prepare("INSERT INTO system_config (key, value) VALUES (?, ?)");
    cfg.run("meta", J(d.meta));
    cfg.run("scoring_weights", J(d.meta.scoringWeights));

    const src = db.prepare("INSERT INTO data_sources (id, name, kind, url) VALUES (?, ?, ?, ?)");
    for (const s of d.dataSources) src.run(s.id, s.name, s.kind, s.url);

    const lvl = db.prepare(
      "INSERT INTO verification_levels (level, code, label, description) VALUES (?, ?, ?, ?)",
    );
    for (const l of d.verificationLevels) lvl.run(l.level, l.code, l.label, l.description);

    const ev = db.prepare(
      "INSERT INTO evidence_labels (id, label, rank, description) VALUES (?, ?, ?, ?)",
    );
    for (const e of d.evidenceLabels) ev.run(e.id, e.label, e.rank, e.description);

    const fac = db.prepare(`INSERT INTO facilities
      (id, kind, name, city, accreditation, verified, beds_total, specialties, systems, languages, er_available, lat, lng, reliability, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const f of d.facilities)
      fac.run(
        f.id,
        f.kind,
        f.name,
        f.city,
        f.accreditation,
        f.verified ? 1 : 0,
        f.bedsTotal,
        J(f.specialties),
        J(f.systems),
        J(f.languages),
        f.erAvailable ? 1 : 0,
        f.lat,
        f.lng,
        f.reliability,
        f.sourceId,
        f.recordedAt,
      );

    const cap =
      db.prepare(`INSERT INTO capacity_updates (facility_id, band, channel, note, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?)`);
    for (const c of d.capacityUpdates) {
      const at = new Date(now.getTime() - c.ageHours * 3600_000).toISOString();
      cap.run(c.facilityId, c.band, c.channel, c.note, c.sourceId, at);
    }

    const doc = db.prepare(`INSERT INTO doctors
      (id, name, specialty, facility_id, languages, experience_years, verification_level, registry_name, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const x of d.doctors)
      doc.run(
        x.id,
        x.name,
        x.specialty,
        x.facilityId,
        J(x.languages),
        x.experienceYears,
        x.verificationLevel,
        x.registryName,
        x.sourceId,
        x.recordedAt,
      );

    const pr = db.prepare(`INSERT INTO ayush_practitioners
      (id, name, system, registry, verification_level, facility_id, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const x of d.ayushPractitioners)
      pr.run(
        x.id,
        x.name,
        x.system,
        x.registry,
        x.verificationLevel,
        x.facilityId,
        x.sourceId,
        x.recordedAt,
      );

    const tr = db.prepare(`INSERT INTO treatments
      (id, name, system, description, typical_days, keywords, required_specialties, related_specialties, required_records, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const t of d.treatments)
      tr.run(
        t.id,
        t.name,
        t.system,
        t.description,
        t.typicalDays,
        J(t.keywords),
        J(t.requiredSpecialties),
        J(t.relatedSpecialties),
        J(t.requiredRecords),
        t.sourceId,
        t.recordedAt,
      );

    const pk = db.prepare(`INSERT INTO packages
      (id, treatment_id, facility_id, price_usd, is_assumption, inclusions, exclusions, stay_days, source_id, recorded_at)
      VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`);
    for (const p of d.packages)
      pk.run(
        p.id,
        p.treatmentId,
        p.facilityId,
        p.priceUSD,
        J(p.inclusions),
        J(p.exclusions),
        p.stayDays,
        p.sourceId,
        p.recordedAt,
      );

    const ap = db.prepare(`INSERT INTO ayush_programs
      (id, treatment_id, name, system, days, price_usd, is_assumption, inclusions, evidence_label_id, evidence_note, practitioner_ids, safety_note, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`);
    for (const a of d.ayushPrograms)
      ap.run(
        a.id,
        a.treatmentId,
        a.name,
        a.system,
        a.days,
        a.priceUSD,
        J(a.inclusions),
        a.evidenceLabelId,
        a.evidenceNote,
        J(a.practitionerIds),
        a.safetyNote,
        a.sourceId,
        a.recordedAt,
      );

    const tg =
      db.prepare(`INSERT INTO travel_guidance (id, category, title, summary, points, is_ayush, source_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const x of d.travelGuidance)
      tg.run(
        x.id,
        x.category,
        x.title,
        x.summary,
        J(x.points),
        x.isAyush ? 1 : 0,
        x.sourceId,
        x.recordedAt,
      );

    db.prepare(
      "INSERT INTO audit_log (actor, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      "system",
      "system",
      "DATABASE_SEEDED",
      "database",
      "medgrid",
      `Loaded sample data version ${d.meta.version}`,
    );
  });
  setSchemaVersion(SCHEMA_VERSION);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seed();
  console.log("✔ Database reset and seeded with sample data (18 entities).");
}
