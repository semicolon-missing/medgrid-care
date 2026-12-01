import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2, Circle, FileText, MessageSquare, Share2 } from "lucide-react";
import type { EnquiryView } from "@shared/types";
import { AssumptionLabel, EstimateChip, HowEstimatedTooltip } from "@/components/medgrid/labels";
import { RulesTrace } from "@/components/medgrid/RulesTrace";
import { Card, Notice } from "@/components/medgrid/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatUSD, getFacility, getTreatment } from "@/data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Full view of one enquiry: progress, rules trace, quote letter or missing-records request, share status. */
const STEPS: { key: string; label: string }[] = [
  { key: "consent", label: "Consent recorded" },
  { key: "records", label: "Records complete" },
  { key: "quote", label: "Free quote issued" },
  { key: "tele", label: "Teleconsultation" },
  { key: "doctor", label: "Doctor's decision" },
  { key: "bill", label: "Final bill check" },
];

function progress(e: EnquiryView): Record<string, boolean> {
  return {
    consent: !!e.consent?.granted,
    records: e.status !== "records_requested",
    quote: !!e.quote,
    tele: !!e.teleconsultAt,
    doctor: e.doctorDecision !== "pending",
    bill: e.finalBillUSD != null,
  };
}

export function EnquiryDetail({ e, staffView = false }: { e: EnquiryView; staffView?: boolean }) {
  const t = getTreatment(e.treatmentId);
  const f = e.facilityId ? getFacility(e.facilityId) : undefined;
  const done = progress(e);
  return (
    <div className="space-y-6" data-testid="enquiry-detail">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Reference
            </p>
            <p className="font-mono text-2xl font-semibold" data-testid="enquiry-reference">
              {e.reference}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {e.name} · {e.country} · {t?.name} · quote language {e.language}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Sent {formatDate(e.createdAt, true)}</p>
        </div>
        <ol className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Progress">
          {STEPS.map((s) => (
            <li
              key={s.key}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium",
                done[s.key]
                  ? "border-primary/40 bg-secondary text-secondary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {done[s.key] ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0" aria-hidden />
              )}
              {s.label}
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          {e.status === "records_requested" ? (
            <MissingRecords e={e} />
          ) : e.quote ? (
            <QuoteLetter e={e} />
          ) : null}
          {e.coordinatorNote && (
            <Card>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <MessageSquare className="size-5 text-primary" aria-hidden /> Message from your care
                coordinator
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm">{e.coordinatorNote}</p>
              <p className="mt-2 text-xs text-muted-foreground">— {e.coordinatorName}</p>
            </Card>
          )}
          {(e.teleconsultAt || e.doctorDecision !== "pending" || e.finalBillUSD != null) && (
            <Card>
              <h2 className="font-display text-lg font-semibold">Care journey</h2>
              <dl className="mt-3 grid grid-cols-[160px_1fr] gap-y-2 text-sm">
                {e.teleconsultAt && (
                  <>
                    <dt className="text-muted-foreground">Teleconsultation</dt>
                    <dd>{formatDate(e.teleconsultAt, true)}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Doctor's decision</dt>
                <dd>
                  {e.doctorDecision === "pending"
                    ? "Pending"
                    : e.doctorDecision === "suitable"
                      ? "Treatment confirmed suitable"
                      : "Declined: a second opinion is offered"}
                </dd>
                {e.finalBillUSD != null && e.quote && (
                  <>
                    <dt className="text-muted-foreground">Final bill</dt>
                    <dd>
                      {formatUSD(e.finalBillUSD)} against a quote of {formatUSD(e.quote.amountUSD)}
                    </dd>
                    <dt className="text-muted-foreground">Quote-to-bill variance</dt>
                    <dd data-testid="variance">
                      <strong>
                        {e.variancePct! > 0 ? "+" : ""}
                        {e.variancePct!.toFixed(2)}%
                      </strong>{" "}
                      <span className={e.withinBand ? "text-emerald-700" : "text-destructive"}>
                        ({e.withinBand ? "within" : "outside"} the agreed band)
                      </span>
                    </dd>
                  </>
                )}
              </dl>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="font-display text-lg font-semibold">Rules engine decision</h2>
            <p className="mb-3 text-xs text-muted-foreground">
              Plain-code rules, the same for every patient. No AI.
            </p>
            <RulesTrace steps={e.decision.steps} />
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Share2 className="size-5 text-primary" aria-hidden /> Your records
            </h2>
            <ul className="mt-3 divide-y text-sm" data-testid="records-list">
              {e.records.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 py-2">
                  <span>{r.recordName}</span>
                  <span className="shrink-0 text-right text-xs">
                    {r.status === "missing" ? (
                      <span className="font-semibold text-amber-700">Missing</span>
                    ) : r.sharedAt ? (
                      <span className="text-emerald-700">
                        Shared {formatDate(r.sharedAt, true)}
                        <br />
                        with {getFacility(r.sharedWithFacilityId ?? "")?.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Provided, not shared yet</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {e.consent && (
              <p className="mt-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                <strong className="text-foreground">Consent on file</strong> since{" "}
                {formatDate(e.consent.grantedAt, true)}: “{e.consent.statement}”
              </p>
            )}
          </Card>
          {e.quote && f && (
            <Card>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <FileText className="size-5 text-primary" aria-hidden /> Case synopsis
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                A one-page summary for {f.name}, prepared from your consented records before you
                arrive.
              </p>
              <Link
                to="/synopsis"
                search={{ ref: e.reference, ...(staffView ? { as: "staff" as const } : {}) }}
                className={cn(buttonVariants({ variant: "outline" }), "mt-3")}
                data-testid="open-synopsis"
              >
                {e.synopsisId ? "View synopsis" : "Prepare synopsis"}
              </Link>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function QuoteLetter({ e }: { e: EnquiryView }) {
  const q = e.quote!;
  return (
    <Card className="border-primary/40" data-testid="quote-success">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-verified px-2.5 py-0.5 text-xs font-semibold text-verified-foreground">
          <CheckCircle2 className="size-3.5" aria-hidden /> Free quote issued · {q.language}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <EstimateChip />
          <AssumptionLabel />
        </div>
      </div>
      <div
        dir={q.dir}
        lang={langCode(q.language)}
        className="mt-4 space-y-2"
        data-testid="quote-letter"
      >
        <h2 className="font-display text-2xl font-semibold">{q.title}</h2>
        {q.lines.map((l, i) => (
          <p
            key={i}
            className={cn("text-sm leading-relaxed", i === 3 && "text-base font-semibold")}
          >
            {l}
          </p>
        ))}
      </div>
      {q.prediction && (
        <div
          className="mt-4 rounded-lg border bg-muted/30 p-3 text-xs space-y-1"
          data-testid="quote-prediction-box"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              Prediction Engine {q.prediction.label}: {formatUSD(q.prediction.estimate_usd)} (band{" "}
              {formatUSD(q.prediction.band_low_usd)}–{formatUSD(q.prediction.band_high_usd)})
            </span>
            <span className="text-muted-foreground">
              Turnaround: ~{q.prediction.estimated_turnaround_hours} h
            </span>
          </div>
          <p className="text-muted-foreground">{q.prediction.disclaimer}</p>
          <HowEstimatedTooltip modelVersion={q.prediction.model_version} />
        </div>
      )}
      <p className="mt-4 border-t pt-3 text-[11px] text-muted-foreground">
        Issued {formatDate(q.issuedAt, true)}. Quotes use fixed templates in your language.
        Treatment and hospital names stay in English.
      </p>
    </Card>
  );
}

function MissingRecords({ e }: { e: EnquiryView }) {
  const qc = useQueryClient();
  const missing = e.records.filter((r) => r.status === "missing");
  const [ticked, setTicked] = useState<string[]>([]);
  const m = useMutation({
    mutationFn: () => api.addRecords(e.reference, ticked),
    onSuccess: (view) => {
      qc.setQueryData(["enquiry", e.reference], view);
      setTicked([]);
    },
  });
  const dir = e.language === "Arabic" ? "rtl" : "ltr";
  return (
    <Card className="border-amber-300 bg-amber-50/60" data-testid="missing-files">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
        Missing files requested
      </p>
      <p dir={dir} lang={langCode(e.language)} className="mt-2 font-display text-lg font-semibold">
        {e.missingMessage}
      </p>
      <ul className="mt-3 space-y-1.5">
        {missing.map((r) => (
          <li key={r.id}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-primary"
                checked={ticked.includes(r.recordName)}
                onChange={(ev) =>
                  setTicked((t) =>
                    ev.target.checked ? [...t, r.recordName] : t.filter((x) => x !== r.recordName),
                  )
                }
              />
              {r.recordName}
            </label>
          </li>
        ))}
      </ul>
      {m.isError && (
        <Notice tone="error" className="mt-3">
          {(m.error as Error).message}
        </Notice>
      )}
      <Button
        className="mt-4"
        disabled={!ticked.length || m.isPending}
        onClick={() => m.mutate()}
        data-testid="send-records"
      >
        {m.isPending
          ? "Sending…"
          : `Send ${ticked.length || ""} record${ticked.length === 1 ? "" : "s"}`}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        No quote is issued and nothing is shared with a hospital until every required record is in.
      </p>
    </Card>
  );
}

function langCode(l: string) {
  return (
    (
      {
        English: "en",
        Hindi: "hi",
        French: "fr",
        Arabic: "ar",
        Russian: "ru",
        Swahili: "sw",
        Bengali: "bn",
      } as Record<string, string>
    )[l] ?? "en"
  );
}
