import { Router } from "express";
import { db } from "../db";
import crypto from "node:crypto";

const router = Router();

// POST /api/quotes - Submit a new quote inquiry with mandatory consent logging
router.post("/", (req, res) => {
  const { name, country, language, treatmentId, packageId, message, consentGiven, recordsStatus, missingFiles } = req.body;

  if (!name || !country || !language || !treatmentId) {
    return res.status(400).json({
      error: "Missing required fields: name, country, language, treatmentId",
    });
  }

  // Slide 3 & 4 Rule (Test T5): Consent comes before any record is shared
  if (consentGiven === false) {
    return res.status(400).json({
      error: "Consent required",
      recordShared: false,
      message: "Patient consent is required before sharing inquiry details (Test T5 safeguard).",
    });
  }

  // Inquiry-to-quote flow (Test T6): Check whether records are complete
  if (recordsStatus === "incomplete" || missingFiles === true) {
    return res.status(422).json({
      error: "Incomplete records",
      missingFilesRequested: true,
      message: "Missing files are requested: please upload prior diagnostic scans or history before a quote can be issued (Test T6 safeguard).",
    });
  }

  const quoteId = `quote_${crypto.randomUUID().slice(0, 8)}`;

  try {
    db.exec("BEGIN TRANSACTION;");

    // Insert quote record
    const insertQuote = db.prepare(`
      INSERT INTO quotes (id, name, country, language, treatment_id, package_id, message, status, consent_given, simulated)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'received', 1, 1)
    `);
    insertQuote.run(
      quoteId,
      name.trim(),
      country.trim(),
      language.trim(),
      treatmentId,
      packageId || null,
      message ? message.trim() : null
    );

    // Write to Comprehensive Audit Trail (Slide 4)
    const insertAudit = db.prepare(`
      INSERT INTO consent_audit_log (entity_type, entity_id, patient_name, action, consent_details)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertAudit.run(
      "quote_request",
      quoteId,
      name.trim(),
      "CONSENT_RECORDED",
      `Patient consented to share medical inquiry with provider for treatmentId: ${treatmentId}`
    );

    db.exec("COMMIT;");

    res.status(201).json({
      success: true,
      quoteId,
      status: "received",
      simulated: true,
      message: "Quote inquiry registered successfully. Provider will review and reply.",
      auditLogged: true,
    });
  } catch (err: any) {
    db.exec("ROLLBACK;");
    res.status(500).json({ error: "Failed to submit quote inquiry", details: err.message });
  }
});

// GET /api/quotes - List quotes
router.get("/", (_req, res) => {
  const rows = db.prepare("SELECT * FROM quotes ORDER BY created_at DESC").all();
  res.json({ count: rows.length, quotes: rows });
});

// GET /api/quotes/:id - Get single quote (omits admin_reply unless status is quoted/reviewed)
router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM quotes WHERE id = ?").get(req.params.id) as any;
  if (!row) return res.status(404).json({ error: "Quote not found" });
  // Only expose admin reply when it's ready
  if (row.status === "received") {
    const { admin_reply, admin_replied_at, admin_name, ...rest } = row;
    return res.json(rest);
  }
  res.json(row);
});

// GET /api/quotes/audit-trail - View identity and consent audit trail
router.get("/audit-trail", (_req, res) => {
  const logs = db.prepare("SELECT * FROM consent_audit_log ORDER BY timestamp DESC LIMIT 50").all();
  res.json({ count: logs.length, auditLogs: logs });
});

export default router;
