import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, CheckCircle2, FileText, Printer, ShieldCheck, User } from "lucide-react";
import type { EnquiryView, Synopsis } from "@shared/types";
import { RulesTrace } from "@/components/medgrid/RulesTrace";
import { Card, Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatUSD, getTreatment, SYSTEM_LABEL } from "@/data";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

type Search = { ref?: string | undefined; id?: string | undefined; as?: "staff" | undefined };

export const Route = createFileRoute("/synopsis")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ref: typeof s["ref"] === "string" && s["ref"] ? s["ref"] : undefined,
    id: typeof s["id"] === "string" && s["id"] ? s["id"] : undefined,
    as: s["as"] === "staff" ? "staff" : undefined,
  }),
  head: () => ({ meta: [{ title: "Case synopsis | MedGrid" }] }),
  component: SynopsisPage,
});

function SynopsisPage() {
  const { ref, id, as } = Route.useSearch();
  return (
    <PageShell>
      <div className="no-print">
        <PageTitle
          eyebrow="Synopsis"
          title="One-page case summary for the receiving hospital"
          intro="Prepared only from records the patient consented to share, and sent before the patient arrives so the hospital can prepare. Creating it and sharing it are both logged."
        />
      </div>
      {id ? (
        <SynopsisView id={id} />
      ) : ref ? (
        <Prepare reference={ref} asStaff={as === "staff"} />
      ) : (
        <Pick />
      )}
    </PageShell>
  );
}

function Pick() {
  const session = useSession();
  const navigate = useNavigate({ from: "/synopsis" });
  const [ref, setRef] = useState("");
  const mine = useQuery({
    queryKey: ["mine"],
    queryFn: api.myEnquiries,
    enabled: session.role === "patient",
  });
  const all = useQuery({
    queryKey: ["admin-enquiries"],
    queryFn: api.admin.enquiries,
    enabled: session.role === "staff",
  });
  const list: EnquiryView[] =
    (session.role === "staff" ? all.data?.enquiries : mine.data?.enquiries) ?? [];
  const ready = list.filter((e) => e.quote);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <h2 className="font-display text-xl font-semibold">Open a case by reference</h2>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (ref.trim()) navigate({ search: { ref: ref.trim().toUpperCase() } });
          }}
        >
          <input
            aria-label="Enquiry reference"
            className={fieldClass}
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="MG-XXXXXX"
          />
          <Button type="submit">Open</Button>
        </form>
        <p className="mt-3 text-sm text-muted-foreground">
          No reference yet?{" "}
          <Link to="/quote" className="font-semibold text-primary underline underline-offset-4">
            Request a free quote
          </Link>{" "}
          first. A synopsis can be prepared once the records are complete and the quote is issued.
        </p>
      </Card>
      <Card>
        <h2 className="font-display text-xl font-semibold">
          {session.role === "staff" ? "Cases ready for a synopsis" : "Your cases"}
        </h2>
        {session.role === "guest" ? (
          <p className="mt-3 text-sm text-muted-foreground">
            <Link to="/login" className="font-semibold text-primary underline underline-offset-4">
              Sign in
            </Link>{" "}
            to see your enquiries here.
          </p>
        ) : ready.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No cases with an issued quote yet.</p>
        ) : (
          <ul className="mt-3 divide-y">
            {ready.map((e) => (
              <li
                key={e.reference}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  <span className="font-mono font-semibold">{e.reference}</span> · {e.name} ·{" "}
                  {getTreatment(e.treatmentId)?.name}
                </span>
                <Link
                  to="/synopsis"
                  search={{
                    ref: e.reference,
                    ...(session.role === "staff" ? { as: "staff" as const } : {}),
                  }}
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Prepare({ reference, asStaff }: { reference: string; asStaff: boolean }) {
  const navigate = useNavigate({ from: "/synopsis" });
  const e = useQuery({ queryKey: ["enquiry", reference], queryFn: () => api.enquiry(reference) });
  const gen = useMutation({
    mutationFn: () => api.generateSynopsis(reference, asStaff ? "staff" : undefined),
    onSuccess: (s) => navigate({ search: { id: s.id } }),
  });
  if (e.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (e.isError) return <Notice tone="error">{(e.error as Error).message}</Notice>;
  const v = e.data!;
  const ready = !!v.quote && v.status !== "records_requested";
  return (
    <Card className="max-w-2xl">
      <p className="font-mono text-lg font-semibold">{v.reference}</p>
      <p className="text-sm text-muted-foreground">
        {v.name} · {getTreatment(v.treatmentId)?.name}
      </p>
      {ready ? (
        <>
          <p className="mt-4 text-sm">
            The synopsis will include {v.records.filter((r) => r.status === "provided").length}{" "}
            consented record(s), the quote and the rules trace. It is sent to the receiving facility
            and both steps are written to the share log.
          </p>
          {v.synopsisId && (
            <p className="mt-2 text-sm">
              A synopsis already exists:{" "}
              <Link
                to="/synopsis"
                search={{ id: v.synopsisId }}
                className="font-semibold text-primary underline"
              >
                {v.synopsisId}
              </Link>
            </p>
          )}
          {gen.isError && (
            <Notice tone="error" className="mt-3">
              {(gen.error as Error).message}
            </Notice>
          )}
          <Button
            className="mt-4"
            onClick={() => gen.mutate()}
            disabled={gen.isPending}
            data-testid="generate-synopsis"
          >
            {gen.isPending
              ? "Preparing…"
              : v.synopsisId
                ? "Prepare an updated synopsis"
                : "Prepare and send synopsis"}
          </Button>
        </>
      ) : (
        <Notice tone="warn" className="mt-4">
          This case is still waiting for records. A synopsis is prepared only from complete,
          consented records.{" "}
          <Link to="/quote-status" search={{ id: v.reference }} className="font-semibold underline">
            Add the missing records
          </Link>
          .
        </Notice>
      )}
    </Card>
  );
}

function SynopsisView({ id }: { id: string }) {
  const s = useQuery({ queryKey: ["synopsis", id], queryFn: () => api.synopsis(id) });
  if (s.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (s.isError) return <Notice tone="error">{(s.error as Error).message}</Notice>;
  return <SynopsisDocument s={s.data!} />;
}

function SynopsisDocument({ s }: { s: Synopsis }) {
  const c = s.content;
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Notice tone="ok" className="flex-1">
          <CheckCircle2 className="mr-1.5 inline size-4" aria-hidden />
          Synopsis {s.id} prepared and sent to {c.facility.name} on {formatDate(s.sharedAt, true)}.
          Both steps are in the share log.
        </Notice>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="size-4" /> Print one page
        </Button>
      </div>
      <article
        className="print-page rounded-xl border bg-card p-6 shadow-card"
        data-testid="synopsis-document"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded bg-primary text-xs font-bold text-primary-foreground">
                MG
              </span>
              <span className="font-display text-lg font-bold">MedGrid case synopsis</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {s.id} · Enquiry {s.enquiryReference} · Sent {formatDate(s.sharedAt, true)} by{" "}
              {s.generatedBy}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-verified px-2.5 py-0.5 text-xs font-semibold text-verified-foreground">
            <ShieldCheck className="size-3.5" aria-hidden /> Consented · share logged
          </span>
        </header>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <section className="rounded-lg border p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <User className="size-4 text-primary" aria-hidden /> Patient
            </h3>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-1 text-sm">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="font-semibold">{c.patient.name}</dd>
              <dt className="text-muted-foreground">Country</dt>
              <dd>{c.patient.country}</dd>
              <dt className="text-muted-foreground">Language</dt>
              <dd>{c.patient.language} (arrange an interpreter if needed)</dd>
              <dt className="text-muted-foreground">Arriving at</dt>
              <dd>{c.arrivalPoint}</dd>
            </dl>
          </section>
          <section className="rounded-lg border p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Building2 className="size-4 text-primary" aria-hidden /> Receiving facility
            </h3>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-1 text-sm">
              <dt className="text-muted-foreground">Facility</dt>
              <dd className="font-semibold">{c.facility.name}</dd>
              <dt className="text-muted-foreground">City</dt>
              <dd>{c.facility.city}</dd>
              <dt className="text-muted-foreground">Accreditation</dt>
              <dd>{c.facility.accreditation}</dd>
            </dl>
          </section>
        </div>

        <section className="mt-4 rounded-lg border p-3">
          <h3 className="text-sm font-semibold">Intended treatment</h3>
          <p className="mt-1 text-sm">
            <strong>{c.treatment.name}</strong> · {SYSTEM_LABEL[c.treatment.system]} · about{" "}
            {c.treatment.typicalDays} days in India
          </p>
          {c.quote && (
            <p className="mt-1 text-sm text-muted-foreground">
              Quoted {formatUSD(c.quote.amountUSD)} (agreed band {formatUSD(c.quote.bandLowUSD)}–
              {formatUSD(c.quote.bandHighUSD)}), {c.quote.stayDays} days. The price is an assumption
              until the hospital confirms it.
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            Doctor's decision: {c.doctorDecision}
            {c.teleconsultAt ? ` · teleconsultation ${formatDate(c.teleconsultAt, true)}` : ""}
          </p>
          {c.patientMessage && (
            <p className="mt-2 rounded bg-muted p-2 text-sm">“{c.patientMessage}”</p>
          )}
        </section>

        <section className="mt-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="size-4 text-primary" aria-hidden /> Consented records
          </h3>
          <ul className="mt-2 divide-y rounded-lg border text-sm">
            {c.consentedRecords.map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-3 px-3 py-1.5">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-700" aria-hidden /> {r.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.sharedAt ? `shared ${formatDate(r.sharedAt, true)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Consent given {formatDate(c.consentGrantedAt, true)}: “{c.consentStatement}”
          </p>
        </section>

        <section className="mt-4 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border p-3">
            <h3 className="text-sm font-semibold">Rules applied</h3>
            <div className="mt-2">
              <RulesTrace steps={c.rulesTrace} />
            </div>
          </div>
          <div className={cn("rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground")}>
            <p className="font-semibold text-foreground">Safeguard</p>
            <p className="mt-1">{c.safeguard}</p>
          </div>
        </section>
      </article>
    </>
  );
}
