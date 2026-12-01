import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

/**
 * One SQLite database of 18 data entities (report §2.8.3, Table 2.5).
 *
 *  Group              Entities
 *  ─────────────────  ───────────────────────────────────────────────────────────
 *  Configuration      1 system_config
 *  Trust              2 data_sources, 3 verification_levels, 4 evidence_labels
 *  Providers          5 facilities (hospitals + AYUSH centres), 6 capacity_updates,
 *                     7 doctors, 8 ayush_practitioners, 9 treatments, 10 packages,
 *                     11 ayush_programs, 12 travel_guidance
 *  Cases              13 patients, 14 enquiries, 15 patient_records, 16 synopses
 *  Consent and audit  17 consents, 18 audit_log
 *
 * MEDGRID_DB sets the file path; ":memory:" is used by the test suite.
 */

export const SCHEMA_VERSION = 3;

export const ENTITY_TABLES = [
  "system_config",
  "data_sources",
  "verification_levels",
  "evidence_labels",
  "facilities",
  "capacity_updates",
  "doctors",
  "ayush_practitioners",
  "treatments",
  "packages",
  "ayush_programs",
  "travel_guidance",
  "patients",
  "enquiries",
  "patient_records",
  "synopses",
  "consents",
  "audit_log",
] as const;

function resolveDbPath(): string {
  const fromEnv = process.env["MEDGRID_DB"];
  if (fromEnv === ":memory:") return fromEnv;
  const file = fromEnv
    ? path.resolve(fromEnv)
    : path.resolve(process.cwd(), "server/data/medgrid.sqlite");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

export const DB_PATH = resolveDbPath();
export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys = ON;");
if (DB_PATH !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");

const SYSTEM_CHECK = "('allopathy','ayurveda','yoga','naturopathy','unani','siddha','homeopathy')";
const AYUSH_CHECK = "('ayurveda','yoga','naturopathy','unani','siddha','homeopathy')";

export function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,                       -- JSON
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    CREATE TABLE IF NOT EXISTS data_sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('registry','provider','partner','government')),
      url TEXT
    );

    CREATE TABLE IF NOT EXISTS verification_levels (
      level INTEGER PRIMARY KEY CHECK (level BETWEEN 0 AND 4),
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evidence_labels (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      rank INTEGER NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('hospital','ayush_centre')),
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      accreditation TEXT NOT NULL,
      verified INTEGER NOT NULL,
      beds_total INTEGER,
      specialties TEXT NOT NULL,                 -- JSON array
      systems TEXT NOT NULL,                     -- JSON array
      languages TEXT NOT NULL,                   -- JSON array
      er_available INTEGER NOT NULL DEFAULT 0,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      reliability REAL NOT NULL CHECK (reliability BETWEEN 0 AND 1),
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS capacity_updates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      band TEXT NOT NULL CHECK (band IN ('high','medium','low','full')),
      channel TEXT NOT NULL,
      note TEXT,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_capacity_facility ON capacity_updates(facility_id, recorded_at);

    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      facility_id TEXT NOT NULL REFERENCES facilities(id),
      languages TEXT NOT NULL,
      experience_years INTEGER NOT NULL,
      verification_level INTEGER NOT NULL REFERENCES verification_levels(level),
      registry_name TEXT NOT NULL,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ayush_practitioners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK (system IN ${AYUSH_CHECK}),
      registry TEXT NOT NULL,
      verification_level INTEGER NOT NULL REFERENCES verification_levels(level),
      facility_id TEXT NOT NULL REFERENCES facilities(id),
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS treatments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK (system IN ${SYSTEM_CHECK}),
      description TEXT NOT NULL,
      typical_days INTEGER NOT NULL,
      keywords TEXT NOT NULL,
      required_specialties TEXT NOT NULL,
      related_specialties TEXT NOT NULL,
      required_records TEXT NOT NULL,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      treatment_id TEXT NOT NULL REFERENCES treatments(id),
      facility_id TEXT NOT NULL REFERENCES facilities(id),
      price_usd REAL NOT NULL CHECK (price_usd > 0),
      is_assumption INTEGER NOT NULL DEFAULT 1 CHECK (is_assumption = 1),
      inclusions TEXT NOT NULL,
      exclusions TEXT NOT NULL,
      stay_days INTEGER NOT NULL,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ayush_programs (
      id TEXT PRIMARY KEY,
      treatment_id TEXT NOT NULL REFERENCES treatments(id),
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK (system IN ${AYUSH_CHECK}),
      days INTEGER NOT NULL,
      price_usd REAL NOT NULL CHECK (price_usd > 0),
      is_assumption INTEGER NOT NULL DEFAULT 1 CHECK (is_assumption = 1),
      inclusions TEXT NOT NULL,
      evidence_label_id TEXT NOT NULL REFERENCES evidence_labels(id),
      evidence_note TEXT NOT NULL,
      practitioner_ids TEXT NOT NULL,
      safety_note TEXT NOT NULL,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS travel_guidance (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL CHECK (category IN ('visa','stay','transfer')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      points TEXT NOT NULL,
      is_ayush INTEGER NOT NULL DEFAULT 0,
      source_id TEXT NOT NULL REFERENCES data_sources(id),
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'English',
      phone TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      reference TEXT PRIMARY KEY,
      patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      language TEXT NOT NULL,
      treatment_id TEXT NOT NULL REFERENCES treatments(id),
      package_id TEXT,                           -- package or AYUSH programme id
      arrival_code TEXT NOT NULL,
      facility_id TEXT REFERENCES facilities(id),
      message TEXT,
      status TEXT NOT NULL CHECK (status IN ('records_requested','quote_issued','teleconsult_scheduled','suitable','second_opinion_offered','treated')),
      decision TEXT NOT NULL,                    -- JSON InquiryDecision (rules trace)
      quote TEXT,                                -- JSON IssuedQuote
      coordinator_note TEXT,
      coordinator_name TEXT,
      teleconsult_at TEXT,
      doctor_decision TEXT NOT NULL DEFAULT 'pending' CHECK (doctor_decision IN ('pending','suitable','declined')),
      final_bill_usd REAL,
      variance_pct REAL,
      room_type TEXT NOT NULL DEFAULT 'semi-private',
      complexity_band TEXT NOT NULL DEFAULT 'medium',
      grade TEXT NOT NULL DEFAULT 'standard',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enquiry_reference TEXT NOT NULL REFERENCES enquiries(reference) ON DELETE CASCADE,
      record_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('provided','missing')),
      shared_with_facility_id TEXT REFERENCES facilities(id),
      shared_at TEXT,
      UNIQUE (enquiry_reference, record_name)
    );

    CREATE TABLE IF NOT EXISTS synopses (
      id TEXT PRIMARY KEY,
      enquiry_reference TEXT NOT NULL REFERENCES enquiries(reference) ON DELETE CASCADE,
      facility_id TEXT NOT NULL REFERENCES facilities(id),
      content TEXT NOT NULL,                     -- JSON
      generated_by TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      shared_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS consents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enquiry_reference TEXT NOT NULL REFERENCES enquiries(reference) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      statement TEXT NOT NULL,
      granted INTEGER NOT NULL CHECK (granted IN (0,1)),
      granted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      subject_name TEXT,
      details TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prediction_log (
      id TEXT PRIMARY KEY,
      at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      model_version TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('api','quote')),
      enquiry_reference TEXT REFERENCES enquiries(reference) ON DELETE SET NULL,
      treatment TEXT NOT NULL,
      system TEXT NOT NULL,
      city TEXT NOT NULL,
      estimate_usd REAL NOT NULL,
      band_low_usd REAL NOT NULL,
      band_high_usd REAL NOT NULL,
      estimated_turnaround_hours REAL NOT NULL,
      inputs_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_prediction_log_at ON prediction_log(at);
  `);
}

/** Non-destructive migration for existing v2 SQLite files when prediction_log is added. */
export function migrateSchema() {
  const v = schemaVersion();
  if (v === 2) {
    createSchema();
    const cols = (db.prepare("PRAGMA table_info(enquiries)").all() as { name: string }[]).map(
      (c) => c.name,
    );
    if (!cols.includes("room_type"))
      db.exec("ALTER TABLE enquiries ADD COLUMN room_type TEXT NOT NULL DEFAULT 'semi-private';");
    if (!cols.includes("complexity_band"))
      db.exec("ALTER TABLE enquiries ADD COLUMN complexity_band TEXT NOT NULL DEFAULT 'medium';");
    if (!cols.includes("grade"))
      db.exec("ALTER TABLE enquiries ADD COLUMN grade TEXT NOT NULL DEFAULT 'standard';");
    setSchemaVersion(SCHEMA_VERSION);
  }
}

/** Drop every table (used when the schema version changes, and by the demo reset). */
export function dropSchema() {
  db.exec("PRAGMA foreign_keys = OFF;");
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[];
  for (const t of tables) db.exec(`DROP TABLE IF EXISTS "${t.name}"`);
  db.exec("PRAGMA foreign_keys = ON;");
}

export function schemaVersion(): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  return row.user_version;
}

export function setSchemaVersion(v: number) {
  db.exec(`PRAGMA user_version = ${Number(v)}`);
}

/** Run fn inside a transaction; rolls back on any error. */
export function tx<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export const nowIso = () => new Date().toISOString();
