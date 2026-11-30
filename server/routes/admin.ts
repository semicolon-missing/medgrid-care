import { Router } from "express";
import { db, nowIso } from "../db";
import { requireRole, type AuthedRequest } from "../auth";
import { auditFor, logAudit, toAuditEntry } from "../audit";
import { getCatalog } from "../catalog";
import { seed } from "../seed";
import {
  coordinatorReply,
  getEnquiry,
  HttpError,
  listEnquiries,
  measures,
  recordDoctorDecision,
  recordFinalBill,
  scheduleTeleconsult,
  type Actor,
} from "../enquiries";
import { CAPACITY_BANDS } from "../../shared/types";

/** Coordinator console: the platform team that reviews enquiries and keeps data fresh. */
const router = Router();
router.use(requireRole("staff"));
const staff = (req: AuthedRequest): Actor => ({ name: req.auth!.name, role: "staff" });

router.get("/enquiries", (_req, res) => {
  res.json({ enquiries: listEnquiries() });
});

router.get("/enquiries/:reference", (req, res) => {
  const e = getEnquiry(String(req.params["reference"]));
  const synIds = (
    db.prepare("SELECT id FROM synopses WHERE enquiry_reference = ?").all(e.reference) as {
      id: string;
    }[]
  ).map((r) => r.id);
  res.json({ enquiry: e, audit: auditFor([e.reference, ...synIds]) });
});

router.post("/enquiries/:reference/reply", (req: AuthedRequest, res) => {
  res.json(
    coordinatorReply(String(req.params["reference"]), String(req.body?.note ?? ""), staff(req)),
  );
});

router.post("/enquiries/:reference/teleconsult", (req: AuthedRequest, res) => {
  res.json(
    scheduleTeleconsult(String(req.params["reference"]), String(req.body?.at ?? ""), staff(req)),
  );
});

router.post("/enquiries/:reference/decision", (req: AuthedRequest, res) => {
  const d = req.body?.decision;
  if (d !== "suitable" && d !== "declined")
    throw new HttpError(400, "decision must be 'suitable' or 'declined'");
  res.json(
    recordDoctorDecision(
      String(req.params["reference"]),
      d,
      String(req.body?.doctorName ?? ""),
      staff(req),
    ),
  );
});

router.post("/enquiries/:reference/final-bill", (req: AuthedRequest, res) => {
  res.json(
    recordFinalBill(String(req.params["reference"]), Number(req.body?.amountUSD), staff(req)),
  );
});

// Capacity update as it would arrive from a pilot hospital over WhatsApp (report §2.7).
router.post("/capacity", (req: AuthedRequest, res) => {
  const { facilityId, band, note } = req.body ?? {};
  if (!CAPACITY_BANDS.includes(band))
    throw new HttpError(400, `band must be one of ${CAPACITY_BANDS.join(", ")}`);
  const f = db.prepare("SELECT id, name FROM facilities WHERE id = ?").get(String(facilityId)) as
    { id: string; name: string } | undefined;
  if (!f) throw new HttpError(404, "Facility not found");
  const at = nowIso();
  db.prepare(
    "INSERT INTO capacity_updates (facility_id, band, channel, note, source_id, recorded_at) VALUES (?, ?, 'whatsapp', ?, 'src_whatsapp', ?)",
  ).run(
    f.id,
    band,
    typeof note === "string" && note.trim() ? note.trim() : "Coordinator update",
    at,
  );
  logAudit({
    actor: req.auth!.name,
    actorRole: "staff",
    action: "CAPACITY_UPDATED",
    entityType: "facility",
    entityId: f.id,
    subjectName: f.name,
    details: `Capacity band set to ${band} (WhatsApp update)`,
    at,
  });
  res.status(201).json({ facility: getCatalog().facilities.find((x) => x.id === f.id) });
});

router.get("/audit", (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query["limit"]) || 200));
  const rows = db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").all(limit) as Record<
    string,
    unknown
  >[];
  res.json({ entries: rows.map(toAuditEntry) });
});

router.get("/measures", (_req, res) => {
  res.json(measures());
});

// Reset the demo: reload the sample data and clear all enquiries.
router.post("/reset", (req: AuthedRequest, res) => {
  seed();
  logAudit({
    actor: req.auth!.name,
    actorRole: "staff",
    action: "DEMO_RESET",
    entityType: "database",
    entityId: "medgrid",
    details: "Sample data reloaded",
  });
  res.json({ ok: true });
});

export default router;
