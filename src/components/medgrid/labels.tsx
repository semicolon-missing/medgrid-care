import { BadgeCheck, FlaskConical, Info, Leaf, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatUSD } from "@/data";

/** Required on every fake element: beds, payments, GPS, ER board, quote submission. */
export function SimulatedBadge({ className, label = "Simulated" }: { className?: string; label?: string }) {
  return (
    <span
      data-testid="simulated-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-simulated-foreground/25 bg-simulated-stripes px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-simulated-foreground",
        className,
      )}
    >
      <FlaskConical className="size-3" aria-hidden />
      {label}
    </span>
  );
}

export function AssumptionLabel({ className }: { className?: string }) {
  return (
    <span
      data-testid="assumption-label"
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

/** Every price goes through this component so the "Assumption" label can never be missed. */
export function Price({ usd, size = "md", className }: { usd: number; size?: "md" | "lg"; className?: string }) {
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

export function EvidenceLabel({ text, className }: { text: string; className?: string }) {
  return (
    <div
      data-testid="evidence-label"
      className={cn(
        "flex items-start gap-2 rounded-lg border border-evidence-foreground/20 bg-evidence px-3 py-2 text-sm text-evidence-foreground",
        className,
      )}
    >
      <Leaf className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="font-bold uppercase tracking-wider text-[10px] block">Evidence label</span>
        {text}
      </span>
    </div>
  );
}

export function VerifiedBadge({
  verified,
  level,
  source,
}: {
  verified: boolean;
  level?: string;
  source?: string;
}) {
  if (level) {
    const isL0 = level.toLowerCase().includes("l0") || !verified;
    const isL4 = level.toLowerCase().includes("l4");
    const label = isL0 ? "L0 · Unverified" : isL4 ? "L4 · Institution-attested" : level;
    return (
      <span
        title={source || level}
        data-testid="verification-level-badge"
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
          isL0
            ? "border border-muted-foreground/25 bg-muted text-muted-foreground"
            : "bg-verified text-verified-foreground shadow-sm",
        )}
      >
        {isL0 ? <ShieldAlert className="size-3.5" aria-hidden /> : <BadgeCheck className="size-3.5" aria-hidden />}
        {label}
      </span>
    );
  }
  return verified ? (
    <span
      title={source}
      className="inline-flex items-center gap-1 rounded-full bg-verified px-2 py-0.5 text-xs font-semibold text-verified-foreground"
    >
      <BadgeCheck className="size-3.5" aria-hidden /> Verified
    </span>
  ) : (
    <span
      title={source}
      className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
    >
      <ShieldAlert className="size-3.5" aria-hidden /> Not yet verified
    </span>
  );
}

export function SystemTag({ system }: { system: "allopathy" | "ayurveda" | "homeopathy" }) {
  const label = { allopathy: "Allopathy", ayurveda: "Ayurveda", homeopathy: "Homeopathy" }[system];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        system === "allopathy" ? "bg-secondary text-secondary-foreground" : "bg-evidence text-evidence-foreground",
      )}
    >
      {label}
    </span>
  );
}

export function BedsAvailable({ available, total }: { available: number; total: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold tabular-nums">
        {available} / {total} beds free
      </span>
      <SimulatedBadge />
    </span>
  );
}
