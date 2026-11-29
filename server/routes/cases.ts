import { Router } from "express";
import { db } from "../db";
import crypto from "node:crypto";

const router = Router();

// GET /api/cases - List all patient cases
router.get("/", (_req, res) => {
  const cases = db.prepare("SELECT * FROM patient_cases ORDER BY created_at DESC").all();
  res.json({ count: cases.length, cases });
});

// POST /api/cases - Initialize a new care journey (Stage 1)
router.post("/", (req, res) => {
  const { patientName, country, treatmentId, hospitalId } = req.body;
  if (!patientName || !country || !treatmentId) {
    return res.status(400).json({ error: "Missing required fields: patientName, country, treatmentId" });
  }

  const caseId = `case_${crypto.randomUUID().slice(0, 8)}`;
  try {
    const insertCase = db.prepare(`
      INSERT INTO patient_cases (id, patient_name, country, treatment_id, hospital_id, current_stage, status)
      VALUES (?, ?, ?, ?, ?, 'STAGE-1: INQUIRE', 'in_progress')
    `);
    insertCase.run(caseId, patientName.trim(), country.trim(), treatmentId, hospitalId || null);

    res.status(201).json({
      success: true,
      caseId,
      stage: "STAGE-1: INQUIRE",
      message: "Patient case created in Stage 1 (Inquire)",
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to create case", details: err.message });
  }
});

// POST /api/cases/:id/transition - Transition case between stages (Stage 1 -> 2 -> 3 -> 4)
router.post("/:id/transition", (req, res) => {
  const { nextStage, notes } = req.body;
  const validStages = [
    "STAGE-1: INQUIRE",
    "STAGE-2: PREPARE",
    "STAGE-3: TREAT",
    "STAGE-4: RECOVER",
  ];

  if (!validStages.includes(nextStage)) {
    return res.status(400).json({ error: "Invalid stage", validStages });
  }

  try {
    const update = db.prepare(`
      UPDATE patient_cases
      SET current_stage = ?
      WHERE id = ?
    `);
    const result = update.run(nextStage, req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Case not found" });
    }

    // Log to audit trail
    const insertAudit = db.prepare(`
      INSERT INTO consent_audit_log (entity_type, entity_id, patient_name, action, consent_details)
      VALUES ('case_workflow', ?, 'Case Manager', 'STAGE_TRANSITION', ?)
    `);
    insertAudit.run(req.params.id, `Transitioned to ${nextStage}. Notes: ${notes || "None"}`);

    res.json({
      success: true,
      caseId: req.params.id,
      currentStage: nextStage,
      message: `Case advanced to ${nextStage}`,
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update case stage", details: err.message });
  }
});

// POST /api/cases/:id/escrow - Deposit escrow payment (Stage 2: Prepare)
router.post("/:id/escrow", (req, res) => {
  const { amountUSD } = req.body;
  if (!amountUSD || typeof amountUSD !== "number" || amountUSD <= 0) {
    return res.status(400).json({ error: "amountUSD must be a positive number" });
  }

  const depositId = `escrow_${crypto.randomUUID().slice(0, 8)}`;
  try {
    const insertEscrow = db.prepare(`
      INSERT INTO escrow_deposits (id, case_id, amount_usd, status, simulated)
      VALUES (?, ?, ?, 'held_in_escrow', 1)
    `);
    insertEscrow.run(depositId, req.params.id, amountUSD);

    res.status(201).json({
      success: true,
      depositId,
      caseId: req.params.id,
      amountUSD,
      status: "held_in_escrow",
      simulated: true,
      message: "Deposit safely held in escrow until treatment commences (Simulated).",
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to record escrow deposit", details: err.message });
  }
});

export default router;
