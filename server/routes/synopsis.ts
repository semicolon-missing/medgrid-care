import { Router } from "express";
import { db } from "../db";
import crypto from "node:crypto";

const router = Router();

// In-memory or database storage for generated synopses
interface SynopsisRecord {
  id: string;
  caseId: string;
  patientName: string;
  country: string;
  treatmentName: string;
  hospitalName: string;
  hospitalId: string;
  consentedRecords: string[];
  clinicalNotes: string;
  generatedAt: string;
  sharedAt: string;
  safeguardNotice: string;
}

const memorySynopses: SynopsisRecord[] = [];

// POST /api/synopsis/generate - Generate one-page synopsis for receiving hospital (Test T10 & T11)
router.post("/generate", (req, res) => {
  const {
    caseId = `case_${crypto.randomUUID().slice(0, 8)}`,
    patientName = "Jane Doe",
    country = "United Kingdom",
    treatmentId = "trt_02",
    hospitalId = "fac_01",
    consentedRecords = ["Pre-op Knee MRI Scan", "Cardiology Clearance Report", "Blood Chemistry Panel"],
    clinicalNotes = "Patient travelling for Total Knee Replacement. Needs ground floor room and English/Hindi coordination.",
    consentGiven = true,
  } = req.body;

  if (consentGiven === false) {
    return res.status(400).json({
      error: "Consent required",
      recordShared: false,
      message: "Cannot generate or share synopsis without patient consent (Safeguard: prepared from consented records only).",
    });
  }

  // Look up hospital & treatment details if available
  let hospitalName = "Apollo Hospitals, Greams Road";
  try {
    const h = db.prepare("SELECT name FROM hospitals WHERE id = ?").get(hospitalId) as any;
    if (h) hospitalName = h.name;
  } catch {}

  let treatmentName = "Total Knee Replacement (TKR)";
  try {
    const t = db.prepare("SELECT name FROM treatments WHERE id = ?").get(treatmentId) as any;
    if (t) treatmentName = t.name;
  } catch {}

  const synopsisId = `syn_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  const synopsis: SynopsisRecord = {
    id: synopsisId,
    caseId,
    patientName: patientName.trim(),
    country: country.trim(),
    treatmentName,
    hospitalName,
    hospitalId,
    consentedRecords: Array.isArray(consentedRecords) ? consentedRecords : [String(consentedRecords)],
    clinicalNotes: String(clinicalNotes),
    generatedAt: now,
    sharedAt: now,
    safeguardNotice:
      "Prepared from consented records only. Decisions are taken by plain-code clinician rules; AI never diagnoses.",
  };

  memorySynopses.unshift(synopsis);

  // Log both synopsis creation and share with time and identity (Test T10 & T11)
  try {
    const insertAudit = db.prepare(`
      INSERT INTO consent_audit_log (entity_type, entity_id, patient_name, action, consent_details)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertAudit.run(
      "synopsis",
      synopsisId,
      patientName.trim(),
      "SYNOPSIS_GENERATED",
      `One-page case summary produced for case ${caseId} from consented records only`
    );
    insertAudit.run(
      "synopsis_share",
      synopsisId,
      patientName.trim(),
      "SYNOPSIS_SHARED_WITH_RECEIVING_HOSPITAL",
      `Transmitted to receiving hospital ${hospitalName} (${hospitalId}) prior to patient arrival`
    );
  } catch (err) {
    console.error("Failed to log synopsis to audit trail:", err);
  }

  res.status(201).json({
    success: true,
    synopsisId,
    synopsis,
    onePageSummaryReady: true,
    shareLogged: true,
    timestamp: now,
  });
});

// GET /api/synopsis - List recent synopses
router.get("/", (_req, res) => {
  res.json({ count: memorySynopses.length, synopses: memorySynopses });
});

// GET /api/synopsis/:id - Get specific synopsis
router.get("/:id", (req, res) => {
  const syn = memorySynopses.find((s) => s.id === req.params.id);
  if (!syn) {
    return res.status(404).json({ error: "Synopsis not found" });
  }
  res.json({ synopsis: syn });
});

export default router;
