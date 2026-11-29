import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Check, MapPin, Siren } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { Price, VerifiedBadge } from "@/components/medgrid/labels";
import { Card, Chips, PageShell } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  doctorsForHospital,
  getHospital,
  getTreatment,
  packagesForHospital,
} from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/hospitals/$hospitalId")({
  loader: ({ params }) => {
    const hospital = getHospital(params.hospitalId);
    if (!hospital) throw notFound();
    return { hospital };
  },
  head: ({ loaderData }) => {
    const h = loaderData?.hospital;
    const title = h ? `${h.name}, ${h.city} | MedGrid` : "Hospital not found | MedGrid";
    const desc = h
      ? `Verified status, capacity, itemized packages and doctors at ${h.name} in ${h.city}.`
      : "This hospital is not in the MedGrid list.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        ...(h ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: RouteError,
  notFoundComponent: () => (
    <PageShell>
      <h1 className="font-display text-3xl font-semibold">Hospital not found</h1>
      <Link to="/hospitals" className="mt-4 inline-block text-primary underline">
        Back to hospitals
      </Link>
    </PageShell>
  ),
  component: HospitalDetail,
});

function HospitalDetail() {
  const { hospital: h } = Route.useLoaderData();
  const packages = packagesForHospital(h.id);
  const doctors = doctorsForHospital(h.id);

  return (
    <PageShell>
      <Link to="/hospitals" className="text-sm text-muted-foreground hover:text-foreground">
        ← All hospitals
      </Link>
      <header className="mb-8 mt-4 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <VerifiedBadge verified={h.verified} source={h.verificationSource} />
          {h.erAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sos-soft px-2 py-0.5 text-xs font-semibold text-sos">
              <Siren className="size-3.5" aria-hidden /> Emergency room
            </span>
          )}
        </div>
        <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl">{h.name}</h1>
        <p className="mt-3 text-base text-muted-foreground md:text-lg">
          <MapPin className="mr-1 inline size-4" aria-hidden />
          {h.city} · {h.accreditation}
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <Card data-testid="hospital-capacity">
          <h2 className="font-display text-xl font-semibold">Hospital capacity</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Total inpatient beds: <strong className="text-foreground">{h.bedsTotal}</strong>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Accreditation: <strong className="text-foreground">{h.accreditation}</strong>
          </p>
        </Card>
        <Card>
          <h2 className="font-display text-xl font-semibold">Specialties</h2>
          <Chips items={h.specialties} className="mt-3" />
          <h2 className="mt-5 font-display text-xl font-semibold">Languages spoken</h2>
          <Chips items={h.languages} className="mt-3" />
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-display text-2xl font-semibold">Packages at this hospital</h2>
        {packages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No packages listed yet.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {packages.map((p) => {
              const t = getTreatment(p.treatmentId);
              return (
                <li key={p.id}>
                  <Card className="flex h-full flex-col">
                    <h3 className="font-display text-xl font-semibold">{t?.name ?? p.treatmentId}</h3>
                    <div className="mt-3">
                      <Price usd={p.priceUSD} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{p.stayDays} days total stay</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {p.inclusions.slice(0, 3).map((i) => (
                        <li key={i} className="flex gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-verified-foreground" /> {i}
                        </li>
                      ))}
                      {p.inclusions.length > 3 && (
                        <li className="text-xs text-muted-foreground">+ {p.inclusions.length - 3} more included</li>
                      )}
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to="/treatments/$treatmentId"
                        params={{ treatmentId: p.treatmentId }}
                        className={cn(buttonVariants({ variant: "outline" }), "text-sm")}
                      >
                        See treatment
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

      <section className="mt-10">
        <h2 className="mb-4 font-display text-2xl font-semibold">Doctors</h2>
        {doctors.length === 0 ? (
          <p className="text-sm text-muted-foreground">No doctors listed yet.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-3">
            {doctors.map((d) => (
              <li key={d.id}>
                <Link
                  to="/doctors/$doctorId"
                  params={{ doctorId: d.id }}
                  className="block rounded-xl border bg-card p-4 hover:border-primary/40"
                >
                  <p className="font-semibold">{d.name}</p>
                  <p className="text-sm text-muted-foreground">{d.specialty}</p>
                  <div className="mt-2">
                    <VerifiedBadge verified={d.verified} source={d.registryName} />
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
