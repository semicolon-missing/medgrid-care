import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import type { AyushSystem } from "@shared/types";
import {
  CapacityBadge,
  EvidenceLabel,
  Price,
  SourceStamp,
  VerificationBadge,
} from "@/components/medgrid/labels";
import { Card, Notice, PageShell, PageTitle } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  AYUSH_SYSTEMS,
  ayushCentres,
  data,
  getFacility,
  getPractitioner,
  practitionersForFacility,
  SYSTEM_LABEL,
} from "@/data";
import { cn } from "@/lib/utils";

type Search = { system?: AyushSystem | undefined; view?: "programmes" | "centres" | undefined };

export const Route = createFileRoute("/ayush")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    system: AYUSH_SYSTEMS.includes(s["system"] as AyushSystem)
      ? (s["system"] as AyushSystem)
      : undefined,
    view: s["view"] === "centres" ? "centres" : undefined,
  }),
  head: () => ({ meta: [{ title: "AYUSH programmes and centres | MedGrid" }] }),
  component: AyushPage,
});

function AyushPage() {
  const { system, view = "programmes" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const programs = data.ayushPrograms.filter((p) => !system || p.system === system);
  const centres = ayushCentres().filter((c) => !system || c.systems.includes(system));

  return (
    <PageShell>
      <PageTitle
        eyebrow="AYUSH: India's traditional healing"
        title="Ayurveda, Yoga & Naturopathy, Unani, Siddha and Homoeopathy"
        intro="Compare traditional programmes alongside conventional care. Every programme carries an evidence label, and every practitioner a verification level."
      />
      <Notice className="mb-6">
        <strong>Information only.</strong> These are traditional wellness services, not replacements
        for medical care. Talk to your own doctor before starting any programme, especially if you
        take regular medicines.
      </Notice>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border p-1" role="group" aria-label="View">
          {(["programmes", "centres"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() =>
                navigate({ search: { system, view: v === "centres" ? "centres" : undefined } })
              }
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium capitalize",
                view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="System">
        {[undefined, ...AYUSH_SYSTEMS].map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            aria-pressed={system === s}
            onClick={() =>
              navigate({ search: { system: s, view: view === "centres" ? "centres" : undefined } })
            }
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-medium",
              system === s
                ? "border-evidence-foreground bg-evidence text-evidence-foreground"
                : "hover:bg-muted",
            )}
          >
            {s ? SYSTEM_LABEL[s] : "All systems"}
          </button>
        ))}
      </div>

      {view === "programmes" ? (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {programs.length} programme{programs.length === 1 ? "" : "s"}
            {system ? ` in ${SYSTEM_LABEL[system]}` : " across all systems"}
          </p>
          <ul className="grid gap-4 md:grid-cols-2">
            {programs.map((a) => {
              const pr = a.practitionerIds.map(getPractitioner).filter((p) => !!p);
              const centre = pr[0] ? getFacility(pr[0].facilityId) : undefined;
              return (
                <li key={a.id}>
                  <Card className="flex h-full flex-col gap-3" data-testid="ayush-program">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <span>{SYSTEM_LABEL[a.system]}</span>
                      <span>{a.days} days</span>
                    </div>
                    <h2 className="font-display text-xl font-semibold leading-snug">{a.name}</h2>
                    <EvidenceLabel labelId={a.evidenceLabelId} note={a.evidenceNote} />
                    <Price usd={a.priceUSD} />
                    {centre && (
                      <p className="text-sm text-muted-foreground">
                        <MapPin className="mr-1 inline size-4" aria-hidden />
                        <Link
                          to="/hospitals/$hospitalId"
                          params={{ hospitalId: centre.id }}
                          className="hover:underline"
                        >
                          {centre.name}, {centre.city}
                        </Link>
                      </p>
                    )}
                    <ul className="space-y-1">
                      {pr.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium">{p.name}</span>
                          <VerificationBadge level={p.verificationLevel} />
                        </li>
                      ))}
                    </ul>
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                      {a.safetyNote}
                    </p>
                    <SourceStamp sourceId={a.sourceId} recordedAt={a.recordedAt} />
                    <Link
                      to="/quote"
                      search={{ treatment: a.treatmentId, package: a.id }}
                      className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                    >
                      Free quote for this programme <ArrowRight className="size-4" />
                    </Link>
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {centres.map((c) => (
            <li key={c.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {c.systems.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-evidence px-2 py-0.5 text-xs font-semibold text-evidence-foreground"
                    >
                      {SYSTEM_LABEL[s]}
                    </span>
                  ))}
                </div>
                <h2 className="font-display text-xl font-semibold">
                  <Link
                    to="/hospitals/$hospitalId"
                    params={{ hospitalId: c.id }}
                    className="hover:underline"
                  >
                    {c.name}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {c.city} · {c.accreditation}
                </p>
                <CapacityBadge capacity={c.capacity} detail />
                <ul className="space-y-1">
                  {practitionersForFacility(c.id).map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
                      {p.name} <VerificationBadge level={p.verificationLevel} />
                    </li>
                  ))}
                </ul>
                <SourceStamp className="mt-auto" sourceId={c.sourceId} recordedAt={c.recordedAt} />
              </Card>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-10 rounded-xl border bg-muted/40 p-6 text-center">
        <p className="mb-3 text-muted-foreground">
          Travelling for an AYUSH programme? India has a separate AYUSH visa category.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/travel" className={buttonVariants({ variant: "outline" })}>
            AYUSH visa guidance
          </Link>
          <Link to="/quote" className={buttonVariants()}>
            Get a free AYUSH quote
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
