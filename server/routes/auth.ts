import { Router } from "express";
import crypto from "node:crypto";
import { db } from "../db";
import { logAudit } from "../audit";
import {
  hashPassword,
  requireRole,
  safeEqual,
  signToken,
  STAFF_PASSWORD,
  verifyPassword,
  type AuthedRequest,
} from "../auth";

const router = Router();
type Row = Record<string, unknown>;

function publicPatient(id: string) {
  return db
    .prepare(
      "SELECT id, email, name, country, language, phone, created_at AS createdAt FROM patients WHERE id = ?",
    )
    .get(id) as Row | undefined;
}

router.post("/register", (req, res) => {
  const { email, name, country, language, phone, password } = req.body ?? {};
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email))
    return res.status(400).json({ error: "Enter a valid email" });
  if (typeof name !== "string" || !name.trim())
    return res.status(400).json({ error: "Enter your name" });
  if (typeof password !== "string" || password.length < 6)
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  const normalised = email.trim().toLowerCase();
  if (db.prepare("SELECT 1 FROM patients WHERE email = ?").get(normalised))
    return res.status(409).json({ error: "This email is already registered" });
  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO patients (id, email, name, password_hash, country, language, phone) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    normalised,
    name.trim(),
    hashPassword(password),
    String(country ?? ""),
    String(language || "English"),
    phone ? String(phone) : null,
  );
  logAudit({
    actor: name.trim(),
    actorRole: "patient",
    action: "PATIENT_REGISTERED",
    entityType: "patient",
    entityId: id,
    subjectName: name.trim(),
    details: "Account created",
  });
  res.status(201).json({
    token: signToken({ sub: id, role: "patient", name: name.trim() }),
    patient: publicPatient(id),
  });
});

router.post("/login", (req, res) => {
  const { email, password } = req.body ?? {};
  const row = db.prepare("SELECT id, name, password_hash FROM patients WHERE email = ?").get(
    String(email ?? "")
      .trim()
      .toLowerCase(),
  ) as Row | undefined;
  if (
    !row ||
    typeof password !== "string" ||
    !verifyPassword(password, String(row["password_hash"]))
  )
    return res.status(401).json({ error: "Email or password is incorrect" });
  const id = String(row["id"]);
  res.json({
    token: signToken({ sub: id, role: "patient", name: String(row["name"]) }),
    patient: publicPatient(id),
  });
});

// Coordinator (care / verification team) sign-in; the password is checked here, never in the browser.
router.post("/staff", (req, res) => {
  const { name, password } = req.body ?? {};
  if (typeof password !== "string" || !safeEqual(password, STAFF_PASSWORD))
    return res.status(401).json({ error: "Coordinator password is incorrect" });
  const display =
    typeof name === "string" && name.trim() ? name.trim().slice(0, 60) : "Care coordinator";
  logAudit({
    actor: display,
    actorRole: "staff",
    action: "STAFF_SIGNED_IN",
    entityType: "staff",
    entityId: display,
    details: "Coordinator console sign-in",
  });
  res.json({
    token: signToken({ sub: `staff:${display}`, role: "staff", name: display }, 12 * 3600),
    name: display,
  });
});

router.get("/me", requireRole("patient"), (req: AuthedRequest, res) => {
  const p = publicPatient(req.auth!.sub);
  if (!p) return res.status(404).json({ error: "Account not found" });
  res.json({ patient: p });
});

router.put("/me", requireRole("patient"), (req: AuthedRequest, res) => {
  const cur = publicPatient(req.auth!.sub);
  if (!cur) return res.status(404).json({ error: "Account not found" });
  const { name, country, language, phone } = req.body ?? {};
  db.prepare(
    "UPDATE patients SET name = ?, country = ?, language = ?, phone = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(
    typeof name === "string" && name.trim() ? name.trim() : String(cur["name"]),
    typeof country === "string" ? country : String(cur["country"]),
    typeof language === "string" && language ? language : String(cur["language"]),
    phone === undefined ? ((cur["phone"] as string | null) ?? null) : phone ? String(phone) : null,
    req.auth!.sub,
  );
  res.json({ patient: publicPatient(req.auth!.sub) });
});

export default router;
