import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Check, MapPin, Siren } from "lucide-react";
import {
  CapacityBadge,
  EvidenceLabel,
  FacilityVerified,
  Price,
  SourceStamp,
  VerificationBadge,
} from "@/components/medgrid/labels";
import { Card, Chips, PageShell } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  doctorsForFacility,
  getFacility,
  getSource,
  getTreatment,
  packagesForFacility,
  practitionersForFacility,
  programsForFacility,
  SYSTEM_LABEL,
} from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/hospitals/$hospitalId")({
  loader: ({ params }) => {
    const hospital = getFacility(params.hospitalId);
    if (!hospital) throw notFound();
    return { hospital };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.hospital.name}, ${loaderData.hospital.city} | MedGrid`
          : "Provider | MedGrid",
      },
    ],
  }),
  notFoundComponent: () => (
    <PageShell>
      <h1 className="font-display text-3xl font-semibold">Provider not found</h1>
      <Link to="/hospitals" className="mt-4 inline-block text-primary underline">
        Back to hospitals
      </Link>
    </PageShell>
  ),
  component: FacilityDetail,
});

function FacilityDetail() {
  const { hospital: h } = Route.useLoaderData();
  const isCentre = h.kind === "ayush_centre";
  const packages = packagesForFacility(h.id);
  const doctors = doctorsForFacility(h.id);
  const practitioners = practitionersForFacility(h.id);
  const programs = programsForFacility(h.id);

  return (
    <PageShell>
      <Link
        to="/hospitals"
        search={{ kind: h.kind }}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← All {isCentre ? "AYUSH centres" : "hospitals"}
      </Link>
      <header className="mb-8 mt-4 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <FacilityVerified verified={h.verified} accreditation={h.accreditation} />
          {h.erAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sos-soft px-2 py-0.5 text-xs font-semibold text-sos">
              <Siren className="size-3.5" aria-hidden /> 24×7 emergency department
            </span>
          )}
        </div>
        <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl">{h.name}</h1>
        <p className="mt-3 text-base text-muted-foreground md:text-lg">
          <MapPin className="mr-1 inline size-4" aria-hidden />
          {h.city} · {h.accreditation}
        </p>
        <SourceStamp className="mt-2" sourceId={h.sourceId} recordedAt={h.recordedAt} />
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Card data-testid="hospital-capacity">
          <h2 className="font-display text-xl font-semibold">Capacity</h2>
          <div className="mt-3">
            <CapacityBadge capacity={h.capacity} detail />
          </div>
          {h.capacity && (
            <SourceStamp
              className="mt-2"
              sourceId={h.capacity.sourceId}
              recordedAt={h.capacity.recordedAt}
              prefix="Updated"
            />
          )}
          {h.bedsTotal && (
            <p className="mt-3 text-sm text-muted-foreground">
              Size: <strong className="text-foreground">{h.bedsTotal}</strong> inpatient beds
            </p>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            A band, not a live bed count. Bands older than 72 hours are shown as stale.
          </p>
        </Card>
        <Card>
          <h2 className="font-display text-xl font-semibold">Trust</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Accreditation</dt>
              <dd className="font-medium">{h.accreditation}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Listing source</dt>
              <dd className="font-medium">{getSource(h.sourceId)?.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Past reliability</dt>
              <dd className="font-medium">
                {Math.round(h.reliability * 100)}% of past cases billed inside the quoted band
                (sample)
              </dd>
            </div>
          </dl>
        </Card>
        <Card>
          <h2 className="font-display text-xl font-semibold">
            {isCentre ? "Systems" : "Specialties"}
          </h2>
          <Chips
            items={isCentre ? h.systems.map((s) => SYSTEM_LABEL[s]) : h.specialties}
            className="mt-3"
          />
          <h2 className="mt-5 font-display text-xl font-semibold">Languages spoken</h2>
          <Chips items={h.languages} className="mt-3" />
        </Card>
      </section>

      {!isCentre && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-2xl font-semibold">Itemised packages</h2>
          {packages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No packages listed yet.</p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {packages.map((p) => {
                const t = getTreatment(p.treatmentId);
                return (
                  <li key={p.id}>
                    <Card className="flex h-full flex-col">
                      <h3 className="font-display text-xl font-semibold">
                        {t?.name ?? p.treatmentId}
                      </h3>
                      <div className="mt-3">
                        <Price usd={p.priceUSD} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {p.stayDays} days total stay
                      </p>
                      <ul className="mt-3 space-y-1 text-sm">
                        {p.inclusions.map((i) => (
                          <li key={i} className="flex gap-2">
                            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{" "}
                            {i}
                          </li>
                        ))}
                      </ul>
                      <SourceStamp
                        className="mt-3"
                        sourceId={p.sourceId}
                        recordedAt={p.recordedAt}
                        prefix="Price recorded"
                      />
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          to="/treatments/$treatmentId"
                          params={{ treatmentId: p.treatmentId }}
                          className={cn(buttonVariants({ variant: "outline" }), "text-sm")}
                        >
                          See ranking
                        </Link>
                        <Link
                          to="/quote"
                          search={{ treatment: p.treatmentId, package: p.id }}
                          className={cn(buttonVariants(), "text-sm")}
                        >
                          Free quote
                        </Link>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {isCentre && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-2xl font-semibold">Programmes</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {programs.map((a) => (
              <li key={a.id}>
                <Card className="flex h-full flex-col gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {SYSTEM_LABEL[a.system]} · {a.days} days
                  </p>
                  <h3 className="font-display text-xl font-semibold">{a.name}</h3>
                  <EvidenceLabel labelId={a.evidenceLabelId} note={a.evidenceNote} />
                  <Price usd={a.priceUSD} />
                  <SourceStamp sourceId={a.sourceId} recordedAt={a.recordedAt} />
                  <Link
                    to="/quote"
                    search={{ treatment: a.treatmentId, package: a.id }}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "mt-auto self-start text-sm",
                    )}
                  >
                    Free quote
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-4 font-display text-2xl font-semibold">
          {isCentre ? "Practitioners" : "Doctors"}
        </h2>
        {(isCentre ? practitioners : doctors).length === 0 ? (
          <p className="text-sm text-muted-foreground">None listed yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-3">
            {doctors.map((d) => (
              <li key={d.id}>
                <Link
                  to="/doctors/$doctorId"
                  params={{ doctorId: d.id }}
                  className="block h-full rounded-xl border bg-card p-4 hover:border-primary/40"
                >
                  <p className="font-semibold">{d.name}</p>
                  <p className="text-sm text-muted-foreground">{d.specialty}</p>
                  <div className="mt-2">
                    <VerificationBadge level={d.verificationLevel} />
                  </div>
                </Link>
              </li>
            ))}
            {practitioners.map((p) => (
              <li key={p.id}>
                <Link
                  to="/doctors/$doctorId"
                  params={{ doctorId: p.id }}
                  className="block h-full rounded-xl border bg-card p-4 hover:border-primary/40"
                >
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {SYSTEM_LABEL[p.system]} · {p.registry} register
                  </p>
                  <div className="mt-2">
                    <VerificationBadge level={p.verificationLevel} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
