import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

/**
 * Minimal auth for the prototype: PBKDF2 password hashes and HMAC-SHA256 tokens.
 *  - Patients register and sign in with email + password.
 *  - Coordinators (the platform's verification / care team) sign in with
 *    STAFF_PASSWORD. The password is checked on the server; it never ships to
 *    the browser.
 */

const DEV_SECRET = "medgrid-dev-secret-change-me";
export const JWT_SECRET = process.env["JWT_SECRET"] || DEV_SECRET;
export const STAFF_PASSWORD = process.env["STAFF_PASSWORD"] || "medgrid2024";
export const USING_DEFAULT_SECRETS = JWT_SECRET === DEV_SECRET;

export type Role = "patient" | "staff";
export interface TokenPayload {
  sub: string;
  role: Role;
  name: string;
  exp: number;
}

export interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

export function hashPassword(
  password: string,
  salt = crypto.randomBytes(16).toString("hex"),
): string {
  const hash = crypto.pbkdf2Sync(password, salt, 100_000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = hashPassword(password, salt).split(":")[1]!;
  return crypto.timingSafeEqual(Buffer.from(derived, "hex"), Buffer.from(hash, "hex"));
}

export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function signToken(payload: Omit<TokenPayload, "exp">, ttlSeconds = 7 * 24 * 3600): string {
  const full: TokenPayload = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(full));
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest();
  return `${header}.${body}.${b64url(sig)}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts as [string, string, string];
  const expected = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest();
  const provided = Buffer.from(sig, "base64url");
  if (provided.length !== expected.length || !crypto.timingSafeEqual(expected, provided))
    return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as TokenPayload;
    if (!payload.exp || Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Attaches req.auth when a valid bearer token is present; never rejects. */
export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) {
    const p = verifyToken(h.slice(7));
    if (p) req.auth = p;
  }
  next();
}

export function requireRole(role: Role) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    optionalAuth(req, res, () => {
      if (!req.auth) return res.status(401).json({ error: "Sign in required" });
      if (req.auth.role !== role)
        return res.status(403).json({ error: `This needs a ${role} account` });
      next();
    });
  };
}
