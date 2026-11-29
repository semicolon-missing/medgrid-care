import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

const DB_DIR = path.resolve(process.cwd(), "server/data");
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const DB_PATH = path.join(DB_DIR, "medgrid.sqlite");
export const db = new DatabaseSync(DB_PATH);

// Enable foreign keys and WAL mode for better concurrency
db.exec("PRAGMA foreign_keys = ON;");
db.exec("PRAGMA journal_mode = WAL;");

export function migrateDatabase() {
  const cols = ['admin_reply', 'admin_replied_at', 'admin_name'];
  for (const col of cols) {
    try { db.exec(`ALTER TABLE quotes ADD COLUMN ${col} TEXT`); } catch {}
  }
  migratePatients();
}

export function migratePatients() {
  // Create table if it doesn't exist yet (safe no-op if already present)
  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'English',
      phone TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
  // Add columns that might be missing on older DB files
  const patientCols = ['country', 'language', 'phone', 'updated_at'];
  for (const col of patientCols) {
    try {
      if (col === 'country') db.exec(`ALTER TABLE patients ADD COLUMN country TEXT NOT NULL DEFAULT ''`);
      else if (col === 'language') db.exec(`ALTER TABLE patients ADD COLUMN language TEXT NOT NULL DEFAULT 'English'`);
      else if (col === 'phone') db.exec(`ALTER TABLE patients ADD COLUMN phone TEXT`);
      else if (col === 'updated_at') db.exec(`ALTER TABLE patients ADD COLUMN updated_at TEXT DEFAULT (datetime('now'))`);
    } catch {}
  }
}

export function initDatabase() {
  db.exec(`
    -- 1. System Metadata
    CREATE TABLE IF NOT EXISTS system_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- 2. Hospitals
    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      accreditation TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      verification_source TEXT NOT NULL,
      beds_total INTEGER NOT NULL,
      beds_available INTEGER NOT NULL,
      specialties TEXT NOT NULL, -- JSON array
      languages TEXT NOT NULL,   -- JSON array
      er_available INTEGER NOT NULL DEFAULT 1,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 3. Doctors (with trust verification level L0 to L4)
    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      languages TEXT NOT NULL, -- JSON array
      experience_years INTEGER NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      registry_name TEXT NOT NULL,
      verification_level TEXT NOT NULL DEFAULT 'L3 (institution-attested)',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    -- 4. Treatments
    CREATE TABLE IF NOT EXISTS treatments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK(system IN ('allopathy', 'ayurveda', 'homeopathy')),
      description TEXT NOT NULL,
      typical_days INTEGER NOT NULL,
      keywords TEXT, -- JSON array
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 5. Packages (Allopathy, price USD assumption)
    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      treatment_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      price_usd REAL NOT NULL,
      is_assumption INTEGER NOT NULL DEFAULT 1,
      inclusions TEXT NOT NULL, -- JSON array
      exclusions TEXT NOT NULL, -- JSON array
      stay_days INTEGER NOT NULL,
      FOREIGN KEY (treatment_id) REFERENCES treatments(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    -- 6. AYUSH Programs (with evidence labels & safety notes)
    CREATE TABLE IF NOT EXISTS ayush_programs (
      id TEXT PRIMARY KEY,
      treatment_id TEXT NOT NULL,
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK(system IN ('ayurveda', 'homeopathy')),
      days INTEGER NOT NULL,
      inclusions TEXT NOT NULL, -- JSON array
      evidence_label TEXT NOT NULL,
      practitioner_ids TEXT NOT NULL, -- JSON array
      safety_note TEXT NOT NULL,
      FOREIGN KEY (treatment_id) REFERENCES treatments(id)
    );

    -- 7. AYUSH Practitioners
    CREATE TABLE IF NOT EXISTS ayush_practitioners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      system TEXT NOT NULL CHECK(system IN ('ayurveda', 'homeopathy')),
      registry TEXT NOT NULL CHECK(registry IN ('NCISM', 'NCH')),
      verified INTEGER NOT NULL DEFAULT 1,
      centre TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 8. Ambulances (GPS & simulation)
    CREATE TABLE IF NOT EXISTS ambulances (
      id TEXT PRIMARY KEY,
      hospital_id TEXT NOT NULL,
      vehicle_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available', 'en_route', 'at_hospital', 'off_duty')),
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      simulated INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    -- 9. Quotes (Inquiry module)
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      language TEXT NOT NULL,
      treatment_id TEXT NOT NULL,
      package_id TEXT,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'received',
      consent_given INTEGER NOT NULL DEFAULT 1,
      simulated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 10. Consent & Audit Trail (Stage 1 / Slide 4 compliance)
    CREATE TABLE IF NOT EXISTS consent_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      action TEXT NOT NULL,
      consent_details TEXT NOT NULL,
      timestamp TEXT DEFAULT (datetime('now'))
    );

    -- 11. Emergency Incidents & Triage Log (Synopsis module)
    CREATE TABLE IF NOT EXISTS emergency_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      symptoms TEXT NOT NULL, -- JSON array
      red_flags_detected TEXT NOT NULL, -- JSON array
      is_emergency INTEGER NOT NULL,
      recommended_hospital_id TEXT,
      assigned_ambulance_id TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 12. Hospital Ratings & Reliability Scores
    CREATE TABLE IF NOT EXISTS hospital_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id TEXT NOT NULL,
      metric TEXT NOT NULL,
      score REAL NOT NULL,
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    -- 13. Travel Visas (AYUSH visa + Medical visa)
    CREATE TABLE IF NOT EXISTS travel_visas (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      points TEXT NOT NULL, -- JSON array
      is_ayush INTEGER DEFAULT 0
    );

    -- 14. Travel Stays
    CREATE TABLE IF NOT EXISTS travel_stays (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      points TEXT NOT NULL -- JSON array
    );

    -- 15. Travel Transfers
    CREATE TABLE IF NOT EXISTS travel_transfers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      points TEXT NOT NULL -- JSON array
    );

    -- 16. Patient Cases (Workflow Stage 1 to 4)
    CREATE TABLE IF NOT EXISTS patient_cases (
      id TEXT PRIMARY KEY,
      patient_name TEXT NOT NULL,
      country TEXT NOT NULL,
      treatment_id TEXT NOT NULL,
      hospital_id TEXT,
      current_stage TEXT NOT NULL DEFAULT 'STAGE-1: INQUIRE' CHECK(current_stage IN (
        'STAGE-1: INQUIRE',
        'STAGE-2: PREPARE',
        'STAGE-3: TREAT',
        'STAGE-4: RECOVER'
      )),
      status TEXT NOT NULL DEFAULT 'in_progress',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 17. Teleconsultations (Stage 1)
    CREATE TABLE IF NOT EXISTS teleconsultations (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      simulated INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (case_id) REFERENCES patient_cases(id),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    );

    -- 18. Escrow Deposits (Stage 2 deposit & payment history)
    CREATE TABLE IF NOT EXISTS escrow_deposits (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'held_in_escrow',
      simulated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (case_id) REFERENCES patient_cases(id)
    );
  `);
}
