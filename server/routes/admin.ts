import { Router, Request, Response, NextFunction } from "express";
import { db } from "../db";

const router = Router();

const ADMIN_KEY = "medgrid-admin-2024";

// Auth middleware
function requireAdminKey(req: Request, res: Response, next: NextFunction) {
  if (req.headers["x-admin-key"] !== ADMIN_KEY) {
    return res.status(401).json({ error: "Unauthorized: missing or invalid x-admin-key" });
  }
  next();
}

router.use(requireAdminKey);

// GET /api/admin/quotes — list all quotes, most recent first, with treatment name
router.get("/quotes", (_req, res) => {
  const rows = db.prepare(`
    SELECT q.*, t.name AS treatment_name
    FROM quotes q
    LEFT JOIN treatments t ON t.id = q.treatment_id
    ORDER BY q.created_at DESC
  `).all();
  res.json({ count: rows.length, quotes: rows });
});

// GET /api/admin/quotes/:id — single quote with full details
router.get("/quotes/:id", (req, res) => {
  const row = db.prepare(`
    SELECT q.*, t.name AS treatment_name
    FROM quotes q
    LEFT JOIN treatments t ON t.id = q.treatment_id
    WHERE q.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: "Quote not found" });
  res.json(row);
});

// POST /api/admin/quotes/:id/reply — admin sends a reply
router.post("/quotes/:id/reply", (req, res) => {
  const { adminReply, adminName, status } = req.body;

  if (!adminReply || typeof adminReply !== "string" || adminReply.trim() === "") {
    return res.status(400).json({ error: "adminReply must be a non-empty string" });
  }

  const existing = db.prepare("SELECT * FROM quotes WHERE id = ?").get(req.params.id) as any;
  if (!existing) return res.status(404).json({ error: "Quote not found" });

  const resolvedStatus = status || existing.status;
  const resolvedAdminName = adminName?.trim() || "Admin";

  try {
    db.exec("BEGIN TRANSACTION;");

    db.prepare(`
      UPDATE quotes
      SET admin_reply = ?, admin_replied_at = datetime('now'), admin_name = ?, status = ?
      WHERE id = ?
    `).run(adminReply.trim(), resolvedAdminName, resolvedStatus, req.params.id);

    db.prepare(`
      INSERT INTO consent_audit_log (entity_type, entity_id, patient_name, action, consent_details)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      "quote_reply",
      req.params.id,
      existing.name,
      "ADMIN_REPLIED",
      `Admin "${resolvedAdminName}" replied to quote. Status set to: ${resolvedStatus}`
    );

    db.exec("COMMIT;");

    const updated = db.prepare(`
      SELECT q.*, t.name AS treatment_name
      FROM quotes q
      LEFT JOIN treatments t ON t.id = q.treatment_id
      WHERE q.id = ?
    `).get(req.params.id);

    res.json({ success: true, quote: updated });
  } catch (err: any) {
    db.exec("ROLLBACK;");
    res.status(500).json({ error: "Failed to save reply", details: err.message });
  }
});

// PUT /api/admin/quotes/:id/status — update status only
router.put("/quotes/:id/status", (req, res) => {
  const { status } = req.body;
  const valid = ["received", "reviewed", "quoted", "declined"];
  if (!status || !valid.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${valid.join(", ")}` });
  }

  const existing = db.prepare("SELECT id FROM quotes WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Quote not found" });

  db.prepare("UPDATE quotes SET status = ? WHERE id = ?").run(status, req.params.id);
  const updated = db.prepare("SELECT * FROM quotes WHERE id = ?").get(req.params.id);
  res.json({ success: true, quote: updated });
});

export default router;
