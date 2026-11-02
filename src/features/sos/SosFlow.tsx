import { useEffect, useMemo, useState } from "react";
import { Ambulance, Phone, X, Hospital as HospitalIcon } from "lucide-react";
import { SimulatedBadge } from "@/components/medgrid/labels";
import { cn } from "@/lib/utils";
import { RED_FLAG_CHIPS, evaluateRedFlags } from "./redFlags";
import { rankHospitals } from "./routing";
import { ambulanceStateAt, buildPath, pickAmbulance } from "./ambulance";
import { SimMap } from "./SimMap";
import type { ErCard, RedFlagId, SosFlowProps } from "./types";

/**
 * WORKING STUB by Person 6. Person 3 replaces this file (keep the export name and props).
 * Tap SOS -> ER card shows immediately, no manual steps. Symptoms are optional extras.
 */
const RIDE_SECONDS = 24;

export function SosFlow({
  hospitals,
  ambulances,
  emergency,
  patientLocation,
  patient,
  seed,
  demo,
  onCancel,
}: SosFlowProps) {
  const [chips, setChips] = useState<RedFlagId[]>([]);
  const [freeText, setFreeText] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedAt, setGeneratedAt] = useState<string>("");

  const chipLabels = RED_FLAG_CHIPS.filter((c) => chips.includes(c.flag)).map((c) => c.label);
  const redFlags = useMemo(
    () => evaluateRedFlags([...chipLabels, freeText].filter(Boolean)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chips, freeText],
  );
  const ranking = useMemo(
    () => rankHospitals(hospitals, patientLocation, redFlags.flags),
    [hospitals, patientLocation, redFlags.flags],
  );
  const best = ranking[0];
  const bestHospital = hospitals.find((h) => h.id === best?.hospitalId);

  const record = useMemo(
    () => (best ? pickAmbulance(ambulances, best.hospitalId, patientLocation) : undefined),
    // Dispatch once: keep the first ambulance even if the ranking changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ambulances, patientLocation],
  );
  const path = useMemo(
    () => (record ? buildPath(record, patientLocation, seed) : []),
    [record, patientLocation, seed],
  );
  const ambulance = record ? ambulanceStateAt(record, path, progress, best?.etaMinutes ?? 8) : undefined;

  useEffect(() => {
    setGeneratedAt(new Date().toISOString());
    const start = performance.now();
    const id = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / (RIDE_SECONDS * 1000));
      setProgress(p);
      if (p >= 1) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const erCard: ErCard | undefined = bestHospital
    ? {
        hospitalId: bestHospital.id,
        hospitalName: bestHospital.name,
        patientLabel: patient.label,
        language: patient.language,
        symptomsReported: [...chipLabels, ...(freeText ? [freeText] : [])],
        redFlags,
        generatedAt,
        simulated: true,
      }
    : undefined;

  const nearby = hospitals.filter((h) => ranking.slice(0, 4).some((r) => r.hospitalId === h.id));

  return (
    <div className="pb-28">
      {/* Always-visible emergency number */}
      <div className="sticky top-14 z-30 border-b bg-sos text-sos-foreground md:top-14">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
          <a
            href={`tel:${emergency.number}`}
            data-testid="emergency-number"
            className="inline-flex items-center gap-2 rounded-full bg-sos-foreground px-4 py-2 text-base font-extrabold text-sos"
          >
            <Phone className="size-4" aria-hidden /> Call {emergency.number}
          </a>
          <span className="text-xs leading-tight opacity-90">
            {emergency.label}. Ambulance: {emergency.ambulanceNumber}. Calling is real; everything below is a
            demo.
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">SOS</h1>
          <SimulatedBadge label="Simulated SOS flow" />
          {demo && <SimulatedBadge label="Demo seed" />}
        </div>

        {/* Best-fit ER */}
        {best && bestHospital ? (
          <section className="rounded-xl border bg-card p-4 shadow-card" data-testid="best-er">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Best-fit ER</p>
              <SimulatedBadge label="Simulated ER board" />
            </div>
            <div className="mt-2 flex items-start gap-3">
              <HospitalIcon className="mt-1 size-5 text-primary" aria-hidden />
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold">{bestHospital.name}</p>
                <p className="text-sm text-muted-foreground">{best.reason}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Fit score {best.score}/100 · from plain rules, not AI
                </p>
              </div>
            </div>
          </section>
        ) : (
          <p className="rounded-xl border bg-card p-4">No ER available in the data. Call {emergency.number}.</p>
        )}

        <SimMap hospitals={nearby} patient={patientLocation} ambulance={ambulance} bestHospitalId={best?.hospitalId} />

        {ambulance && (
          <section className="flex items-center gap-3 rounded-xl border bg-card p-4" data-testid="ambulance-status">
            <Ambulance className="size-6 text-sos" aria-hidden />
            <div className="flex-1">
              <p className="font-semibold">
                {ambulance.status === "arrived" ? "Ambulance arrived" : `Ambulance ${ambulance.vehicleId} on the way`}
              </p>
              <p className="text-sm text-muted-foreground">
                ETA {ambulance.etaMinutes} min · {Math.round(ambulance.progress * 100)}% of route
              </p>
            </div>
            <SimulatedBadge label="Simulated GPS" />
          </section>
        )}

        {/* ER card */}
        {erCard && (
          <section className="rounded-xl border-2 border-dashed border-primary/40 bg-card p-4" data-testid="er-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">ER card</h2>
              <SimulatedBadge />
            </div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Patient</dt>
              <dd>{erCard.patientLabel}</dd>
              <dt className="text-muted-foreground">Language</dt>
              <dd>{erCard.language}</dd>
              <dt className="text-muted-foreground">Location</dt>
              <dd>{patientLocation.label}</dd>
              <dt className="text-muted-foreground">Sent to</dt>
              <dd>{erCard.hospitalName}</dd>
              <dt className="text-muted-foreground">Reported</dt>
              <dd>{erCard.symptomsReported.length ? erCard.symptomsReported.join("; ") : "Nothing reported yet"}</dd>
              <dt className="text-muted-foreground">Red flags</dt>
              <dd data-testid="red-flags">
                {erCard.redFlags.isRedFlag ? erCard.redFlags.matches.map((m) => m.label).join(", ") : "None matched"}
              </dd>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              Red flags come from fixed rules on what the patient reported. This card is not a diagnosis.
            </p>
          </section>
        )}

        {/* Optional symptom intake */}
        <section className="rounded-xl border bg-card p-4">
          <p className="text-sm font-semibold">Optional: tap anything that applies</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {RED_FLAG_CHIPS.map((c) => {
              const on = chips.includes(c.flag);
              return (
                <button
                  key={c.flag}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChips((s) => (on ? s.filter((x) => x !== c.flag) : [...s, c.flag]))}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-medium",
                    on ? "border-sos bg-sos text-sos-foreground" : "bg-background hover:bg-muted",
                  )}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <label className="mt-3 block text-sm">
            <span className="text-muted-foreground">Or describe it in a few words</span>
            <input
              value={freeText}
              onChange={(e) => setFreeText(e.target.value.slice(0, 200))}
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
              placeholder="e.g. short of breath"
            />
          </label>
        </section>
      </div>

      {/* Cancel bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-ink text-ink-foreground" data-testid="cancel-bar">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <p className="flex-1 text-sm">
            {confirmCancel ? "Cancel the SOS? The simulated ambulance will be recalled." : "SOS active (simulated)"}
          </p>
          {confirmCancel && (
            <button type="button" onClick={() => setConfirmCancel(false)} className="rounded-full px-3 py-2 text-sm underline">
              Keep SOS
            </button>
          )}
          <button
            type="button"
            onClick={() => (confirmCancel ? onCancel() : setConfirmCancel(true))}
            className="inline-flex items-center gap-1 rounded-full border border-ink-foreground/40 px-4 py-2 text-sm font-semibold"
          >
            <X className="size-4" aria-hidden /> {confirmCancel ? "Yes, cancel" : "Cancel SOS"}
          </button>
        </div>
      </div>
    </div>
  );
}
