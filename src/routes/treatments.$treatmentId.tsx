import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, FileCheck2, Plane, Scale } from "lucide-react";
import type { AyushProgram, RankedHospital, ScoringWeights } from "@shared/types";
import {
  CapacityBadge,
  EstimateChip,
  EvidenceLabel,
  FacilityVerified,
  HowEstimatedTooltip,
  Price,
  SourceStamp,
  SystemTag,
  VerificationBadge,
} from "@/components/medgrid/labels";
import { Card, Notice, PageShell, fieldClass } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  data,
  doctorsForFacility,
  formatUSD,
  getFacility,
  getPackage,
  getPractitioner,
  getTreatment,
  predictionFacilityParams,
  programsForTreatment,
  SYSTEM_LABEL,
} from "@/data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/treatments/$treatmentId")({
  validateSearch: (s: Record<string, unknown>): { arrival?: string | undefined } => ({
    arrival: typeof s["arrival"] === "string" ? s["arrival"] : undefined,
  }),
  loader: ({ params }) => {
    const treatment = getTreatment(params.treatmentId);
    if (!treatment) throw notFound();
    return { treatment };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.treatment.name} in India | MedGrid`
          : "Treatment | MedGrid",
      },
    ],
  }),
  notFoundComponent: () => (
    <PageShell>
      <h1 className="font-display text-3xl font-semibold">Treatment not found</h1>
      <Link to="/treatments" className="mt-4 inline-block text-primary underline">
        Back to treatments
      </Link>
    </PageShell>
  ),
  component: TreatmentDetail,
});

function TreatmentDetail() {
  const { treatment } = Route.useLoaderData();
  return (
    <PageShell>
      <Link to="/treatments" className="text-sm text-muted-foreground hover:text-foreground">
        ← All treatments
      </Link>
      <header className="mb-8 mt-4 max-w-3xl">
        <SystemTag system={treatment.system} />
        <h1
          className="mt-3 font-display text-4xl font-semibold md:text-5xl"
          data-testid="treatment-title"
        >
          {treatment.name}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">{treatment.description}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Plan for about {treatment.typicalDays} days in India.
        </p>
        <SourceStamp
          className="mt-2"
          sourceId={treatment.sourceId}
          recordedAt={treatment.recordedAt}
        />
      </header>
      {treatment.system === "allopathy" ? (
        <RankedPackages treatmentId={treatment.id} />
      ) : (
        <AyushPrograms treatmentId={treatment.id} />
      )}
      <RecordsNeeded records={treatment.requiredRecords} treatmentId={treatment.id} />
    </PageShell>
  );
}

function RankedPackages({ treatmentId }: { treatmentId: string }) {
  const navigate = useNavigate({ from: "/treatments/$treatmentId" });
  const { arrival = data.meta.arrivalPoints[0]!.code } = Route.useSearch();
  const ranking = useQuery({
    queryKey: ["ranking", treatmentId, arrival],
    queryFn: () => api.ranking(treatmentId, arrival),
  });
  const [selected, setSelected] = useState<string[]>([]);
  const rows = ranking.data?.ranking ?? [];
  const chosen = selected.length
    ? selected
    : rows
        .slice(0, 2)
        .map((r) => r.packageId!)
        .filter(Boolean);
  const toggle = (id: string) =>
    setSelected(() =>
      chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-2),
    );

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold">Hospitals, ranked for you</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Ranked by S(h) = w₁·T + w₂·C + w₃·A + w₄·R: travel time from your arrival airport,
            capability, capacity band and past reliability. Insurance and ability to pay are never
            read.
          </p>
        </div>
        <label className="w-full max-w-xs text-sm font-medium">
          <span className="flex items-center gap-1.5">
            <Plane className="size-4" aria-hidden /> Arriving at
          </span>
          <select
            className={cn(fieldClass, "mt-1")}
            data-testid="arrival-select"
            value={arrival}
            onChange={(e) =>
              navigate({ search: { arrival: e.target.value }, replace: true, resetScroll: false })
            }
          >
            {data.meta.arrivalPoints.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} · {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {ranking.isError && <Notice tone="error">{(ranking.error as Error).message}</Notice>}
      {ranking.isLoading && <p className="text-sm text-muted-foreground">Scoring hospitals…</p>}
      {ranking.data && rows.length === 0 && (
        <p className="text-muted-foreground">
          No hospital packages are listed for this treatment yet.
        </p>
      )}

      {ranking.data && (
        <ol className="space-y-4" data-testid="ranking">
          {rows.map((r, i) => (
            <RankRow
              key={r.facilityId}
              rank={i + 1}
              row={r}
              weights={ranking.data.weights}
              treatmentId={treatmentId}
              checked={!!r.packageId && chosen.includes(r.packageId)}
              onToggle={toggle}
            />
          ))}
        </ol>
      )}

      {rows.length >= 2 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="compare-selected"
            disabled={chosen.length !== 2}
            onClick={() => navigate({ to: "/compare", search: { a: chosen[0], b: chosen[1] } })}
            className={cn(buttonVariants(), "disabled:opacity-50")}
          >
            <Scale className="size-4" /> Compare{" "}
            {chosen.length === 2 ? "the two ticked packages" : `(${chosen.length}/2 ticked)`}
          </button>
        </div>
      )}

      <Doctors treatmentId={treatmentId} />
    </section>
  );
}

const COMPONENTS: {
  key: keyof RankedHospital["components"];
  w: keyof ScoringWeights;
  label: string;
  sym: string;
}[] = [
  { key: "travel", w: "travel", label: "Travel time", sym: "T" },
  { key: "capability", w: "capability", label: "Capability", sym: "C" },
  { key: "capacity", w: "capacity", label: "Capacity", sym: "A" },
  { key: "reliability", w: "reliability", label: "Reliability", sym: "R" },
];

function RankRow({
  rank,
  row,
  weights,
  treatmentId,
  checked,
  onToggle,
}: {
  rank: number;
  row: RankedHospital;
  weights: ScoringWeights;
  treatmentId: string;
  checked: boolean;
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(rank === 1);
  const h = getFacility(row.facilityId);
  const p = row.packageId ? getPackage(row.packageId) : undefined;
  const trt = getTreatment(treatmentId);
  const facParams = predictionFacilityParams(h);
  const pred = useQuery({
    queryKey: ["discover-estimate", treatmentId, row.facilityId, p?.stayDays],
    enabled: !!h && !!p && !!trt,
    queryFn: () =>
      api.predictEstimate({
        treatment: treatmentId,
        system: trt!.system,
        city: facParams.city,
        hospital_tier: facParams.hospital_tier,
        accreditation: facParams.accreditation,
        room_type: "semi-private",
        planned_stay_days: p!.stayDays,
        complexity_band: "medium",
        grade: "standard",
        records_complete: 1,
      }),
  });
  if (!h || !p) return null;
  return (
    <li>
      <Card
        className={cn(
          "grid gap-5 md:grid-cols-[1fr_280px]",
          checked && "border-primary ring-1 ring-primary",
        )}
        data-testid="package-card"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {rank}
            </span>
            <Link
              to="/hospitals/$hospitalId"
              params={{ hospitalId: h.id }}
              className="font-display text-xl font-semibold hover:underline"
            >
              {h.name}
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {h.city} · {h.accreditation}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <FacilityVerified verified={h.verified} accreditation={h.accreditation} />
            <CapacityBadge capacity={h.capacity} detail />
          </div>
          <div className="mt-4">
            <Price usd={p.priceUSD} />
            <p className="text-xs text-muted-foreground">
              {p.stayDays} days total stay · itemised package
            </p>
            {pred.data && (
              <div className="mt-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <EstimateChip />
                  <span className="font-semibold text-foreground">
                    Model estimate: {formatUSD(pred.data.estimate_usd)} (band{" "}
                    {formatUSD(pred.data.band_low_usd)}–{formatUSD(pred.data.band_high_usd)})
                  </span>
                </div>
                <HowEstimatedTooltip modelVersion={pred.data.model_version} />
              </div>
            )}
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {p.inclusions.slice(0, 3).map((i) => (
              <li key={i} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {i}
              </li>
            ))}
            {p.inclusions.length > 3 && (
              <li className="text-xs text-muted-foreground">
                + {p.inclusions.length - 3} more included · see Compare
              </li>
            )}
          </ul>
          <SourceStamp
            className="mt-3"
            sourceId={p.sourceId}
            recordedAt={p.recordedAt}
            prefix="Price recorded"
          />
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Link
              to="/quote"
              search={{ treatment: treatmentId, package: p.id }}
              className={buttonVariants({ size: "sm" })}
            >
              Free quote for this package
            </Link>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(p.id)}
                className="size-4 accent-primary"
              />
              Compare
            </label>
          </div>
        </div>
        <div className="rounded-lg border bg-muted/30 p-4" data-testid="score-breakdown">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              MedGrid score
            </span>
            <span className="font-display text-3xl font-semibold tabular-nums text-primary">
              {row.score.toFixed(3)}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {COMPONENTS.map((c) => (
              <div key={c.key}>
                <div className="flex justify-between text-xs">
                  <span>
                    {c.sym}(h) {c.label}{" "}
                    <span className="text-muted-foreground">× {weights[c.w]}</span>
                  </span>
                  <span className="tabular-nums">{row.components[c.key].toFixed(2)}</span>
                </div>
                <div className="mt-0.5 h-1.5 rounded-full bg-muted">
                  <div
                    className="h-1.5 rounded-full bg-primary"
                    style={{ width: `${row.components[c.key] * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary"
          >
            Why this score{" "}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
          {open && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
              {row.explanation.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </li>
  );
}

function Doctors({ treatmentId }: { treatmentId: string }) {
  const facilityIds = new Set(
    data.packages.filter((p) => p.treatmentId === treatmentId).map((p) => p.facilityId),
  );
  const doctors = [...facilityIds].flatMap((id) => doctorsForFacility(id));
  if (!doctors.length) return null;
  return (
    <section className="pt-4">
      <h2 className="mb-4 font-display text-2xl font-semibold">Doctors at these hospitals</h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {doctors.map((d) => (
          <li key={d.id}>
            <Link
              to="/doctors/$doctorId"
              params={{ doctorId: d.id }}
              className="block h-full rounded-xl border bg-card p-4 hover:border-primary/40"
            >
              <p className="font-semibold">{d.name}</p>
              <p className="text-sm text-muted-foreground">
                {d.specialty} · {getFacility(d.facilityId)?.name}
              </p>
              <div className="mt-2">
                <VerificationBadge level={d.verificationLevel} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AyushEstimate({ program }: { program: AyushProgram }) {
  const firstPract = program.practitionerIds[0]
    ? getPractitioner(program.practitionerIds[0])
    : undefined;
  const centre = firstPract ? getFacility(firstPract.facilityId) : undefined;
  const facParams = predictionFacilityParams(centre);
  const pred = useQuery({
    queryKey: ["discover-ayush-estimate", program.id, facParams.city],
    queryFn: () =>
      api.predictEstimate({
        treatment: program.treatmentId,
        system: program.system,
        city: facParams.city,
        hospital_tier: facParams.hospital_tier,
        accreditation: facParams.accreditation,
        room_type: "semi-private",
        planned_stay_days: program.days,
        complexity_band: "medium",
        grade: "standard",
        records_complete: 1,
      }),
  });
  if (!pred.data) return null;
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-2 text-xs space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <EstimateChip />
        <span className="font-semibold text-foreground">
          Model estimate: {formatUSD(pred.data.estimate_usd)} (band{" "}
          {formatUSD(pred.data.band_low_usd)}–{formatUSD(pred.data.band_high_usd)})
        </span>
      </div>
      <HowEstimatedTooltip modelVersion={pred.data.model_version} />
    </div>
  );
}

function AyushPrograms({ treatmentId }: { treatmentId: string }) {
  const programs = programsForTreatment(treatmentId);
  if (programs.length === 0)
    return <p className="text-muted-foreground">No programmes are listed for this practice yet.</p>;
  return (
    <div className="space-y-8">
      <ul className="grid gap-4 md:grid-cols-2">
        {programs.map((a) => (
          <li key={a.id}>
            <Card className="flex h-full flex-col gap-4" data-testid="ayush-program">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {SYSTEM_LABEL[a.system]} · {a.days} days
                </p>
                <h2 className="mt-1 font-display text-xl font-semibold">{a.name}</h2>
              </div>
              <EvidenceLabel labelId={a.evidenceLabelId} note={a.evidenceNote} />
              <Price usd={a.priceUSD} />
              <AyushEstimate program={a} />
              <ul className="space-y-1 text-sm">
                {a.inclusions.map((i) => (
                  <li key={i} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {i}
                  </li>
                ))}
              </ul>
              <div>
                <h3 className="text-sm font-semibold">Practitioners</h3>
                <ul className="mt-1 space-y-2">
                  {a.practitionerIds.map((pid) => {
                    const p = getPractitioner(pid);
                    if (!p) return null;
                    const centre = getFacility(p.facilityId);
                    return (
                      <li key={pid} className="text-sm">
                        <span className="font-medium">{p.name}</span>{" "}
                        <VerificationBadge level={p.verificationLevel} />
                        <span className="block text-xs text-muted-foreground">
                          {centre ? (
                            <Link
                              to="/hospitals/$hospitalId"
                              params={{ hospitalId: centre.id }}
                              className="underline-offset-2 hover:underline"
                            >
                              {centre.name}, {centre.city}
                            </Link>
                          ) : null}{" "}
                          · {p.registry} register
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <p className="rounded-lg bg-muted p-3 text-sm">
                <strong>Safety: </strong>
                {a.safetyNote}
              </p>
              <SourceStamp sourceId={a.sourceId} recordedAt={a.recordedAt} />
              <Link
                to="/quote"
                search={{ treatment: treatmentId, package: a.id }}
                className={cn(buttonVariants({ variant: "outline" }), "mt-auto self-start")}
              >
                Free quote for this programme
              </Link>
            </Card>
          </li>
        ))}
      </ul>
      <Link
        to="/travel"
        className="flex items-center gap-3 rounded-xl border bg-evidence p-4 text-sm text-evidence-foreground"
      >
        <Plane className="size-5 shrink-0" aria-hidden />
        Travelling for an AYUSH programme? Read about the AYUSH visa on the Travel help page.
      </Link>
    </div>
  );
}

function RecordsNeeded({ records, treatmentId }: { records: string[]; treatmentId: string }) {
  return (
    <section className="mt-10 rounded-xl border bg-card p-5 shadow-card">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
        <FileCheck2 className="size-5 text-primary" aria-hidden /> Records needed for a free quote
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The rules engine checks for these before a quote is issued. If any are missing, it asks for
        them first.
      </p>
      <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        {records.map((r) => (
          <li key={r} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {r}
          </li>
        ))}
      </ul>
      <Link
        to="/quote"
        search={{ treatment: treatmentId }}
        className={cn(buttonVariants(), "mt-4")}
      >
        Start a free quote <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}
