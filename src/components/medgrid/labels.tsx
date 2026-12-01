import { useState } from "react";
import {
  BadgeCheck,
  Clock,
  Database,
  Gauge,
  HelpCircle,
  Info,
  Leaf,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { CapacityStatus, System } from "@shared/types";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatUSD,
  getEvidence,
  getLevel,
  getSource,
  SYSTEM_LABEL,
  timeAgo,
} from "@/data";

/* Trust layer (report §2.5.2): source and time on every record, L0–L4 for
   doctors, evidence labels for AYUSH programmes, capacity bands for providers. */

export function AssumptionLabel({ className }: { className?: string }) {
  return (
    <span
      data-testid="assumption-label"
      title="Prices are assumptions until the hospital confirms them in writing"
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-assumption px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-assumption-foreground",
        className,
      )}
    >
      <Info className="size-3" aria-hidden />
      Assumption
    </span>
  );
}

export function EstimateChip({ className }: { className?: string }) {
  return (
    <span
      data-testid="estimate-label"
      title="Indicative estimate only, never a final bill"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-primary/30 bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-secondary-foreground",
        className,
      )}
    >
      Estimate
    </span>
  );
}

export function HowEstimatedTooltip({
  modelVersion,
  className,
}: {
  modelVersion?: string | undefined;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const explanation =
    "Computed deterministically by MedGrid's regularised linear regression (Ridge, Eq. 2.2) trained on synthetic historical cases using treatment, city, hospital tier, accreditation, room type, stay length, administrative complexity band, and consumable grade. Cost bands use 80% split conformal calibration. Insurance, ability to pay, income, and nationality are never used. Always an indicative Estimate, never a final bill; AI never diagnoses.";
  return (
    <span className={cn("relative inline-flex flex-col items-start", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={explanation}
        aria-expanded={open}
        data-testid="how-estimated-toggle"
        className="inline-flex items-center gap-1 text-xs font-medium text-primary underline decoration-dotted underline-offset-2 hover:text-primary/80"
      >
        <HelpCircle className="size-3.5" aria-hidden />
        How this is estimated
      </button>
      {open && (
        <span
          role="note"
          data-testid="how-estimated-popover"
          className="mt-1.5 block max-w-sm rounded-lg border bg-card p-2.5 text-[11px] leading-relaxed text-muted-foreground shadow-card"
        >
          {explanation}
          {modelVersion ? (
            <span className="mt-1 block font-mono text-[10px] text-foreground">
              Model: {modelVersion}
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}

/** Every price goes through this component so the "Assumption" label can never be missed. */
export function Price({
  usd,
  size = "md",
  className,
}: {
  usd: number;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <span
        data-testid="price"
        className={cn(
          "font-display font-semibold tabular-nums text-foreground",
          size === "lg" ? "text-3xl" : "text-xl",
        )}
      >
        {formatUSD(usd)}
      </span>
      <AssumptionLabel />
    </span>
  );
}

/** "Source · time" stamp shown on every record (test T3). */
export function SourceStamp({
  sourceId,
  recordedAt,
  className,
  prefix = "Recorded",
}: {
  sourceId: string;
  recordedAt: string;
  className?: string;
  prefix?: string;
}) {
  const src = getSource(sourceId);
  return (
    <p
      data-testid="source-stamp"
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground",
        className,
      )}
    >
      <Database className="size-3 shrink-0" aria-hidden />
      <span>
        Source:{" "}
        {src?.url ? (
          <a
            href={src.url}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-foreground"
          >
            {src.name}
          </a>
        ) : (
          (src?.name ?? sourceId)
        )}
      </span>
      <span aria-hidden>·</span>
      <Clock className="size-3 shrink-0" aria-hidden />
      <time dateTime={recordedAt}>
        {prefix} {formatDate(recordedAt)}
      </time>
    </p>
  );
}

/** Doctor verification level L0–L4 (Table 2.3, test T4). */
export function VerificationBadge({ level, className }: { level: number; className?: string }) {
  const l = getLevel(level);
  const code = l?.code ?? `L${level}`;
  const label = l?.label ?? "Unknown";
  const tone =
    level >= 4
      ? "bg-verified text-verified-foreground"
      : level >= 2
        ? "bg-secondary text-secondary-foreground"
        : "border border-muted-foreground/30 bg-muted text-muted-foreground";
  return (
    <span
      data-testid="verification-level-badge"
      data-level={code}
      title={l?.description}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone,
        className,
      )}
    >
      {level >= 3 ? (
        <BadgeCheck className="size-3.5" aria-hidden />
      ) : level === 0 ? (
        <ShieldAlert className="size-3.5" aria-hidden />
      ) : (
        <ShieldCheck className="size-3.5" aria-hidden />
      )}
      {code} · {label}
    </span>
  );
}

export function FacilityVerified({
  verified,
  accreditation,
}: {
  verified: boolean;
  accreditation: string;
}) {
  return verified ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-verified px-2 py-0.5 text-xs font-semibold text-verified-foreground">
      <BadgeCheck className="size-3.5" aria-hidden /> Verified listing
    </span>
  ) : (
    <span
      title={accreditation}
      className="inline-flex items-center gap-1 rounded-full border border-muted-foreground/30 bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
    >
      <ShieldAlert className="size-3.5" aria-hidden /> Not yet verified
    </span>
  );
}

export function EvidenceLabel({
  labelId,
  note,
  className,
}: {
  labelId: string;
  note?: string;
  className?: string;
}) {
  const ev = getEvidence(labelId);
  return (
    <div
      data-testid="evidence-label"
      title={ev?.description}
      className={cn(
        "flex items-start gap-2 rounded-lg border border-evidence-foreground/20 bg-evidence px-3 py-2 text-sm text-evidence-foreground",
        className,
      )}
    >
      <Leaf className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="block text-[10px] font-bold uppercase tracking-wider">Evidence label</span>
        <strong>{ev?.label ?? labelId}</strong>
        {note ? <span className="text-evidence-foreground/80"> · {note}</span> : null}
      </span>
    </div>
  );
}

const BAND_STYLE: Record<CapacityStatus["band"], string> = {
  high: "bg-verified text-verified-foreground",
  medium: "bg-secondary text-secondary-foreground",
  low: "bg-assumption text-assumption-foreground",
  full: "bg-destructive/10 text-destructive",
};
const BAND_LABEL: Record<CapacityStatus["band"], string> = {
  high: "Good availability",
  medium: "Some availability",
  low: "Limited availability",
  full: "No beds this week",
};

/** Capacity band — a coarse band, never a live bed count (report §1.2, Table 1.3). */
export function CapacityBadge({
  capacity,
  detail = false,
}: {
  capacity: CapacityStatus | null;
  detail?: boolean;
}) {
  if (!capacity)
    return <span className="text-xs text-muted-foreground">No capacity update yet</span>;
  return (
    <span
      className="inline-flex flex-col gap-0.5"
      data-testid="capacity-band"
      data-band={capacity.band}
    >
      <span
        className={cn(
          "inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
          capacity.stale
            ? "border border-dashed border-muted-foreground/40 bg-muted text-muted-foreground"
            : BAND_STYLE[capacity.band],
        )}
      >
        <Gauge className="size-3.5" aria-hidden />
        Capacity: {capacity.band} · {BAND_LABEL[capacity.band]}
      </span>
      {detail && (
        <span className="text-[11px] text-muted-foreground">
          {capacity.stale ? "Stale: " : "Updated "}
          {timeAgo(capacity.recordedAt)} via{" "}
          {capacity.channel === "whatsapp" ? "WhatsApp from the hospital" : capacity.channel}
        </span>
      )}
    </span>
  );
}

export function SystemTag({ system }: { system: System }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        system === "allopathy"
          ? "bg-secondary text-secondary-foreground"
          : "bg-evidence text-evidence-foreground",
      )}
    >
      {system === "allopathy" ? "Allopathy" : `AYUSH · ${SYSTEM_LABEL[system]}`}
    </span>
  );
}
