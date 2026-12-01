import crypto from "node:crypto";
import { Router } from "express";
import { optionalAuth, type AuthedRequest } from "../auth";
import { logAudit } from "../audit";
import { db, nowIso } from "../db";
import { getPredictionModelMetadata, predictEstimate } from "../src/prediction/predict";

/** Prediction Engine routes (cost & turnaround estimates; never diagnoses). */
const router = Router();

router.get("/model-info", (_req, res) => {
  res.json(getPredictionModelMetadata());
});

// POST /api/predict/estimate — deterministic Ridge + split conformal estimate, logged to audit_log & prediction_log.
router.post("/estimate", optionalAuth, (req: AuthedRequest, res) => {
  const result = predictEstimate(req.body);
  const predId = `PRD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const at = nowIso();
  const actor = req.auth ? req.auth.name : "guest";
  const actorRole = req.auth?.role === "staff" ? "staff" : "patient";

  db.prepare(
    `INSERT INTO prediction_log
       (id, at, model_version, source, enquiry_reference, treatment, system, city,
        estimate_usd, band_low_usd, band_high_usd, estimated_turnaround_hours, inputs_json)
     VALUES (?, ?, ?, 'api', NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    predId,
    at,
    result.model_version,
    result.inputs_normalized.treatment,
    result.inputs_normalized.system,
    result.inputs_normalized.city,
    result.estimate_usd,
    result.band_low_usd,
    result.band_high_usd,
    result.estimated_turnaround_hours,
    JSON.stringify(result.inputs_normalized),
  );

  logAudit({
    actor,
    actorRole,
    action: "PREDICTION_ESTIMATED",
    entityType: "prediction",
    entityId: predId,
    details: `Estimate USD ${result.estimate_usd} (band ${result.band_low_usd}–${result.band_high_usd}), turnaround ${result.estimated_turnaround_hours} h; model_version=${result.model_version}`,
    at,
  });

  res.json({ prediction_id: predId, timestamp: at, ...result });
});

export default router;
