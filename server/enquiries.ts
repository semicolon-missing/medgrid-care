import crypto from "node:crypto";
import { z } from "zod";
import { db, nowIso, tx } from "./db";
import { getCatalog } from "./catalog";
import { logAudit } from "./audit";
import {
  evaluateInquiry,
  nextStepAfterDoctor,
  quoteToBillVariance,
  costBand,
  withinCostBand,
} from "./engine/rules";
import { rankHospitals } from "./engine/scoring";
import { quoteLetter, missingFilesMessage } from "./engine/quoteLetter";
import {
  inferHospitalTier,
  normalizeAccreditation,
  normalizeCity,
  normalizeSystem,
  predictEstimate,
} from "./src/prediction/predict";
import type {
  Catalog,
  EnquiryStatus,
  EnquiryView,
  InquiryDecision,
  IssuedQuote,
  Measures,
  PatientRecord,
  Synopsis,
} from "../shared/types";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export interface Actor {
  name: string;
  role: "patient" | "staff" | "system";
  patientId?: string | undefined;
}

type Row = Record<string, unknown>;

export const CONSENT_STATEMENT =
  "I consent to MedGrid sharing the records listed in this enquiry with the matched hospital or AYUSH centre so that it can prepare a quote and, later, a case summary. I understand every share is logged.";

export const enquiryInputSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z
    .string()
    .trim()
    .email()
    .max(200)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  country: z.string().trim().min(1, "Please choose a country").max(80),
  language: z.string().trim().min(1, "Please choose a language").max(40),
  treatmentId: z.string().min(1, "Please choose a treatment"),
  packageId: z.string().optional().nullable(),
  arrivalCode: z.string().optional().nullable(),
  message: z.string().trim().max(1000).optional().nullable(),
  consentGiven: z.boolean(),
  recordsProvided: z.array(z.string().max(200)).max(20).default([]),
  roomType: z.enum(["general", "semi-private", "private", "deluxe"]).default("semi-private"),
  complexityBand: z.enum(["low", "medium", "high"]).default("medium"),
  grade: z.enum(["standard", "premium"]).default("standard"),
});
export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newReference(): string {
  const bytes = crypto.randomBytes(6);
  return "MG-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

const QUOTE_VALID_DAYS = 30;

/* ── Reading ──────────────────────────────────────────────────────────── */

function getRow(reference: string): Row {
  const row = db
    .prepare("SELECT * FROM enquiries WHERE reference = ?")
    .get(reference.toUpperCase()) as Row | undefined;
  if (!row) throw new HttpError(404, "Enquiry not found");
  return row;
}

function records(reference: string): PatientRecord[] {
  return (
    db
      .prepare("SELECT * FROM patient_records WHERE enquiry_reference = ? ORDER BY id")
      .all(reference) as Row[]
  ).map((r) => ({
    id: Number(r["id"]),
    recordName: String(r["record_name"]),
    status: String(r["status"]) as PatientRecord["status"],
    sharedWithFacilityId:
      r["shared_with_facility_id"] == null ? null : String(r["shared_with_facility_id"]),
    sharedAt: r["shared_at"] == null ? null : String(r["shared_at"]),
  }));
}

export function toView(row: Row): EnquiryView {
  const reference = String(row["reference"]);
  const decision = JSON.parse(String(row["decision"])) as InquiryDecision;
  const consentRow = db
    .prepare("SELECT * FROM consents WHERE enquiry_reference = ? ORDER BY id DESC LIMIT 1")
    .get(reference) as Row | undefined;
  const syn = db
    .prepare(
      "SELECT id FROM synopses WHERE enquiry_reference = ? ORDER BY generated_at DESC LIMIT 1",
    )
    .get(reference) as Row | undefined;
  const status = String(row["status"]) as EnquiryStatus;
  const quote = row["quote"] ? (JSON.parse(String(row["quote"])) as IssuedQuote) : null;
  const finalBill = row["final_bill_usd"] == null ? null : Number(row["final_bill_usd"]);
  return {
    reference,
    name: String(row["name"]),
    country: String(row["country"]),
    language: String(row["language"]),
    treatmentId: String(row["treatment_id"]),
    packageId: row["package_id"] == null ? null : String(row["package_id"]),
    arrivalCode: String(row["arrival_code"]),
    facilityId: row["facility_id"] == null ? null : String(row["facility_id"]),
    message: row["message"] == null ? null : String(row["message"]),
    status,
    decision,
    missingMessage:
      status === "records_requested" ? missingFilesMessage(String(row["language"])).text : null,
    quote,
    records: records(reference),
    consent: consentRow
      ? {
          granted: consentRow["granted"] === 1,
          statement: String(consentRow["statement"]),
          grantedAt: String(consentRow["granted_at"]),
        }
      : null,
    coordinatorNote: row["coordinator_note"] == null ? null : String(row["coordinator_note"]),
    coordinatorName: row["coordinator_name"] == null ? null : String(row["coordinator_name"]),
    teleconsultAt: row["teleconsult_at"] == null ? null : String(row["teleconsult_at"]),
    doctorDecision: String(row["doctor_decision"]) as EnquiryView["doctorDecision"],
    finalBillUSD: finalBill,
    variancePct: row["variance_pct"] == null ? null : Number(row["variance_pct"]),
    withinBand: quote && finalBill != null ? withinCostBand(quote.amountUSD, finalBill) : null,
    synopsisId: syn ? String(syn["id"]) : null,
    createdAt: String(row["created_at"]),
    updatedAt: String(row["updated_at"]),
  };
}

export function getEnquiry(reference: string): EnquiryView {
  return toView(getRow(reference));
}

export function listEnquiries(filter: { patientId?: string } = {}): EnquiryView[] {
  const rows = filter.patientId
    ? (db
        .prepare("SELECT * FROM enquiries WHERE patient_id = ? ORDER BY created_at DESC")
        .all(filter.patientId) as Row[])
    : (db.prepare("SELECT * FROM enquiries ORDER BY created_at DESC").all() as Row[]);
  return rows.map(toView);
}

/* ── Matching: which provider receives the records ────────────────────── */

function matchProvider(
  catalog: Catalog,
  input: { treatmentId: string; packageId?: string | null; arrivalCode: string },
) {
  const treatment = catalog.treatments.find((t) => t.id === input.treatmentId)!;
  if (treatment.system === "allopathy") {
    const pkg = input.packageId
      ? catalog.packages.find((p) => p.id === input.packageId)
      : undefined;
    if (pkg)
      return {
        facilityId: pkg.facilityId,
        priceUSD: pkg.priceUSD,
        stayDays: pkg.stayDays,
        packageId: pkg.id,
        how: "chosen package",
      };
    // No package chosen: route to the top-scored hospital (Equation 2.1).
    const ranked = rankHospitals(
      { treatmentId: treatment.id, arrivalCode: input.arrivalCode },
      {
        facilities: catalog.facilities,
        packages: catalog.packages,
        doctors: catalog.doctors,
        treatments: catalog.treatments,
        arrivalPoints: catalog.meta.arrivalPoints,
        weights: catalog.meta.scoringWeights,
      },
    );
    const top = ranked[0];
    const topPkg = top?.packageId
      ? catalog.packages.find((p) => p.id === top.packageId)
      : undefined;
    if (!top || !topPkg)
      throw new HttpError(422, "No hospital lists a package for this treatment yet");
    return {
      facilityId: top.facilityId,
      priceUSD: topPkg.priceUSD,
      stayDays: topPkg.stayDays,
      packageId: topPkg.id,
      how: `top-scored hospital (S = ${top.score})`,
    };
  }
  const programs = catalog.ayushPrograms.filter((p) => p.treatmentId === treatment.id);
  const prog = programs.find((p) => p.id === input.packageId) ?? programs[0];
  if (!prog) throw new HttpError(422, "No AYUSH programme is listed for this treatment yet");
  const practitioner = catalog.ayushPractitioners.find((p) => prog.practitionerIds.includes(p.id));
  if (!practitioner) throw new HttpError(422, "The programme has no listed practitioner");
  return {
    facilityId: practitioner.facilityId,
    priceUSD: prog.priceUSD,
    stayDays: prog.days,
    packageId: prog.id,
    how: "programme centre",
  };
}

/* ── Creating an enquiry (Quotes module) ──────────────────────────────── */

export function createEnquiry(raw: unknown, actor: Actor): EnquiryView {
  const parsed = enquiryInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    throw new HttpError(400, "Please check the highlighted fields", { fields });
  }
  const input = parsed.data;
  const catalog = getCatalog();
  const treatment = catalog.treatments.find((t) => t.id === input.treatmentId);
  if (!treatment)
    throw new HttpError(400, "Unknown treatment", { fields: { treatmentId: "Unknown treatment" } });
  if (!catalog.meta.languages.includes(input.language))
    throw new HttpError(400, "Unsupported language", {
      fields: { language: "Choose a listed language" },
    });
  const arrivalCode =
    catalog.meta.arrivalPoints.find((a) => a.code === input.arrivalCode)?.code ??
    catalog.meta.arrivalPoints[0]!.code;

  // Rules engine decides — R1 consent first.
  const decision = evaluateInquiry({
    consentGiven: input.consentGiven,
    treatment,
    recordsProvided: input.recordsProvided,
  });
  if (decision.outcome === "CONSENT_REQUIRED") {
    // Nothing is stored and nothing is shared (test T5).
    throw new HttpError(400, "Consent required", { recordShared: false, decision });
  }

  const match = matchProvider(catalog, {
    treatmentId: treatment.id,
    packageId: input.packageId ?? null,
    arrivalCode,
  });
  const reference = newReference();
  const now = nowIso();

  tx(() => {
    db.prepare(
      `INSERT INTO enquiries (reference, patient_id, name, country, language, treatment_id, package_id, arrival_code,
         facility_id, message, status, decision, room_type, complexity_band, grade, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'records_requested', ?, ?, ?, ?, ?, ?)`,
    ).run(
      reference,
      actor.patientId ?? null,
      input.name,
      input.country,
      input.language,
      treatment.id,
      match.packageId,
      arrivalCode,
      match.facilityId,
      input.message || null,
      JSON.stringify(decision),
      input.roomType,
      input.complexityBand,
      input.grade,
      now,
      now,
    );
    db.prepare(
      "INSERT INTO consents (enquiry_reference, patient_name, statement, granted, granted_at) VALUES (?, ?, ?, 1, ?)",
    ).run(reference, input.name, CONSENT_STATEMENT, now);

    const provided = new Set(input.recordsProvided.map((r) => r.toLowerCase()));
    const ins = db.prepare(
      "INSERT INTO patient_records (enquiry_reference, record_name, status) VALUES (?, ?, ?)",
    );
    for (const r of treatment.requiredRecords)
      ins.run(reference, r, provided.has(r.toLowerCase()) ? "provided" : "missing");

    logAudit({
      actor: actor.name,
      actorRole: actor.role === "staff" ? "staff" : "patient",
      action: "CONSENT_RECORDED",
      entityType: "enquiry",
      entityId: reference,
      subjectName: input.name,
      details: `Consent recorded before any share. Treatment ${treatment.name}; provider matched by ${match.how}.`,
    });

    if (decision.outcome === "REQUEST_MISSING_FILES") {
      logAudit({
        actor: "rules-engine",
        actorRole: "system",
        action: "MISSING_FILES_REQUESTED",
        entityType: "enquiry",
        entityId: reference,
        subjectName: input.name,
        details: `Rule R2: requested ${decision.missingRecords.length} missing record(s): ${decision.missingRecords.join("; ")}`,
      });
    } else {
      issueQuote(reference, catalog, match, !input.packageId);
    }
  });
  return getEnquiry(reference);
}

/** R3: issue the free quote and share consented records with the matched provider. */
function issueQuote(
  reference: string,
  catalog: Catalog,
  match: { facilityId: string; priceUSD: number; stayDays: number },
  usePredictedEstimate = false,
) {
  const row = getRow(reference);
  const treatment = catalog.treatments.find((t) => t.id === row["treatment_id"])!;
  const facility = catalog.facilities.find((f) => f.id === match.facilityId)!;
  const language = String(row["language"]);
  const now = nowIso();

  // Compute deterministic Prediction Engine estimate (never passes country/nationality/insurance).
  // The estimate is advisory: if the engine is unavailable, the quote is still issued from the
  // package price and the failure is logged. It must never block a patient's quote.
  let pred: ReturnType<typeof predictEstimate> | null = null;
  let predError: string | null = null;
  try {
    pred = predictEstimate({
      treatment: treatment.id,
      system: normalizeSystem(treatment.system),
      city: normalizeCity(facility.city),
      hospital_tier: inferHospitalTier(facility.accreditation, facility.bedsTotal),
      accreditation: normalizeAccreditation(facility.accreditation),
      room_type: String(row["room_type"] ?? "semi-private"),
      planned_stay_days: match.stayDays,
      complexity_band: String(row["complexity_band"] ?? "medium"),
      grade: String(row["grade"] ?? "standard"),
      records_complete: 1,
      patient_language: language,
    });
  } catch (err) {
    predError = err instanceof Error ? err.message : String(err);
    console.error("Prediction engine unavailable; quoting from package price:", predError);
  }

  const usePrediction = usePredictedEstimate && pred !== null;
  const amountUSD = usePrediction ? pred!.estimate_usd : match.priceUSD;
  const band = usePrediction
    ? { low: pred!.band_low_usd, high: pred!.band_high_usd }
    : costBand(match.priceUSD);

  const letter = quoteLetter({
    language,
    name: String(row["name"]),
    treatmentName: treatment.name,
    hospitalName: `${facility.name}, ${facility.city}`,
    amountUSD,
    bandLowUSD: band.low,
    bandHighUSD: band.high,
    stayDays: match.stayDays,
    validDays: QUOTE_VALID_DAYS,
  });

  if (pred) {
    const predId = `PRD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    db.prepare(
      `INSERT INTO prediction_log
         (id, at, model_version, source, enquiry_reference, treatment, system, city,
          estimate_usd, band_low_usd, band_high_usd, estimated_turnaround_hours, inputs_json)
       VALUES (?, ?, ?, 'quote', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      predId,
      now,
      pred.model_version,
      reference,
      pred.inputs_normalized.treatment,
      pred.inputs_normalized.system,
      pred.inputs_normalized.city,
      pred.estimate_usd,
      pred.band_low_usd,
      pred.band_high_usd,
      pred.estimated_turnaround_hours,
      JSON.stringify(pred.inputs_normalized),
    );
    logAudit({
      actor: "prediction-engine",
      actorRole: "system",
      action: "PREDICTION_ESTIMATED",
      entityType: "enquiry",
      entityId: reference,
      subjectName: String(row["name"]),
      details: `Estimate USD ${pred.estimate_usd} (conformal band ${pred.band_low_usd}–${pred.band_high_usd}), turnaround ${pred.estimated_turnaround_hours} h; model_version=${pred.model_version}`,
      at: now,
    });
  } else {
    logAudit({
      actor: "prediction-engine",
      actorRole: "system",
      action: "PREDICTION_UNAVAILABLE",
      entityType: "enquiry",
      entityId: reference,
      subjectName: String(row["name"]),
      details: `Quote issued from the package price; estimate skipped (${predError})`,
      at: now,
    });
  }

  const quote: IssuedQuote = {
    language,
    amountUSD,
    bandLowUSD: band.low,
    bandHighUSD: band.high,
    stayDays: match.stayDays,
    validDays: QUOTE_VALID_DAYS,
    facilityId: facility.id,
    title: letter.title,
    dir: letter.dir,
    lines: letter.lines,
    issuedAt: now,
    estimateSource: usePrediction ? "prediction" : "package",
    ...(pred
      ? {
          prediction: {
            estimate_usd: pred.estimate_usd,
            band_low_usd: pred.band_low_usd,
            band_high_usd: pred.band_high_usd,
            estimated_turnaround_hours: pred.estimated_turnaround_hours,
            model_version: pred.model_version,
            label: pred.label,
            disclaimer: pred.disclaimer,
            conformal_target_coverage: pred.conformal_target_coverage,
          },
        }
      : {}),
  };
  db.prepare(
    "UPDATE enquiries SET status = 'quote_issued', quote = ?, facility_id = ?, updated_at = ? WHERE reference = ?",
  ).run(JSON.stringify(quote), facility.id, now, reference);
  db.prepare(
    "UPDATE patient_records SET shared_with_facility_id = ?, shared_at = ? WHERE enquiry_reference = ? AND status = 'provided'",
  ).run(facility.id, now, reference);
  const shared = records(reference).filter((r) => r.sharedAt);
  logAudit({
    actor: "rules-engine",
    actorRole: "system",
    action: "RECORDS_SHARED",
    entityType: "enquiry",
    entityId: reference,
    subjectName: String(row["name"]),
    details: `Shared ${shared.length} consented record(s) with ${facility.name}: ${shared.map((r) => r.recordName).join("; ")}`,
    at: now,
  });
  logAudit({
    actor: "rules-engine",
    actorRole: "system",
    action: "QUOTE_ISSUED",
    entityType: "enquiry",
    entityId: reference,
    subjectName: String(row["name"]),
    details: `Free quote issued in ${language}: USD ${amountUSD} (band ${band.low}–${band.high}), ${facility.name}`,
    at: now,
  });
}

/** Patient supplies records that were requested (R2 re-run). */
export function addRecords(reference: string, recordNames: string[], actor: Actor): EnquiryView {
  const row = getRow(reference);
  if (row["status"] !== "records_requested")
    throw new HttpError(409, "This enquiry is not waiting for records");
  const catalog = getCatalog();
  const treatment = catalog.treatments.find((t) => t.id === row["treatment_id"])!;
  const ref = String(row["reference"]);

  tx(() => {
    const names = new Set(recordNames.map((n) => n.toLowerCase()));
    const upd = db.prepare("UPDATE patient_records SET status = 'provided' WHERE id = ?");
    const added: string[] = [];
    for (const r of records(ref))
      if (r.status === "missing" && names.has(r.recordName.toLowerCase())) {
        upd.run(r.id);
        added.push(r.recordName);
      }
    const provided = records(ref)
      .filter((r) => r.status === "provided")
      .map((r) => r.recordName);
    const consent = db
      .prepare("SELECT granted FROM consents WHERE enquiry_reference = ? ORDER BY id DESC LIMIT 1")
      .get(ref) as Row;
    const decision = evaluateInquiry({
      consentGiven: consent["granted"] === 1,
      treatment,
      recordsProvided: provided,
    });
    db.prepare("UPDATE enquiries SET decision = ?, updated_at = ? WHERE reference = ?").run(
      JSON.stringify(decision),
      nowIso(),
      ref,
    );
    logAudit({
      actor: actor.name,
      actorRole: actor.role === "staff" ? "staff" : "patient",
      action: "RECORDS_ADDED",
      entityType: "enquiry",
      entityId: ref,
      subjectName: String(row["name"]),
      details: added.length ? `Added: ${added.join("; ")}` : "No new records matched the request",
    });
    if (decision.outcome === "ISSUE_FREE_QUOTE") {
      const match = matchProvider(catalog, {
        treatmentId: treatment.id,
        packageId: row["package_id"] == null ? null : String(row["package_id"]),
        arrivalCode: String(row["arrival_code"]),
      });
      issueQuote(ref, catalog, match, !row["package_id"]);
    }
  });
  return getEnquiry(ref);
}

/* ── Coordinator actions (Stage 1 teleconsult, Stage 3 bill check) ───── */

export function coordinatorReply(reference: string, note: string, actor: Actor): EnquiryView {
  const row = getRow(reference);
  if (!note.trim()) throw new HttpError(400, "Write a note first");
  db.prepare(
    "UPDATE enquiries SET coordinator_note = ?, coordinator_name = ?, updated_at = ? WHERE reference = ?",
  ).run(note.trim(), actor.name, nowIso(), String(row["reference"]));
  logAudit({
    actor: actor.name,
    actorRole: "staff",
    action: "COORDINATOR_REPLIED",
    entityType: "enquiry",
    entityId: String(row["reference"]),
    subjectName: String(row["name"]),
    details: note.trim().slice(0, 200),
  });
  return getEnquiry(reference);
}

export function scheduleTeleconsult(reference: string, at: string, actor: Actor): EnquiryView {
  const row = getRow(reference);
  if (!["quote_issued", "teleconsult_scheduled"].includes(String(row["status"])))
    throw new HttpError(409, "A teleconsultation can be booked once the free quote is issued");
  if (Number.isNaN(Date.parse(at))) throw new HttpError(400, "Give a valid date and time");
  db.prepare(
    "UPDATE enquiries SET status = 'teleconsult_scheduled', teleconsult_at = ?, updated_at = ? WHERE reference = ?",
  ).run(new Date(at).toISOString(), nowIso(), String(row["reference"]));
  logAudit({
    actor: actor.name,
    actorRole: "staff",
    action: "TELECONSULT_SCHEDULED",
    entityType: "enquiry",
    entityId: String(row["reference"]),
    subjectName: String(row["name"]),
    details: `Teleconsultation on ${new Date(at).toISOString()}`,
  });
  return getEnquiry(reference);
}

export function recordDoctorDecision(
  reference: string,
  decision: "suitable" | "declined",
  doctorName: string,
  actor: Actor,
): EnquiryView {
  const row = getRow(reference);
  if (row["status"] !== "teleconsult_scheduled")
    throw new HttpError(
      409,
      "Record the doctor's decision after the teleconsultation is scheduled",
    );
  if (!doctorName.trim()) throw new HttpError(400, "Name the doctor who made the decision");
  const next = nextStepAfterDoctor(decision);
  db.prepare(
    "UPDATE enquiries SET status = ?, doctor_decision = ?, updated_at = ? WHERE reference = ?",
  ).run(next.status, decision, nowIso(), String(row["reference"]));
  logAudit({
    actor: actor.name,
    actorRole: "staff",
    action: decision === "suitable" ? "DOCTOR_CONFIRMED_SUITABLE" : "DOCTOR_DECLINED",
    entityType: "enquiry",
    entityId: String(row["reference"]),
    subjectName: String(row["name"]),
    details: `Decision by ${doctorName.trim()} (recorded by ${actor.name}). ${next.message}`,
  });
  return getEnquiry(reference);
}

export function recordFinalBill(reference: string, amountUSD: number, actor: Actor): EnquiryView {
  const row = getRow(reference);
  if (row["status"] !== "suitable")
    throw new HttpError(409, "The final bill is checked after the doctor confirms suitability");
  if (!(amountUSD > 0)) throw new HttpError(400, "The final bill must be a positive amount");
  const quote = JSON.parse(String(row["quote"])) as IssuedQuote;
  const v = quoteToBillVariance(quote.amountUSD, amountUSD);
  db.prepare(
    "UPDATE enquiries SET status = 'treated', final_bill_usd = ?, variance_pct = ?, updated_at = ? WHERE reference = ?",
  ).run(amountUSD, Math.round(v * 100) / 100, nowIso(), String(row["reference"]));
  logAudit({
    actor: actor.name,
    actorRole: "staff",
    action: "FINAL_BILL_CHECKED",
    entityType: "enquiry",
    entityId: String(row["reference"]),
    subjectName: String(row["name"]),
    details: `Final bill USD ${amountUSD}; quote-to-bill variance ${v.toFixed(2)}% (${withinCostBand(quote.amountUSD, amountUSD) ? "within" : "outside"} the agreed band)`,
  });
  return getEnquiry(reference);
}

/* ── Synopsis module ──────────────────────────────────────────────────── */

function toSynopsis(r: Row): Synopsis {
  return {
    id: String(r["id"]),
    enquiryReference: String(r["enquiry_reference"]),
    facilityId: String(r["facility_id"]),
    generatedAt: String(r["generated_at"]),
    sharedAt: String(r["shared_at"]),
    generatedBy: String(r["generated_by"]),
    content: JSON.parse(String(r["content"])) as Synopsis["content"],
  };
}

export function getSynopsis(id: string): Synopsis {
  const r = db.prepare("SELECT * FROM synopses WHERE id = ?").get(id) as Row | undefined;
  if (!r) throw new HttpError(404, "Synopsis not found");
  return toSynopsis(r);
}

/** One-page case summary from consented records only; creation and share are both logged (T10). */
export function generateSynopsis(reference: string, actor: Actor): Synopsis {
  const e = getEnquiry(reference);
  if (!e.consent?.granted)
    throw new HttpError(409, "No consent on file: a synopsis cannot be prepared");
  if (e.status === "records_requested" || !e.quote || !e.facilityId)
    throw new HttpError(
      409,
      "The synopsis is prepared once records are complete and the quote is issued",
    );
  const catalog = getCatalog();
  const treatment = catalog.treatments.find((t) => t.id === e.treatmentId)!;
  const facility = catalog.facilities.find((f) => f.id === e.facilityId)!;
  const arrival = catalog.meta.arrivalPoints.find((a) => a.code === e.arrivalCode);

  const id = `SYN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const now = nowIso();
  const content: Synopsis["content"] = {
    patient: { name: e.name, country: e.country, language: e.language },
    treatment: {
      id: treatment.id,
      name: treatment.name,
      system: treatment.system,
      typicalDays: treatment.typicalDays,
    },
    facility: {
      id: facility.id,
      name: facility.name,
      city: facility.city,
      accreditation: facility.accreditation,
    },
    quote: {
      amountUSD: e.quote.amountUSD,
      bandLowUSD: e.quote.bandLowUSD,
      bandHighUSD: e.quote.bandHighUSD,
      stayDays: e.quote.stayDays,
    },
    // Only records the patient provided and consented to share.
    consentedRecords: e.records
      .filter((r) => r.status === "provided")
      .map((r) => ({ name: r.recordName, sharedAt: r.sharedAt })),
    consentStatement: e.consent.statement,
    consentGrantedAt: e.consent.grantedAt,
    patientMessage: e.message,
    arrivalPoint: arrival ? `${arrival.code} · ${arrival.name}` : e.arrivalCode,
    rulesTrace: e.decision.steps,
    doctorDecision:
      e.doctorDecision === "pending"
        ? "Pending teleconsultation"
        : e.doctorDecision === "suitable"
          ? "Suitable (confirmed by doctor)"
          : "Declined; second opinion offered",
    teleconsultAt: e.teleconsultAt,
    safeguard:
      "Prepared from consented records only. Decisions are made by plain-code rules and doctors; AI never diagnoses.",
  };

  tx(() => {
    db.prepare(
      "INSERT INTO synopses (id, enquiry_reference, facility_id, content, generated_by, generated_at, shared_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(id, e.reference, facility.id, JSON.stringify(content), actor.name, now, now);
    logAudit({
      actor: actor.name,
      actorRole: actor.role === "staff" ? "staff" : "patient",
      action: "SYNOPSIS_GENERATED",
      entityType: "synopsis",
      entityId: id,
      subjectName: e.name,
      details: `One-page summary for enquiry ${e.reference} from ${content.consentedRecords.length} consented record(s)`,
      at: now,
    });
    logAudit({
      actor: actor.name,
      actorRole: actor.role === "staff" ? "staff" : "patient",
      action: "SYNOPSIS_SHARED",
      entityType: "synopsis",
      entityId: id,
      subjectName: e.name,
      details: `Sent to receiving facility ${facility.name} (${facility.id}) before arrival`,
      at: now,
    });
  });
  return getSynopsis(id);
}

/* ── Evaluation measures (report §3.4.3) ─────────────────────────────── */

export function measures(): Measures {
  const catalog = getCatalog();
  const all = listEnquiries();
  const issued = all.filter((e) => e.quote);
  const replyMinutes = issued.map(
    (e) => (Date.parse(e.quote!.issuedAt) - Date.parse(e.createdAt)) / 60000,
  );
  const hospitals = catalog.facilities;
  const fresh = hospitals.filter((f) => f.capacity && !f.capacity.stale).length;
  const people = [...catalog.doctors, ...catalog.ayushPractitioners];
  const verified = people.filter((p) => p.verificationLevel >= 3).length;
  const variances = all.filter((e) => e.variancePct != null).map((e) => Math.abs(e.variancePct!));
  const rightCare = (
    db
      .prepare(
        `SELECT e.created_at AS c, a.at AS d FROM enquiries e
         JOIN audit_log a ON a.entity_id = e.reference AND a.action = 'DOCTOR_CONFIRMED_SUITABLE'`,
      )
      .all() as Row[]
  ).map((r) => (Date.parse(String(r["d"])) - Date.parse(String(r["c"]))) / 3600000);
  const shares = db
    .prepare(
      "SELECT COUNT(*) AS n FROM audit_log WHERE action IN ('RECORDS_SHARED','SYNOPSIS_SHARED')",
    )
    .get() as Row;
  const avg = (xs: number[]) =>
    xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null;
  return {
    enquiries: all.length,
    quotesIssued: issued.length,
    avgQuoteReplyMinutes: avg(replyMinutes),
    dataFreshnessPct: Math.round((fresh / Math.max(1, hospitals.length)) * 1000) / 10,
    verificationCoveragePct: Math.round((verified / Math.max(1, people.length)) * 1000) / 10,
    meanAbsVariancePct: avg(variances),
    avgTimeToRightCareHours: avg(rightCare),
    sharesLogged: Number(shares["n"]),
  };
}
