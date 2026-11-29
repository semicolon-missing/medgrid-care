import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, FileText, Building2, Printer, CheckCircle2, User, LogIn } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { PageShell, PageTitle } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { getHospital, getTreatment } from "@/data";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export const Route = createFileRoute("/synopsis")({
  head: () => ({
    meta: [
      { title: "Case Synopsis | MedGrid" },
      {
        name: "description",
        content: "One-page case summary for the receiving hospital prepared strictly from consented records.",
      },
      { property: "og:title", content: "Case Synopsis | MedGrid" },
      {
        property: "og:description",
        content: "One-page case summary for the receiving hospital with audit trail verification.",
      },
    ],
  }),
  errorComponent: RouteError,
  component: SynopsisPage,
});

interface PatientInfo {
  name: string;
  email?: string;
  country: string;
  language: string;
}

function SynopsisPage() {
  const [patient, setPatient] = useState<PatientInfo | null>(null);
  const [treatmentId] = useState("trt_02");
  const [hospitalId] = useState("fac_01");
  const [consented] = useState(true);
  const [shareTime, setShareTime] = useState<string>("2026-11-29T18:00:00Z");
  const [synopsisRef, setSynopsisRef] = useState("SYN-2026-8819");
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [notes] = useState(
    "Patient traveling for scheduled procedure. Pre-op bloodwork and diagnostic MRI attached. Ground-floor recovery room requested.",
  );

  useEffect(() => {
    const cached = localStorage.getItem("medgrid_patient");
    if (cached) {
      try {
        const p = JSON.parse(cached) as Partial<PatientInfo>;
        setPatient({
          name: p.name || "Registered Patient",
          email: p.email,
          country: p.country || "Not specified",
          language: p.language || "English",
        });
      } catch {
        // ignore parse error
      }
    }
    const token = localStorage.getItem("medgrid_token");
    if (token) {
      fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const p = res?.patient ?? res;
          if (p?.name) {
            setPatient({
              name: p.name,
              email: p.email,
              country: p.country || "Not specified",
              language: p.language || "English",
            });
          }
        })
        .catch(() => {});
    }
  }, []);

  const treatment = getTreatment(treatmentId);
  const hospital = getHospital(hospitalId);

  const consentedFiles = [
    { name: "Pre-admission Diagnostic MRI (Bilateral Knee).pdf", size: "8.4 MB", verified: true },
    { name: "Cardiopulmonary Fitness & Blood Panel.pdf", size: "2.1 MB", verified: true },
    { name: "Primary Care Attending Referral Summary.pdf", size: "1.2 MB", verified: true },
  ];

  async function refreshSynopsis() {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE}/synopsis/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: patient?.name ?? "Guest Patient",
          country: patient?.country ?? "Not specified",
          treatmentId,
          hospitalId,
          consentedRecords: consentedFiles.map((f) => f.name),
          clinicalNotes: notes,
          consentGiven: consented,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setSynopsisRef(json.synopsisId || `SYN-${Math.floor(100000 + Math.random() * 900000)}`);
      setShareTime(json.timestamp || new Date().toISOString());
      setStatusMsg("Synopsis generated and logged to audit trail.");
    } catch {
      setSynopsisRef(`SYN-${Math.floor(100000 + Math.random() * 900000)}`);
      setShareTime(new Date().toISOString());
      setStatusMsg("Generated local preview synopsis (API offline).");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <PageShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle
          eyebrow="Synopsis Module"
          title="One-page hospital case summary"
          intro="Prepared strictly from consented records before patient arrival."
        />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
            <Printer className="size-4" /> Print summary
          </Button>
          <Button size="sm" onClick={refreshSynopsis} disabled={generating} className="gap-1.5">
            {generating ? "Generating…" : "Generate new synopsis"}
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {statusMsg}
        </div>
      )}

      {!patient && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>Sign in to your patient account to populate this synopsis with your own profile details.</span>
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary underline underline-offset-4">
            <LogIn className="size-4" /> Sign in
          </Link>
        </div>
      )}

      {/* One Page Document Container */}
      <div className="mt-6 rounded-xl border bg-card p-6 shadow-sm print:m-0 print:border-none print:p-0 print:shadow-none" data-testid="synopsis-document">
        {/* Document Header */}
        <div className="flex flex-wrap items-start justify-between border-b pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded bg-primary text-xs font-bold text-primary-foreground">
                MG
              </span>
              <span className="font-display text-lg font-bold">MedGrid Clinical Transmission</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Reference: <strong className="text-foreground">{synopsisRef}</strong> · Transmission Time:{" "}
              <span className="tabular-nums">{new Date(shareTime).toLocaleString()}</span>
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-full bg-verified px-2.5 py-0.5 text-xs font-semibold text-verified-foreground">
              <ShieldCheck className="size-3.5" /> Consented & Audit Logged
            </span>
            <p className="mt-1 text-xs text-muted-foreground">Logged to SQLite `consent_audit_log`</p>
          </div>
        </div>

        {/* Section 1: Parties */}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-4">
            <div className="flex items-center gap-2 font-medium text-sm text-foreground">
              <User className="size-4 text-primary" /> Patient Details
            </div>
            <dl className="mt-3 grid grid-cols-[100px_1fr] gap-1.5 text-sm">
              <dt className="text-muted-foreground">Full Name:</dt>
              <dd className="font-semibold">{patient ? patient.name : "Not signed in"}</dd>
              {patient?.email && (
                <>
                  <dt className="text-muted-foreground">Email:</dt>
                  <dd className="truncate">{patient.email}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Country:</dt>
              <dd>{patient ? patient.country : "—"}</dd>
              <dt className="text-muted-foreground">Language:</dt>
              <dd>{patient ? patient.language : "—"}</dd>
              <dt className="text-muted-foreground">Consent:</dt>
              <dd className="text-verified font-medium">Verified prior to transmission</dd>
            </dl>
          </div>

          <div className="rounded-lg border bg-muted/20 p-4">
            <div className="flex items-center gap-2 font-medium text-sm text-foreground">
              <Building2 className="size-4 text-primary" /> Receiving Provider
            </div>
            <dl className="mt-3 grid grid-cols-[100px_1fr] gap-1.5 text-sm">
              <dt className="text-muted-foreground">Hospital:</dt>
              <dd className="font-semibold">{hospital?.name ?? "Apollo Hospital"}</dd>
              <dt className="text-muted-foreground">City:</dt>
              <dd>{hospital?.city ?? "New Delhi"}</dd>
              <dt className="text-muted-foreground">Accreditation:</dt>
              <dd>{hospital?.accreditation ?? "JCI & NABH"}</dd>
              <dt className="text-muted-foreground">Capacity:</dt>
              <dd className="text-primary font-medium">{hospital?.bedsTotal ?? 600} inpatient beds</dd>
            </dl>
          </div>
        </div>

        {/* Section 2: Clinical Procedure & Care Plan */}
        <div className="mt-6 rounded-lg border p-4">
          <div className="flex items-center justify-between border-b pb-2">
            <h3 className="font-display font-semibold text-base">Intended Procedure & System</h3>
            <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
              System: {treatment?.system ?? "Allopathy"}
            </span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <p className="text-sm font-semibold">{treatment?.name ?? "Total Knee Replacement"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{treatment?.description}</p>
            </div>
            <div className="rounded bg-muted/40 p-2.5 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">Clinical Rules Safeguard:</strong> All matching rules are plain-code and deterministic. Artificial intelligence never diagnoses or takes clinical decisions.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Consented Records Attached */}
        <div className="mt-6">
          <h3 className="font-display font-semibold text-base flex items-center gap-2">
            <FileText className="size-4 text-primary" /> Consented Diagnostic Records
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Key safeguard: No file or record is transmitted without confirmed prior consent.
          </p>
          <ul className="mt-3 divide-y rounded-lg border">
            {consentedFiles.map((file, i) => (
              <li key={i} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-verified" />
                  <span className="font-medium">{file.name}</span>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">{file.size}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Section 4: Clinical Readiness & Coordinator Notes */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Pre-Arrival Readiness</h4>
            <ul className="mt-2 space-y-1.5 text-xs">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-verified" /> Medical visa invitation letter sent
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-verified" /> Airport transfer coordinated with driver
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-verified" /> Language interpreter assigned ({patient?.language ?? "English"})
              </li>
            </ul>
          </div>
          <div className="rounded-lg border p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Clinical Coordinator Notes</h4>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{notes}</p>
          </div>
        </div>

        {/* Footer Audit Notice */}
        <div className="mt-6 border-t pt-3 flex flex-wrap items-center justify-between text-[11px] text-muted-foreground gap-2">
          <p>MedGrid Care Synopsis · Generated strictly from consented records · Single API transmission</p>
          <p>
            Audit Log ID: <span className="tabular-nums font-mono">AUD-{synopsisRef}-TX</span>
          </p>
        </div>
      </div>
    </PageShell>
  );
}
