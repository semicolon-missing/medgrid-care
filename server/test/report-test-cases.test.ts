import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "../app";
import { db, ENTITY_TABLES } from "../db";
import { seed } from "../seed";
import { getCatalog } from "../catalog";
import { rankHospitals } from "../engine/scoring";
import { evaluateInquiry, quoteToBillVariance } from "../engine/rules";
import { getPredictionModelMetadata, loadRidgeArtifact } from "../src/prediction/predict";
import type { AuditEntry, Catalog, EnquiryView, Synopsis, Treatment } from "../../shared/types";

/**
 * Table 3.2 of the project report — test cases T1 to T12 — run against the real
 * Express API and a fresh in-memory SQLite database (MEDGRID_DB=:memory:).
 */

let server: Server;
let base = "";
let catalog: Catalog;
let staffToken = "";

async function call<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {},
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${base}${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : null,
  });
  return { status: res.status, body: (await res.json()) as T };
}

const count = (table: string) =>
  (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const knee = () => catalog.treatments.find((t) => t.id === "trt_02") as Treatment;

function enquiry(overrides: Record<string, unknown> = {}) {
  return {
    name: "Amara Diallo",
    country: "Kenya",
    language: "French",
    treatmentId: "trt_02",
    packageId: "pkg_02",
    arrivalCode: "DEL",
    message: "Prefer a ground-floor room",
    consentGiven: true,
    recordsProvided: knee().requiredRecords,
    ...overrides,
  };
}

beforeAll(async () => {
  seed();
  catalog = getCatalog();
  server = createApp().listen(0);
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const login = await call<{ token: string }>("/auth/staff", {
    body: { name: "Test coordinator", password: "medgrid2024" },
  });
  staffToken = login.body.token;
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("Table 3.2 — MedGrid test cases", () => {
  it("T1 Discover: search by a treatment lists providers with itemised packages and capacity bands", async () => {
    const search = await call<{ treatments: Treatment[] }>("/treatments?q=knee");
    expect(search.status).toBe(200);
    expect(search.body.treatments.map((t) => t.id)).toContain("trt_02");

    const ranking = await call<{
      ranking: { facilityId: string; packageId: string; score: number }[];
    }>("/treatments/trt_02/ranking?arrival=DEL");
    expect(ranking.body.ranking.length).toBeGreaterThanOrEqual(2);
    for (const r of ranking.body.ranking) {
      const pkg = catalog.packages.find((p) => p.id === r.packageId)!;
      expect(pkg.inclusions.length).toBeGreaterThan(0);
      expect(pkg.exclusions.length).toBeGreaterThan(0);
      expect(pkg.isAssumption).toBe(true);
      const f = catalog.facilities.find((x) => x.id === r.facilityId)!;
      expect(["high", "medium", "low", "full"]).toContain(f.capacity?.band);
    }
  });

  it("T1 Discover: search understands synonyms and common Hindi terms", async () => {
    const ids = async (q: string) =>
      (
        await call<{ treatments: Treatment[] }>(`/treatments?q=${encodeURIComponent(q)}`)
      ).body.treatments.map((t) => t.id);
    expect(await ids("arthroplasty")).toEqual(expect.arrayContaining(["trt_02", "trt_08"]));
    expect(await ids("knee arthroplasty")).toEqual(["trt_02"]);
    expect(await ids("heart surgery")).toContain("trt_01");
    expect(await ids("motiyabind")).toEqual(["trt_06"]);
    expect(await ids("ghutna")).toEqual(["trt_02"]);
    expect(await ids("homoeopathic")).toEqual(["trt_05"]);
    expect(await ids("detox")).toEqual(["trt_04"]);
    expect(await ids("orthopedic")).toEqual(expect.arrayContaining(["trt_02"]));
    expect(await ids("xyzzy")).toEqual([]);
  });

  it("T2 Discover: search by an AYUSH system returns AYUSH providers with evidence labels", async () => {
    const labels = new Set(catalog.evidenceLabels.map((e) => e.id));
    for (const system of ["ayurveda", "yoga", "unani", "siddha", "homeopathy"]) {
      const res = await call<{ treatments: Treatment[] }>(`/treatments?system=${system}`);
      expect(res.body.treatments.length, system).toBeGreaterThan(0);
      for (const t of res.body.treatments) {
        expect(t.system).toBe(system);
        const programs = catalog.ayushPrograms.filter((p) => p.treatmentId === t.id);
        expect(programs.length).toBeGreaterThan(0);
        for (const p of programs) expect(labels.has(p.evidenceLabelId)).toBe(true);
      }
    }
    const all = await call<{ treatments: Treatment[] }>("/treatments?system=ayush");
    expect(all.body.treatments.every((t) => t.system !== "allopathy")).toBe(true);
  });

  it("T3 Trust: every record shows its source and time", () => {
    const sources = new Set(catalog.dataSources.map((s) => s.id));
    const records = [
      ...catalog.facilities,
      ...catalog.doctors,
      ...catalog.ayushPractitioners,
      ...catalog.treatments,
      ...catalog.packages,
      ...catalog.ayushPrograms,
      ...catalog.travelGuidance,
    ];
    expect(records.length).toBeGreaterThan(80);
    for (const r of records) {
      expect(sources.has(r.sourceId), `${JSON.stringify(r).slice(0, 60)} source`).toBe(true);
      expect(Number.isNaN(Date.parse(r.recordedAt))).toBe(false);
    }
    for (const f of catalog.facilities) {
      expect(sources.has(f.capacity!.sourceId)).toBe(true);
      expect(Number.isNaN(Date.parse(f.capacity!.recordedAt))).toBe(false);
    }
  });

  it("T4 Trust: L0 is shown as unverified, L4 as institution-attested", () => {
    const level = (n: number) => catalog.verificationLevels.find((l) => l.level === n)!;
    const l0 = catalog.doctors.find((d) => d.verificationLevel === 0)!;
    const l4 = catalog.doctors.find((d) => d.verificationLevel === 4)!;
    expect(l0.id).toBe("doc_04");
    expect(level(l0.verificationLevel)).toMatchObject({ code: "L0", label: "Unverified" });
    expect(level(l4.verificationLevel)).toMatchObject({
      code: "L4",
      label: "Institution-attested",
    });
    expect(catalog.verificationLevels.map((l) => l.code)).toEqual(["L0", "L1", "L2", "L3", "L4"]);
  });

  it("T5 Quotes: submitting without consent shares no record", async () => {
    const before = Object.fromEntries(
      ["enquiries", "patient_records", "consents", "audit_log"].map((t) => [t, count(t)]),
    );
    const res = await call<{ recordShared: boolean; decision: { outcome: string } }>("/enquiries", {
      body: enquiry({ consentGiven: false }),
    });
    expect(res.status).toBe(400);
    expect(res.body.recordShared).toBe(false);
    expect(res.body.decision.outcome).toBe("CONSENT_REQUIRED");
    for (const [t, n] of Object.entries(before)) expect(count(t), t).toBe(n);
  });

  it("T6 Quotes: incomplete records → missing files are requested, nothing shared", async () => {
    const partial = knee().requiredRecords.slice(0, 2);
    const res = await call<EnquiryView>("/enquiries", {
      body: enquiry({ recordsProvided: partial }),
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("records_requested");
    expect(res.body.decision.outcome).toBe("REQUEST_MISSING_FILES");
    expect(res.body.decision.missingRecords).toEqual(knee().requiredRecords.slice(2));
    expect(res.body.missingMessage).toMatch(/^Avant de pouvoir/); // in the patient's language (French)
    expect(res.body.quote).toBeNull();
    expect(res.body.records.every((r) => r.sharedAt === null)).toBe(true);

    // Supplying the missing files re-runs the rules and issues the quote.
    const done = await call<EnquiryView>(`/enquiries/${res.body.reference}/records`, {
      body: { recordsProvided: res.body.decision.missingRecords },
    });
    expect(done.body.status).toBe("quote_issued");
    expect(done.body.records.every((r) => r.status === "provided" && r.sharedAt)).toBe(true);
  });

  it("T7 Quotes: complete records with consent → free quote issued in the chosen language", async () => {
    const fr = await call<EnquiryView>("/enquiries", { body: enquiry() });
    expect(fr.status).toBe(201);
    expect(fr.body.status).toBe("quote_issued");
    expect(fr.body.quote).toMatchObject({
      language: "French",
      title: "Votre devis gratuit",
      dir: "ltr",
      amountUSD: 5500,
    });
    expect(fr.body.quote!.lines.join(" ")).toContain("téléconsultation");

    const ar = await call<EnquiryView>("/enquiries", {
      body: enquiry({ language: "Arabic", name: "Fatima Al-Mansoor" }),
    });
    expect(ar.body.quote).toMatchObject({ language: "Arabic", dir: "rtl" });
    const hi = await call<EnquiryView>("/enquiries", { body: enquiry({ language: "Hindi" }) });
    expect(hi.body.quote!.title).toBe("आपका निःशुल्क कोटेशन");
  });

  it("T8 Scoring: changing insurance and payment fields does not change hospital scores", () => {
    const ctx = {
      facilities: catalog.facilities,
      packages: catalog.packages,
      doctors: catalog.doctors,
      treatments: catalog.treatments,
      arrivalPoints: catalog.meta.arrivalPoints,
      weights: catalog.meta.scoringWeights,
    };
    const base = { treatmentId: "trt_01", arrivalCode: "BOM" };
    const a = rankHospitals(
      {
        ...base,
        insurance: "Premium global cover",
        abilityToPay: 1_000_000,
        paymentMethod: "cash",
      },
      ctx,
    );
    const b = rankHospitals(
      { ...base, insurance: null, abilityToPay: 0, paymentMethod: "none", insured: false },
      ctx,
    );
    expect(a.length).toBeGreaterThan(1);
    expect(b).toEqual(a);
  });

  it("T9 Rules: running the same case twice gives the same output", async () => {
    const input = {
      consentGiven: true,
      treatment: knee(),
      recordsProvided: knee().requiredRecords.slice(0, 1),
    };
    expect(evaluateInquiry(input)).toEqual(evaluateInquiry(input));

    const one = await call<EnquiryView>("/enquiries", { body: enquiry({ packageId: null }) });
    const two = await call<EnquiryView>("/enquiries", { body: enquiry({ packageId: null }) });
    expect(two.body.decision).toEqual(one.body.decision);
    expect(two.body.facilityId).toBe(one.body.facilityId); // same top-scored hospital
    expect(two.body.quote!.lines).toEqual(one.body.quote!.lines);
  });

  it("T10 Synopsis: a one-page summary is produced and the share is logged", async () => {
    const waiting = await call<EnquiryView>("/enquiries", {
      body: enquiry({ recordsProvided: [] }),
    });
    const early = await call(`/enquiries/${waiting.body.reference}/synopsis`, { body: {} });
    expect(early.status).toBe(409); // never from incomplete records

    const e = await call<EnquiryView>("/enquiries", {
      body: enquiry({ name: "Carlos Ramirez", language: "English" }),
    });
    const s = await call<Synopsis>(`/enquiries/${e.body.reference}/synopsis`, { body: {} });
    expect(s.status).toBe(201);
    expect(s.body.content.consentedRecords.map((r) => r.name)).toEqual(knee().requiredRecords);
    expect(s.body.content.patient.name).toBe("Carlos Ramirez");
    expect(s.body.content.safeguard).toMatch(/AI never diagnoses/);

    const actions = (
      db.prepare("SELECT action FROM audit_log WHERE entity_id = ?").all(s.body.id) as {
        action: string;
      }[]
    ).map((r) => r.action);
    expect(actions).toEqual(["SYNOPSIS_GENERATED", "SYNOPSIS_SHARED"]);
    const again = await call<Synopsis>(`/synopses/${s.body.id}`);
    expect(again.body.id).toBe(s.body.id);
  });

  it("T11 Audit: sharing a record is logged with time and identity", async () => {
    const e = await call<EnquiryView>("/enquiries", {
      body: enquiry({ name: "Olga Petrova", language: "Russian" }),
    });
    const unauth = await call("/admin/audit");
    expect(unauth.status).toBe(401);
    const log = await call<{ entries: AuditEntry[] }>("/admin/audit", { token: staffToken });
    const share = log.body.entries.find(
      (a) => a.entityId === e.body.reference && a.action === "RECORDS_SHARED",
    )!;
    expect(share).toBeDefined();
    expect(share.actor).toBeTruthy();
    expect(share.subjectName).toBe("Olga Petrova");
    expect(Number.isNaN(Date.parse(share.at))).toBe(false);
    const consent = log.body.entries.find(
      (a) => a.entityId === e.body.reference && a.action === "CONSENT_RECORDED",
    )!;
    expect(Date.parse(consent.at)).toBeLessThanOrEqual(Date.parse(share.at)); // consent before share
  });

  it("T12 Database: create, read, update and delete on all 18 entities keep related data consistent", () => {
    expect(ENTITY_TABLES).toHaveLength(18);
    const now = new Date().toISOString();
    const crud: Record<
      (typeof ENTITY_TABLES)[number],
      { insert: [string, unknown[]]; update: string; key: string; id: unknown }
    > = {
      system_config: {
        insert: ["INSERT INTO system_config (key, value) VALUES (?, ?)", ["t12", "1"]],
        update: "UPDATE system_config SET value = '2' WHERE key = ?",
        key: "key",
        id: "t12",
      },
      data_sources: {
        insert: ["INSERT INTO data_sources (id, name, kind) VALUES (?, 'T', 'registry')", ["t12"]],
        update: "UPDATE data_sources SET name = 'U' WHERE id = ?",
        key: "id",
        id: "t12",
      },
      verification_levels: {
        insert: ["SELECT 1", []],
        update: "UPDATE verification_levels SET description = description WHERE level = ?",
        key: "level",
        id: 0,
      },
      evidence_labels: {
        insert: [
          "INSERT INTO evidence_labels (id, label, rank, description) VALUES (?, 'T', 9, 'd')",
          ["t12"],
        ],
        update: "UPDATE evidence_labels SET rank = 8 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      facilities: {
        insert: [
          "INSERT INTO facilities (id, kind, name, city, accreditation, verified, specialties, systems, languages, lat, lng, reliability, source_id, recorded_at) VALUES (?, 'hospital', 'T', 'Delhi', 'NABH', 1, '[]', '[]', '[]', 28.6, 77.2, 0.9, 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE facilities SET reliability = 0.5 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      capacity_updates: {
        insert: [
          "INSERT INTO capacity_updates (id, facility_id, band, channel, source_id, recorded_at) VALUES (?, 't12', 'high', 'whatsapp', 't12', ?)",
          [9999, now],
        ],
        update: "UPDATE capacity_updates SET band = 'low' WHERE id = ?",
        key: "id",
        id: 9999,
      },
      doctors: {
        insert: [
          "INSERT INTO doctors (id, name, specialty, facility_id, languages, experience_years, verification_level, registry_name, source_id, recorded_at) VALUES (?, 'T', 'Cardiology', 't12', '[]', 5, 4, 'NMC', 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE doctors SET verification_level = 3 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      ayush_practitioners: {
        insert: [
          "INSERT INTO ayush_practitioners (id, name, system, registry, verification_level, facility_id, source_id, recorded_at) VALUES (?, 'T', 'siddha', 'NCISM', 3, 't12', 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE ayush_practitioners SET verification_level = 2 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      treatments: {
        insert: [
          "INSERT INTO treatments (id, name, system, description, typical_days, keywords, required_specialties, related_specialties, required_records, source_id, recorded_at) VALUES (?, 'T', 'allopathy', 'd', 3, '[]', '[]', '[]', '[\"X-ray\"]', 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE treatments SET typical_days = 4 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      packages: {
        insert: [
          "INSERT INTO packages (id, treatment_id, facility_id, price_usd, inclusions, exclusions, stay_days, source_id, recorded_at) VALUES (?, 't12', 't12', 100, '[]', '[]', 2, 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE packages SET price_usd = 120 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      ayush_programs: {
        insert: [
          "INSERT INTO ayush_programs (id, treatment_id, name, system, days, price_usd, inclusions, evidence_label_id, evidence_note, practitioner_ids, safety_note, source_id, recorded_at) VALUES (?, 't12', 'T', 'siddha', 3, 50, '[]', 't12', '', '[]', 's', 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE ayush_programs SET days = 4 WHERE id = ?",
        key: "id",
        id: "t12",
      },
      travel_guidance: {
        insert: [
          "INSERT INTO travel_guidance (id, category, title, summary, points, source_id, recorded_at) VALUES (?, 'visa', 'T', 's', '[]', 't12', ?)",
          ["t12", now],
        ],
        update: "UPDATE travel_guidance SET title = 'U' WHERE id = ?",
        key: "id",
        id: "t12",
      },
      patients: {
        insert: [
          "INSERT INTO patients (id, email, name, password_hash) VALUES (?, 't12@example.org', 'T', 'x:y')",
          ["t12"],
        ],
        update: "UPDATE patients SET country = 'Kenya' WHERE id = ?",
        key: "id",
        id: "t12",
      },
      enquiries: {
        insert: [
          "INSERT INTO enquiries (reference, patient_id, name, country, language, treatment_id, arrival_code, status, decision, created_at, updated_at) VALUES (?, 't12', 'T', 'Kenya', 'English', 't12', 'DEL', 'records_requested', '{}', ?, ?)",
          ["MG-T12", now, now],
        ],
        update: "UPDATE enquiries SET status = 'quote_issued' WHERE reference = ?",
        key: "reference",
        id: "MG-T12",
      },
      patient_records: {
        insert: [
          "INSERT INTO patient_records (id, enquiry_reference, record_name, status) VALUES (?, 'MG-T12', 'X-ray', 'missing')",
          [9999],
        ],
        update: "UPDATE patient_records SET status = 'provided' WHERE id = ?",
        key: "id",
        id: 9999,
      },
      synopses: {
        insert: [
          "INSERT INTO synopses (id, enquiry_reference, facility_id, content, generated_by, generated_at, shared_at) VALUES (?, 'MG-T12', 't12', '{}', 'T', ?, ?)",
          ["SYN-T12", now, now],
        ],
        update: "UPDATE synopses SET generated_by = 'U' WHERE id = ?",
        key: "id",
        id: "SYN-T12",
      },
      consents: {
        insert: [
          "INSERT INTO consents (id, enquiry_reference, patient_name, statement, granted, granted_at) VALUES (?, 'MG-T12', 'T', 's', 1, ?)",
          [9999, now],
        ],
        update: "UPDATE consents SET granted = 0 WHERE id = ?",
        key: "id",
        id: 9999,
      },
      audit_log: {
        insert: [
          "INSERT INTO audit_log (id, actor, actor_role, action, entity_type, entity_id, details) VALUES (?, 'T', 'system', 'T12', 'test', 't12', 'd')",
          [99999],
        ],
        update: "UPDATE audit_log SET details = 'u' WHERE id = ?",
        key: "id",
        id: 99999,
      },
    };

    // Create + read + update for every entity, in dependency order.
    for (const table of ENTITY_TABLES) {
      const c = crud[table];
      db.prepare(c.insert[0]).run(...(c.insert[1] as never[]));
      expect(
        db.prepare(`SELECT * FROM ${table} WHERE ${c.key} = ?`).get(c.id as never),
        `${table} read`,
      ).toBeDefined();
      expect(db.prepare(c.update).run(c.id as never).changes, `${table} update`).toBe(1);
    }

    // Consistency: foreign keys reject orphans.
    expect(() =>
      db
        .prepare(
          "INSERT INTO packages (id, treatment_id, facility_id, price_usd, inclusions, exclusions, stay_days, source_id, recorded_at) VALUES ('bad', 'nope', 't12', 1, '[]', '[]', 1, 't12', ?)",
        )
        .run(now),
    ).toThrow(/FOREIGN KEY/);
    expect(() =>
      db.prepare("UPDATE packages SET is_assumption = 0 WHERE id = 't12'").run(),
    ).toThrow(/CHECK/);

    // Delete: removing an enquiry cascades to its records, consents and synopses.
    db.prepare("DELETE FROM enquiries WHERE reference = 'MG-T12'").run();
    for (const t of ["patient_records", "consents", "synopses"])
      expect(
        db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE enquiry_reference = 'MG-T12'`).get(),
      ).toEqual({ n: 0 });
    for (const [sql, id] of [
      ["DELETE FROM audit_log WHERE id = ?", 99999],
      ["DELETE FROM patients WHERE id = ?", "t12"],
      ["DELETE FROM travel_guidance WHERE id = ?", "t12"],
      ["DELETE FROM ayush_programs WHERE id = ?", "t12"],
      ["DELETE FROM packages WHERE id = ?", "t12"],
      ["DELETE FROM treatments WHERE id = ?", "t12"],
      ["DELETE FROM ayush_practitioners WHERE id = ?", "t12"],
      ["DELETE FROM doctors WHERE id = ?", "t12"],
      ["DELETE FROM facilities WHERE id = ?", "t12"], // cascades capacity_updates
      ["DELETE FROM evidence_labels WHERE id = ?", "t12"],
      ["DELETE FROM data_sources WHERE id = ?", "t12"],
      ["DELETE FROM system_config WHERE key = ?", "t12"],
    ] as const)
      expect(db.prepare(sql).run(id).changes).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM capacity_updates WHERE id = 9999").get()).toEqual({
      n: 0,
    });
  });

  it("T13 Prediction: running the same estimate input twice gives identical output and logs model version", async () => {
    const payload = {
      treatment: "total knee replacement",
      system: "allopathy",
      city: "Gurugram",
      hospital_tier: 1,
      accreditation: "JCI+NABH",
      room_type: "semi-private",
      planned_stay_days: 5,
      complexity_band: "medium",
      grade: "standard",
      records_complete: 1,
    };
    const one = await call<{
      prediction_id: string;
      estimate_usd: number;
      band_low_usd: number;
      band_high_usd: number;
      estimated_turnaround_hours: number;
      model_version: string;
      label: string;
    }>("/predict/estimate", { body: payload });
    const two = await call<typeof one.body>("/predict/estimate", { body: payload });
    expect(one.status).toBe(200);
    expect(two.status).toBe(200);
    expect(one.body.label).toBe("Estimate");
    expect(two.body.estimate_usd).toBe(one.body.estimate_usd);
    expect(two.body.band_low_usd).toBe(one.body.band_low_usd);
    expect(two.body.band_high_usd).toBe(one.body.band_high_usd);
    expect(two.body.estimated_turnaround_hours).toBe(one.body.estimated_turnaround_hours);
    expect(two.body.model_version).toBe(one.body.model_version);
  });

  it("T14 Prediction: no forbidden features in model and insurance/income/nationality rejected with 400", async () => {
    const meta = getPredictionModelMetadata();
    const art = loadRidgeArtifact();
    const forbidden = [
      "insurance",
      "insurance_status",
      "ability_to_pay",
      "income",
      "nationality",
      "country",
      "payment_method",
    ];
    for (const f of [
      ...meta.cost_features,
      ...meta.turnaround_features,
      ...art.cost.feature_names,
    ]) {
      const low = f.toLowerCase();
      for (const bad of forbidden) expect(low === bad || low.startsWith(`${bad}=`)).toBe(false);
    }
    const rejected = await call("/predict/estimate", {
      body: {
        treatment: "CABG",
        system: "allopathy",
        city: "Chennai",
        hospital_tier: 1,
        accreditation: "JCI+NABH",
        room_type: "private",
        planned_stay_days: 9,
        complexity_band: "medium",
        grade: "standard",
        records_complete: 1,
        insurance: "Global Cover",
      },
    });
    expect(rejected.status).toBe(400);
  });

  it("T15 Prediction: estimated cost lies inside [band_low_usd, band_high_usd]", async () => {
    const res = await call<{
      estimate_usd: number;
      band_low_usd: number;
      band_high_usd: number;
      label: string;
    }>("/predict/estimate", {
      body: {
        treatment: "Panchakarma",
        system: "ayurveda",
        city: "Kochi",
        hospital_tier: 2,
        accreditation: "NABH",
        room_type: "private",
        planned_stay_days: 14,
        complexity_band: "low",
        grade: "standard",
        records_complete: 1,
      },
    });
    expect(res.status).toBe(200);
    expect(res.body.label).toBe("Estimate");
    expect(res.body.band_low_usd).toBeLessThanOrEqual(res.body.estimate_usd);
    expect(res.body.estimate_usd).toBeLessThanOrEqual(res.body.band_high_usd);
  });
});

describe("Stage 1 and Stage 3 journey and Equation 3.1", () => {
  it("teleconsult → doctor confirms suitable → final bill gives the quote-to-bill variance", async () => {
    const e = await call<EnquiryView>("/enquiries", { body: enquiry({ language: "English" }) });
    const ref = e.body.reference;
    expect(
      (
        await call(`/admin/enquiries/${ref}/decision`, {
          body: { decision: "suitable", doctorName: "Dr X" },
          token: staffToken,
        })
      ).status,
    ).toBe(409);
    await call(`/admin/enquiries/${ref}/teleconsult`, {
      body: { at: "2026-12-05T10:00:00Z" },
      token: staffToken,
    });
    const ok = await call<EnquiryView>(`/admin/enquiries/${ref}/decision`, {
      body: { decision: "suitable", doctorName: "Dr R. Kapoor" },
      token: staffToken,
    });
    expect(ok.body.status).toBe("suitable");
    const billed = await call<EnquiryView>(`/admin/enquiries/${ref}/final-bill`, {
      body: { amountUSD: 5775 },
      token: staffToken,
    });
    expect(billed.body.status).toBe("treated");
    expect(billed.body.variancePct).toBe(5);
    expect(billed.body.withinBand).toBe(true);
    expect(quoteToBillVariance(5000, 5250)).toBe(5);
    expect(quoteToBillVariance(5000, 5000)).toBe(0);
  });

  it("a doctor who declines leads to a second opinion being offered", async () => {
    const e = await call<EnquiryView>("/enquiries", { body: enquiry({ language: "English" }) });
    await call(`/admin/enquiries/${e.body.reference}/teleconsult`, {
      body: { at: "2026-12-05T10:00:00Z" },
      token: staffToken,
    });
    const d = await call<EnquiryView>(`/admin/enquiries/${e.body.reference}/decision`, {
      body: { decision: "declined", doctorName: "Dr Y" },
      token: staffToken,
    });
    expect(d.body.status).toBe("second_opinion_offered");
  });

  it("coordinator endpoints need the server-side coordinator password", async () => {
    expect((await call("/auth/staff", { body: { password: "wrong" } })).status).toBe(401);
    expect((await call("/admin/enquiries")).status).toBe(401);
    const patient = await call<{ token: string }>("/auth/register", {
      body: { email: "p@example.org", name: "P", password: "secret1" },
    });
    expect((await call("/admin/enquiries", { token: patient.body.token })).status).toBe(403);
  });

  it("capacity updates by WhatsApp change the capacity score immediately", async () => {
    const before = await call<{
      ranking: { facilityId: string; components: { capacity: number } }[];
    }>("/treatments/trt_02/ranking?arrival=DEL");
    const target = before.body.ranking[0]!;
    await call("/admin/capacity", {
      body: { facilityId: target.facilityId, band: "full", note: "Ward full" },
      token: staffToken,
    });
    const after = await call<{
      ranking: { facilityId: string; components: { capacity: number } }[];
    }>("/treatments/trt_02/ranking?arrival=DEL");
    expect(
      after.body.ranking.find((r) => r.facilityId === target.facilityId)!.components.capacity,
    ).toBe(0);
  });

  it("health reports all 18 entities", async () => {
    const h = await call<{ database: { entities: number; counts: Record<string, number> } }>(
      "/health",
    );
    expect(h.body.database.entities).toBe(18);
    expect(Object.keys(h.body.database.counts)).toHaveLength(18);
  });
});
