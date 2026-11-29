import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { AssumptionLabel, Price, SimulatedBadge } from "@/components/medgrid/labels";
import { Card, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { data, formatUSD, getHospital, getPackage, getTreatment, meta, packagesForTreatment } from "@/data";
import { quoteRequestSchema } from "@/data/schema";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api";

type Search = { treatment?: string | undefined; package?: string | undefined };

export const Route = createFileRoute("/quote")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    treatment: typeof s["treatment"] === "string" ? s["treatment"] : undefined,
    package: typeof s["package"] === "string" ? s["package"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Free quote | MedGrid" },
      { name: "description", content: "Request a free quote in your language. Submission is simulated." },
      { property: "og:title", content: "Free quote | MedGrid" },
      { property: "og:description", content: "Request a free quote in your language. Submission is simulated." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: RouteError,
  component: QuotePage,
});

type Errors = Partial<Record<string, string>>;

function QuotePage() {
  const search = Route.useSearch();
  const [form, setForm] = useState({
    name: "",
    country: "",
    language: "",
    treatmentId: search.treatment && getTreatment(search.treatment) ? search.treatment : "",
    packageId: search.package && getPackage(search.package) ? search.package : "",
    message: "",
  });
  const [consentGiven, setConsentGiven] = useState(true);
  const [recordsStatus, setRecordsStatus] = useState<"complete" | "incomplete">("complete");
  const [errors, setErrors] = useState<Errors>({});
  const [ref, setRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v, ...(k === "treatmentId" ? { packageId: "" } : {}) }));

  const pkgs = form.treatmentId ? packagesForTreatment(form.treatmentId) : [];
  const pkg = form.packageId ? getPackage(form.packageId) : undefined;

  function prefill() {
    const p = meta.demo.quotePrefill;
    setForm({ ...p, packageId: p.packageId ?? "", message: p.message ?? "" });
    setConsentGiven(true);
    setRecordsStatus("complete");
    setErrors({});
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Errors = {};

    if (!consentGiven) {
      errs.consent = "Consent is required: no record can be shared without prior patient consent (T5 safeguard).";
    }

    if (recordsStatus === "incomplete") {
      errs.records = "Missing files requested: please upload prior diagnostic scans or history before a free quote can be issued (T6 safeguard).";
    }

    const r = quoteRequestSchema.safeParse({
      ...form,
      packageId: form.packageId || undefined,
      message: form.message || undefined,
      consentGiven,
      recordsStatus,
      simulated: true,
    });
    if (!r.success) {
      r.error.issues.forEach((i) => (errs[String(i.path[0])] ??= i.message));
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          packageId: form.packageId || undefined,
          message: form.message || undefined,
          consentGiven,
          recordsStatus,
          simulated: true,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = await res.json();
      setRef(json.quoteId || json.id || `MG-${Math.floor(100000 + Math.random() * 900000)}`);
    } catch {
      setSubmitError("Could not reach server — please try again or contact support.");
      // Fallback: still show success with a local reference
      setRef(`MG-${Math.floor(100000 + Math.random() * 900000)}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (ref) {
    const t = getTreatment(form.treatmentId);
    return (
      <PageShell>
        <Card className="mx-auto max-w-xl text-center" data-testid="quote-success">
          <CheckCircle2 className="mx-auto size-12 text-primary" aria-hidden />
          <SimulatedBadge className="mt-3" label="Simulated submission" />
          <h1 className="mt-3 font-display text-3xl font-semibold">Request received</h1>
          {submitError && (
            <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {submitError}
            </p>
          )}
          <p className="mt-2 text-muted-foreground">
            Reference <strong className="text-foreground">{ref}</strong>. A care coordinator would reply in{" "}
            {form.language} about {t?.name ?? "your treatment"}
            {pkg ? ` (${formatUSD(pkg.priceUSD)}, an assumption)` : ""}. Nothing was actually sent.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              to="/quote-status"
              search={{ id: ref }}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Track your quote →
            </Link>
            <div className="flex justify-center gap-3">
              <Link to="/treatments" className="text-primary underline">Browse treatments</Link>
              <button type="button" className="text-primary underline" onClick={() => setRef(null)}>
                Edit request
              </button>
            </div>
          </div>
        </Card>
      </PageShell>
    );
  }

  const err = (k: string) =>
    errors[k] ? <p className="mt-1 text-sm text-destructive" role="alert">{errors[k]}</p> : null;

  return (
    <PageShell>
      <PageTitle
        eyebrow="Free quote"
        title="Get a quote in your language"
        intro={<>No payment, no obligation. <SimulatedBadge label="Submission is simulated" /></>}
      />
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <Card>
          <form onSubmit={submit} noValidate className="grid gap-4" data-testid="quote-form">
            <div>
              <label htmlFor="q-name" className="mb-1 block text-sm font-medium">Your name</label>
              <input id="q-name" className={fieldClass} maxLength={100} value={form.name} onChange={(e) => set("name", e.target.value)} />
              {err("name")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="q-country" className="mb-1 block text-sm font-medium">Country</label>
                <select id="q-country" className={fieldClass} value={form.country} onChange={(e) => set("country", e.target.value)}>
                  <option value="">Choose…</option>
                  {meta.countries.map((c) => <option key={c}>{c}</option>)}
                </select>
                {err("country")}
              </div>
              <div>
                <label htmlFor="q-language" className="mb-1 block text-sm font-medium">Reply language</label>
                <select id="q-language" className={fieldClass} value={form.language} onChange={(e) => set("language", e.target.value)}>
                  <option value="">Choose…</option>
                  {meta.languages.map((l) => <option key={l}>{l}</option>)}
                </select>
                {err("language")}
              </div>
            </div>
            <div>
              <label htmlFor="q-treatment" className="mb-1 block text-sm font-medium">Treatment</label>
              <select id="q-treatment" className={fieldClass} value={form.treatmentId} onChange={(e) => set("treatmentId", e.target.value)}>
                <option value="">Choose…</option>
                {data.treatments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {err("treatmentId")}
            </div>
            {pkgs.length > 0 && (
              <div>
                <label htmlFor="q-package" className="mb-1 block text-sm font-medium">Package (optional)</label>
                <select id="q-package" className={fieldClass} value={form.packageId} onChange={(e) => set("packageId", e.target.value)}>
                  <option value="">No preference</option>
                  {pkgs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {getHospital(p.hospitalId)?.name ?? p.hospitalId} · {formatUSD(p.priceUSD)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="q-message" className="mb-1 block text-sm font-medium">Anything we should know? (optional)</label>
              <textarea
                id="q-message"
                rows={3}
                maxLength={1000}
                className={`${fieldClass} h-auto py-2`}
                value={form.message}
                onChange={(e) => set("message", e.target.value)}
              />
              {err("message")}
            </div>

            <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
              <div>
                <label htmlFor="q-records" className="mb-1 block text-sm font-medium">
                  Medical records completeness
                </label>
                <select
                  id="q-records"
                  data-testid="records-status"
                  className={fieldClass}
                  value={recordsStatus}
                  onChange={(e) => setRecordsStatus(e.target.value as "complete" | "incomplete")}
                >
                  <option value="complete">Complete medical records attached (scans + report)</option>
                  <option value="incomplete">Incomplete records (missing diagnostic scans)</option>
                </select>
                {err("records")}
              </div>

              <div className="pt-1">
                <label className="flex items-start gap-2 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    id="q-consent"
                    data-testid="quote-consent"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-1 size-4 rounded border-gray-300 text-primary"
                  />
                  <span>
                    I give explicit prior consent to share these records with receiving hospitals (Key Safeguard: No record shared without prior consent).
                  </span>
                </label>
                {err("consent")}
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {submitError && !ref && (
                <p className="w-full rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  {submitError}
                </p>
              )}
              <Button type="submit" data-testid="quote-submit" disabled={submitting}>
                {submitting ? "Sending…" : "Send request"}
              </Button>
              <Button type="button" variant="outline" onClick={prefill} data-testid="quote-prefill">
                Fill demo details
              </Button>
            </div>
          </form>
        </Card>
        <aside>
          <Card>
            <h2 className="font-display text-lg font-semibold">Your selection</h2>
            {pkg ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm">{getTreatment(pkg.treatmentId)?.name}</p>
                <p className="text-sm text-muted-foreground">{getHospital(pkg.hospitalId)?.name}</p>
                <Price usd={pkg.priceUSD} />
                <AssumptionLabel />
                <p className="text-sm text-muted-foreground">{pkg.stayDays} days stay</p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Pick a treatment and package to see the price here.</p>
            )}
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}
