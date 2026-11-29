import { Router, Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { db } from "../db";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

// ─── Crypto helpers ────────────────────────────────────────────────────────────

function hashPassword(password: string, salt: string): string {
  return crypto
    .pbkdf2Sync(password, salt, 100_000, 64, "sha512")
    .toString("hex");
}

function makePasswordHash(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(derived, "hex"), Buffer.from(hash, "hex"));
}

// ─── Minimal HMAC-SHA256 JWT ───────────────────────────────────────────────────

function b64url(buf: Buffer | string): string {
  const b64 = Buffer.isBuffer(buf) ? buf.toString("base64") : Buffer.from(buf).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signJwt(payload: object): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${b64url(sig)}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${body}`)
      .digest();
    const provided = Buffer.from(sig.replace(/-/g, "+").replace(/_/g, "/"), "base64");
    if (provided.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(expected, provided)) return null;
    const payload = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// ─── Auth middleware ───────────────────────────────────────────────────────────

function requireAuth(req: Request & { patientId?: string }, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const payload = verifyJwt(auth.slice(7));
  if (!payload || typeof payload.sub !== "string") {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }
  req.patientId = payload.sub;
  next();
}

// ─── Helper: get patient without password ─────────────────────────────────────

function getPatientById(id: string) {
  const stmt = db.prepare(
    "SELECT id, email, name, country, language, phone, created_at, updated_at FROM patients WHERE id = ?"
  );
  return stmt.get(id) as Record<string, unknown> | undefined;
}

// ─── POST /register ───────────────────────────────────────────────────────────

router.post("/register", (req: Request, res: Response): void => {
  const { email, name, country, language, phone, password } = req.body ?? {};

  if (!email || !name || !password) {
    res.status(400).json({ error: "email, name and password are required" });
    return;
  }
  if (typeof password !== "string" || password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const existing = db.prepare("SELECT id FROM patients WHERE email = ?").get(email);
  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const id = crypto.randomUUID();
  const password_hash = makePasswordHash(password);

  db.prepare(
    `INSERT INTO patients (id, email, name, password_hash, country, language, phone)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, email, name, password_hash, country ?? "", language ?? "English", phone ?? null);

  const patient = getPatientById(id);
  const token = signJwt({ sub: id, email, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 });

  res.status(201).json({ token, patient });
});

// ─── POST /login ──────────────────────────────────────────────────────────────

router.post("/login", (req: Request, res: Response): void => {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }

  const row = db
    .prepare("SELECT id, password_hash FROM patients WHERE email = ?")
    .get(email) as { id: string; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const patient = getPatientById(row.id);
  const token = signJwt({
    sub: row.id,
    email,
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
  });

  res.json({ token, patient });
});

// ─── GET /me ──────────────────────────────────────────────────────────────────

router.get("/me", requireAuth, (req: Request & { patientId?: string }, res: Response): void => {
  const patient = getPatientById(req.patientId!);
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  res.json({ patient });
});

// ─── PUT /me ──────────────────────────────────────────────────────────────────

router.put("/me", requireAuth, (req: Request & { patientId?: string }, res: Response): void => {
  const { name, country, language, phone } = req.body ?? {};

  const current = getPatientById(req.patientId!) as Record<string, string> | undefined;
  if (!current) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }

  db.prepare(
    `UPDATE patients
     SET name = ?, country = ?, language = ?, phone = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    name ?? current.name,
    country ?? current.country,
    language ?? current.language,
    phone !== undefined ? phone : current.phone,
    req.patientId!
  );

  const patient = getPatientById(req.patientId!);
  res.json({ patient });
});

export default router;
