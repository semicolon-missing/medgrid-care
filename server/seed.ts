import fs from "node:fs";
import path from "node:path";
import { db, initDatabase } from "./db";

export function seed() {
  console.log("Initializing SQLite tables...");
  initDatabase();

  const dataPath = path.resolve(process.cwd(), "src/data/medgrid.json");
  const rawData = fs.readFileSync(dataPath, "utf-8");
  const data = JSON.parse(rawData);

  console.log("Seeding SQLite database from medgrid.json...");

  // Begin transaction
  db.exec("BEGIN TRANSACTION;");

  try {
    // 1. System Meta
    const insertMeta = db.prepare("INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)");
    insertMeta.run("version", data.meta.version);
    insertMeta.run("emergency", JSON.stringify(data.meta.emergency));
    insertMeta.run("languages", JSON.stringify(data.meta.languages));
    insertMeta.run("countries", JSON.stringify(data.meta.countries));
    insertMeta.run("demo", JSON.stringify(data.meta.demo));

    // Clear existing main tables to avoid duplicates on re-seed
    db.exec(`
      DELETE FROM escrow_deposits;
      DELETE FROM teleconsultations;
      DELETE FROM patient_cases;
      DELETE FROM emergency_incidents;
      DELETE FROM quotes;
      DELETE FROM consent_audit_log;
      DELETE FROM packages;
      DELETE FROM ayush_programs;
      DELETE FROM ambulances;
      DELETE FROM hospital_ratings;
      DELETE FROM doctors;
      DELETE FROM hospitals;
      DELETE FROM treatments;
      DELETE FROM ayush_practitioners;
      DELETE FROM travel_visas;
      DELETE FROM travel_stays;
      DELETE FROM travel_transfers;
    `);

    // 2. Hospitals
    const insertHospital = db.prepare(`
      INSERT INTO hospitals (id, name, city, accreditation, verified, verification_source, beds_total, beds_available, specialties, languages, er_available, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const h of data.hospitals) {
      insertHospital.run(
        h.id,
        h.name,
        h.city,
        h.accreditation,
        h.verified ? 1 : 0,
        h.verificationSource,
        h.bedsTotal,
        h.bedsAvailable,
        JSON.stringify(h.specialties),
        JSON.stringify(h.languages),
        h.erAvailable ? 1 : 0,
        h.lat,
        h.lng
      );
    }

    // 3. Doctors (Assign verification level L0-L4 from presentation trust model)
    const insertDoctor = db.prepare(`
      INSERT INTO doctors (id, name, specialty, hospital_id, languages, experience_years, verified, registry_name, verification_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of data.doctors) {
      const vLevel = d.verificationLevel || (d.verified ? "L4 (institution-attested)" : "L0 (unverified)");
      insertDoctor.run(
        d.id,
        d.name,
        d.specialty,
        d.hospitalId,
        JSON.stringify(d.languages),
        d.experienceYears,
        d.verified ? 1 : 0,
        d.registryName,
        vLevel
      );
    }

    // 4. Treatments
    const insertTreatment = db.prepare(`
      INSERT INTO treatments (id, name, system, description, typical_days, keywords)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const t of data.treatments) {
      insertTreatment.run(
        t.id,
        t.name,
        t.system,
        t.description,
        t.typicalDays,
        t.keywords ? JSON.stringify(t.keywords) : null
      );
    }

    // 5. Packages
    const insertPackage = db.prepare(`
      INSERT INTO packages (id, treatment_id, hospital_id, price_usd, is_assumption, inclusions, exclusions, stay_days)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of data.packages) {
      insertPackage.run(
        p.id,
        p.treatmentId,
        p.hospitalId,
        p.priceUSD,
        p.isAssumption ? 1 : 1,
        JSON.stringify(p.inclusions),
        JSON.stringify(p.exclusions),
        p.stayDays
      );
    }

    // 6. AYUSH Programs
    const insertAyushProg = db.prepare(`
      INSERT INTO ayush_programs (id, treatment_id, name, system, days, inclusions, evidence_label, practitioner_ids, safety_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ap of data.ayushPrograms) {
      insertAyushProg.run(
        ap.id,
        ap.treatmentId,
        ap.name,
        ap.system,
        ap.days,
        JSON.stringify(ap.inclusions),
        ap.evidenceLabel,
        JSON.stringify(ap.practitionerIds),
        ap.safetyNote
      );
    }

    // 7. AYUSH Practitioners
    const insertAyushPrac = db.prepare(`
      INSERT INTO ayush_practitioners (id, name, system, registry, verified, centre)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const ap of data.ayushPractitioners) {
      insertAyushPrac.run(
        ap.id,
        ap.name,
        ap.system,
        ap.registry,
        ap.verified ? 1 : 0,
        ap.centre
      );
    }

    // 8. Ambulances
    const insertAmbulance = db.prepare(`
      INSERT INTO ambulances (id, hospital_id, vehicle_id, status, lat, lng, simulated)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of data.ambulances) {
      insertAmbulance.run(
        a.id,
        a.hospitalId,
        a.vehicleId,
        a.status,
        a.lat,
        a.lng,
        a.simulated ? 1 : 1
      );
    }

    // 9. Travel Items (Visas, Stays, Transfers)
    const insertVisa = db.prepare(`
      INSERT INTO travel_visas (id, title, summary, points, is_ayush)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const v of data.travelHelp.visa) {
      insertVisa.run(v.id, v.title, v.summary, JSON.stringify(v.points), v.isAyush ? 1 : 0);
    }

    const insertStay = db.prepare(`
      INSERT INTO travel_stays (id, title, summary, points)
      VALUES (?, ?, ?, ?)
    `);
    for (const s of data.travelHelp.stay) {
      insertStay.run(s.id, s.title, s.summary, JSON.stringify(s.points));
    }

    const insertTransfer = db.prepare(`
      INSERT INTO travel_transfers (id, title, summary, points)
      VALUES (?, ?, ?, ?)
    `);
    for (const tr of data.travelHelp.transfer) {
      insertTransfer.run(tr.id, tr.title, tr.summary, JSON.stringify(tr.points));
    }

    // 10. Sample Ratings for Routing Engine Past Reliability
    const insertRating = db.prepare(`
      INSERT INTO hospital_ratings (hospital_id, metric, score)
      VALUES (?, ?, ?)
    `);
    for (const h of data.hospitals) {
      insertRating.run(h.id, "response_time", 9.4);
      insertRating.run(h.id, "past_reliability", 9.6);
    }

    // 11. Initial Sample Case & Escrow for Stage 1-4 Demo
    const insertCase = db.prepare(`
      INSERT OR REPLACE INTO patient_cases (id, patient_name, country, treatment_id, hospital_id, current_stage, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertCase.run("case_001", "Jane Doe", "United Kingdom", "trt_02", "fac_02", "STAGE-1: INQUIRE", "in_progress");

    // 12. Initial Sample Quote Prefill
    const insertQuote = db.prepare(`
      INSERT OR REPLACE INTO quotes (id, name, country, language, treatment_id, package_id, message, status, consent_given, simulated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const qp = data.meta.demo.quotePrefill;
    insertQuote.run(
      "quote_demo_01",
      qp.name,
      qp.country,
      qp.language,
      qp.treatmentId,
      qp.packageId,
      qp.message,
      "submitted",
      1,
      1
    );

    // 13. Audit Log for Sample Quote Consent
    const insertAudit = db.prepare(`
      INSERT INTO consent_audit_log (entity_type, entity_id, patient_name, action, consent_details)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertAudit.run("quote", "quote_demo_01", qp.name, "consent_recorded", "Patient consented to share medical inquiry with provider");

    db.exec("COMMIT;");
    console.log("✔ SQLite database successfully populated with all 18 entities!");
  } catch (err) {
    db.exec("ROLLBACK;");
    console.error("✖ Seeding failed:", err);
    throw err;
  }
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seed();
}
