import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FileCheck2, ShieldCheck, ShieldX } from "lucide-react";
import type { InquiryDecision } from "@shared/types";
import {
  AssumptionLabel,
  EstimateChip,
  HowEstimatedTooltip,
  Price,
} from "@/components/medgrid/labels";
import { Card, Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { RulesTrace } from "@/components/medgrid/RulesTrace";
import {
  data,
  facilityOfProgram,
  formatUSD,
  getFacility,
  getPackage,
  getProgram,
  getTreatment,
  packagesForTreatment,
  predictionFacilityParams,
  programsForTreatment,
} from "@/data";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

type Search = { treatment?: string | undefined; package?: string | undefined };

export const Route = createFileRoute("/quote")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    treatment: typeof s["treatment"] === "string" ? s["treatment"] : undefined,
    package: typeof s["package"] === "string" ? s["package"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Free quote | MedGrid" }] }),
  component: QuotePage,
});

type Errors = Partial<Record<string, string>>;

function QuotePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const session = useSession();
  const [form, setForm] = useState({
    name: "",
    email: "",
    country: "",
    language: "",
    treatmentId: search.treatment && getTreatment(search.treatment) ? search.treatment : "",
    packageId:
      search.package && (getPackage(search.package) || getProgram(search.package))
        ? search.package
        : "",
    arrivalCode: data.meta.arrivalPoints[0]!.code,
    roomType: "semi-private" as "general" | "semi-private" | "private" | "deluxe",
    complexityBand: "medium" as "low" | "medium" | "high",
    grade: "standard" as "standard" | "premium",
    message: "",
  });
  const [records, setRecords] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [blocked, setBlocked] = useState<InquiryDecision | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (session.role === "patient") {
      const p = session.patient;
      setForm((f) => ({
        ...f,
        name: f.name || p.name,
        email: f.email || p.email,
        country: f.country || (data.meta.countries.includes(p.country) ? p.country : ""),
        language: f.language || (data.meta.languages.includes(p.language) ? p.language : ""),
      }));
    }
  }, [session]);

  const treatment = form.treatmentId ? getTreatment(form.treatmentId) : undefined;
  const isAllopathy = treatment?.system === "allopathy";
  const options = !treatment
    ? []
    : isAllopathy
      ? packagesForTreatment(treatment.id)
      : programsForTreatment(treatment.id);
  const pkg = form.packageId ? getPackage(form.packageId) : undefined;
  const prog = form.packageId ? getProgram(form.packageId) : undefined;
  const selectedProvider = pkg
    ? getFacility(pkg.facilityId)
    : prog
      ? facilityOfProgram(prog.id)
      : undefined;

  const facilityParams = predictionFacilityParams(selectedProvider);
  const stayDays = pkg?.stayDays ?? prog?.days ?? treatment?.typicalDays ?? 5;
  const recordsComplete = treatment
    ? treatment.requiredRecords.every((r) => records.includes(r))
      ? 1
      : 0
    : 1;

  const estimateQuery = useQuery({
    queryKey: [
      "predict-estimate",
      treatment?.id,
      facilityParams.city,
      facilityParams.hospital_tier,
      facilityParams.accreditation,
      form.roomType,
      stayDays,
      form.complexityBand,
      form.grade,
      recordsComplete,
      form.language,
    ],
    enabled: !!treatment,
    queryFn: () =>
      api.predictEstimate({
        treatment: treatment!.id,
        system: treatment!.system,
        city: facilityParams.city,
        hospital_tier: facilityParams.hospital_tier,
        accreditation: facilityParams.accreditation,
        room_type: form.roomType,
        planned_stay_days: stayDays,
        complexity_band: form.complexityBand,
        grade: form.grade,
        records_complete: recordsComplete,
        patient_language: form.language || "English",
      }),
  });

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v, ...(k === "treatmentId" ? { packageId: "" } : {}) }));
    if (k === "treatmentId") setRecords([]);
    setBlocked(null);
  };

  function prefill() {
    const p = data.meta.demo.quotePrefill;
    const t = getTreatment(p.treatmentId)!;
    setForm({
      name: p.name,
      email: "",
      country: p.country,
      language: p.language,
      treatmentId: p.treatmentId,
      packageId: p.packageId ?? "",
      arrivalCode: p.arrivalCode,
      roomType: "semi-private",
      complexityBand: "medium",
      grade: "standard",
      message: p.message ?? "",
    });
    setRecords([...t.requiredRecords]);
    setConsent(true);
    setErrors({});
    setBlocked(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setSubmitError(null);
    setBlocked(null);
    setSubmitting(true);
    try {
      const view = await api.createEnquiry({
        ...form,
        email: form.email || undefined,
        packageId: form.packageId || null,
        message: form.message || null,
        consentGiven: consent,
        recordsProvided: records,
      });
      navigate({ to: "/quote-status", search: { id: view.reference } });
    } catch (err) {
      if (err instanceof ApiError && err.body["decision"]) {
        setBlocked(err.body["decision"] as InquiryDecision);
      } else if (err instanceof ApiError && err.body["fields"]) {
        setErrors(err.body["fields"] as Errors);
      } else {
        setSubmitError(err instanceof Error ? err.message : "Could not send the request.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const err = (k: string) =>
    errors[k] ? (
      <p className="mt-1 text-sm text-destructive" role="alert">
        {errors[k]}
      </p>
    ) : null;

  return (
    <PageShell>
      <PageTitle
        eyebrow="Quotes"
        title="Get a free quote in your language"
        intro="No payment and no obligation. Consent comes before any record is shared."
      >
        <Link
          to="/quote-status"
          className="text-sm font-semibold text-primary underline underline-offset-4"
        >
          Already sent one? Track it
        </Link>
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <form onSubmit={submit} noValidate className="grid gap-5" data-testid="quote-form">
            <fieldset className="grid gap-4">
              <legend className="mb-1 font-display text-lg font-semibold">1. About you</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="q-name" className="mb-1 block text-sm font-medium">
                    Your name
                  </label>
                  <input
                    id="q-name"
                    className={fieldClass}
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                  {err("name")}
                </div>
                <div>
                  <label htmlFor="q-email" className="mb-1 block text-sm font-medium">
                    Email (optional)
                  </label>
                  <input
                    id="q-email"
                    type="email"
                    className={fieldClass}
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                  />
                  {err("email")}
                </div>
                <div>
                  <label htmlFor="q-country" className="mb-1 block text-sm font-medium">
                    Country
                  </label>
                  <select
                    id="q-country"
                    className={fieldClass}
                    value={form.country}
                    onChange={(e) => set("country", e.target.value)}
                  >
                    <option value="">Choose…</option>
                    {data.meta.countries.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  {err("country")}
                </div>
                <div>
                  <label htmlFor="q-language" className="mb-1 block text-sm font-medium">
                    Quote language
                  </label>
                  <select
                    id="q-language"
                    className={fieldClass}
                    value={form.language}
                    onChange={(e) => set("language", e.target.value)}
                  >
                    <option value="">Choose…</option>
                    {data.meta.languages.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                  {err("language")}
                </div>
              </div>
            </fieldset>

            <fieldset className="grid gap-4">
              <legend className="mb-1 font-display text-lg font-semibold">2. Treatment</legend>
              <div>
                <label htmlFor="q-treatment" className="mb-1 block text-sm font-medium">
                  Treatment or programme
                </label>
                <select
                  id="q-treatment"
                  className={fieldClass}
                  value={form.treatmentId}
                  onChange={(e) => set("treatmentId", e.target.value)}
                >
                  <option value="">Choose…</option>
                  <optgroup label="Allopathy">
                    {data.treatments
                      .filter((t) => t.system === "allopathy")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="AYUSH">
                    {data.treatments
                      .filter((t) => t.system !== "allopathy")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </optgroup>
                </select>
                {err("treatmentId")}
              </div>
              {options.length > 0 && (
                <div>
                  <label htmlFor="q-package" className="mb-1 block text-sm font-medium">
                    {isAllopathy ? "Hospital package" : "Programme"}
                  </label>
                  <select
                    id="q-package"
                    className={fieldClass}
                    value={form.packageId}
                    onChange={(e) => set("packageId", e.target.value)}
                  >
                    <option value="">
                      {isAllopathy ? "Match me: route to the top-scored hospital" : "Any programme"}
                    </option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {"facilityId" in p
                          ? getFacility(p.facilityId)?.name
                          : (p as { name: string }).name}{" "}
                        · {formatUSD(p.priceUSD)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="q-arrival" className="mb-1 block text-sm font-medium">
                    Arrival airport
                  </label>
                  <select
                    id="q-arrival"
                    className={fieldClass}
                    value={form.arrivalCode}
                    onChange={(e) => set("arrivalCode", e.target.value)}
                  >
                    {data.meta.arrivalPoints.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="q-room" className="mb-1 block text-sm font-medium">
                    Room preference
                  </label>
                  <select
                    id="q-room"
                    className={fieldClass}
                    value={form.roomType}
                    onChange={(e) => set("roomType", e.target.value)}
                  >
                    <option value="general">General ward</option>
                    <option value="semi-private">Semi-private</option>
                    <option value="private">Private</option>
                    <option value="deluxe">Deluxe</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="q-complexity" className="mb-1 block text-sm font-medium">
                    Pre-assessment complexity band
                  </label>
                  <select
                    id="q-complexity"
                    className={fieldClass}
                    value={form.complexityBand}
                    onChange={(e) => set("complexityBand", e.target.value)}
                  >
                    <option value="low">Low (routine case)</option>
                    <option value="medium">Medium (standard)</option>
                    <option value="high">High (extended care)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Coarse administrative band — not a diagnosis.
                  </p>
                </div>
                <div>
                  <label htmlFor="q-grade" className="mb-1 block text-sm font-medium">
                    Implant / consumable grade
                  </label>
                  <select
                    id="q-grade"
                    className={fieldClass}
                    value={form.grade}
                    onChange={(e) => set("grade", e.target.value)}
                  >
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="q-message" className="mb-1 block text-sm font-medium">
                  Anything the hospital should know? (optional)
                </label>
                <textarea
                  id="q-message"
                  rows={3}
                  maxLength={1000}
                  className={`${fieldClass} h-auto py-2`}
                  value={form.message}
                  onChange={(e) => set("message", e.target.value)}
                />
              </div>
            </fieldset>

            <fieldset className="grid gap-3 rounded-xl border bg-muted/30 p-4">
              <legend className="px-1 font-display text-lg font-semibold">
                3. Records and consent
              </legend>
              {treatment ? (
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <FileCheck2 className="size-4 text-primary" aria-hidden /> Tick the records you
                    have ready to share
                  </p>
                  <ul className="mt-2 grid gap-1.5" data-testid="records-checklist">
                    {treatment.requiredRecords.map((r) => (
                      <li key={r}>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="mt-0.5 size-4 accent-primary"
                            checked={records.includes(r)}
                            onChange={(e) => {
                              setRecords((rs) =>
                                e.target.checked ? [...rs, r] : rs.filter((x) => x !== r),
                              );
                              setBlocked(null);
                            }}
                          />
                          {r}
                        </label>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Prototype: only the record names are stored, not the files. If something is
                    missing, MedGrid asks for it before a quote is issued.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Choose a treatment to see which records are needed.
                </p>
              )}
              <label className="mt-1 flex cursor-pointer select-none items-start gap-2 rounded-lg border bg-background p-3 text-sm">
                <input
                  type="checkbox"
                  id="q-consent"
                  data-testid="quote-consent"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setBlocked(null);
                  }}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <strong>I consent</strong> to MedGrid sharing the records listed above with the
                  matched hospital or AYUSH centre so it can prepare my quote. I understand every
                  share is logged.
                </span>
              </label>
            </fieldset>

            {blocked && (
              <Notice tone="error" className="space-y-2">
                <p className="flex items-center gap-2 font-semibold" data-testid="consent-blocked">
                  <ShieldX className="size-4" aria-hidden /> No record was shared.
                </p>
                <p>Consent is required before any record is shared. Nothing was stored.</p>
                <RulesTrace steps={blocked.steps} />
              </Notice>
            )}
            {submitError && <Notice tone="error">{submitError}</Notice>}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" data-testid="quote-submit" disabled={submitting}>
                {submitting ? "Sending…" : "Send request"}
              </Button>
              <Button type="button" variant="outline" onClick={prefill} data-testid="quote-prefill">
                Fill demo details
              </Button>
            </div>
          </form>
        </Card>

        <aside className="space-y-4">
          <Card>
            <h2 className="font-display text-lg font-semibold">Your selection</h2>
            {treatment ? (
              <div className="mt-3 space-y-2.5 text-sm">
                <p className="font-medium">{treatment.name}</p>
                {selectedProvider ? (
                  <p className="text-muted-foreground">
                    {selectedProvider.name}, {selectedProvider.city}
                  </p>
                ) : isAllopathy ? (
                  <p className="text-muted-foreground">Hospital: matched by score on submit</p>
                ) : null}
                {(pkg || prog) && (
                  <div>
                    <p className="text-xs text-muted-foreground">Listed package price</p>
                    <Price usd={(pkg ?? prog)!.priceUSD} />
                  </div>
                )}
                {estimateQuery.data && (
                  <div
                    className="rounded-lg border bg-muted/30 p-3 space-y-1.5"
                    data-testid="prediction-preview"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <EstimateChip />
                      <AssumptionLabel />
                    </div>
                    <p className="font-display text-2xl font-semibold tabular-nums">
                      {formatUSD(estimateQuery.data.estimate_usd)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      80% conformal band: {formatUSD(estimateQuery.data.band_low_usd)} –{" "}
                      {formatUSD(estimateQuery.data.band_high_usd)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Est. quote turnaround: ~{estimateQuery.data.estimated_turnaround_hours} h
                    </p>
                    <HowEstimatedTooltip modelVersion={estimateQuery.data.model_version} />
                  </div>
                )}
                <p className="text-muted-foreground">
                  {records.length} of {treatment.requiredRecords.length} records ticked
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Pick a treatment to see the estimated cost and band here.
              </p>
            )}
          </Card>
          <Card className="bg-secondary/40">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <ShieldCheck className="size-5 text-primary" aria-hidden /> What happens next
            </h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>Rule R1: no consent, no sharing. Nothing is stored.</li>
              <li>Rule R2: if records are missing, we ask for them.</li>
              <li>Rule R3: records complete, so a free quote is issued in your language.</li>
              <li>
                A doctor confirms suitability after a teleconsultation. The software never decides
                this.
              </li>
            </ol>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}
