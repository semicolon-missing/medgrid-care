import { db, nowIso } from "./db";
import type { AuditEntry } from "../shared/types";

/**
 * The share log (report §2.5.2 Trust model): every share of a record, and every
 * consent, synopsis and coordinator action, is written here with time and identity.
 */
export function logAudit(e: {
  actor: string;
  actorRole: "patient" | "staff" | "system" | "hospital";
  action: string;
  entityType: string;
  entityId: string;
  subjectName?: string | null;
  details: string;
  at?: string;
}) {
  db.prepare(
    `INSERT INTO audit_log (at, actor, actor_role, action, entity_type, entity_id, subject_name, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    e.at ?? nowIso(),
    e.actor,
    e.actorRole,
    e.action,
    e.entityType,
    e.entityId,
    e.subjectName ?? null,
    e.details,
  );
}

type Row = Record<string, unknown>;

export function toAuditEntry(r: Row): AuditEntry {
  return {
    id: Number(r["id"]),
    at: String(r["at"]),
    actor: String(r["actor"]),
    actorRole: String(r["actor_role"]),
    action: String(r["action"]),
    entityType: String(r["entity_type"]),
    entityId: String(r["entity_id"]),
    subjectName: r["subject_name"] == null ? null : String(r["subject_name"]),
    details: String(r["details"]),
  };
}

export function auditFor(entityIds: string[]): AuditEntry[] {
  if (!entityIds.length) return [];
  const marks = entityIds.map(() => "?").join(",");
  return (
    db
      .prepare(`SELECT * FROM audit_log WHERE entity_id IN (${marks}) ORDER BY id`)
      .all(...entityIds) as Row[]
  ).map(toAuditEntry);
}
