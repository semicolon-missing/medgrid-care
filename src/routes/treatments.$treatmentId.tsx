import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check, Plane } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { BedsAvailable, EvidenceLabel, Price, SystemTag, VerifiedBadge } from "@/components/medgrid/labels";
import { Card, PageShell } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import {
  data,
  getHospital,
  getPractitioner,
  getTreatment,
  packagesForTreatment,
  programsForTreatment,
  SYSTEM_LABEL,
} from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/treatments/$treatmentId")({
  loader: ({ params }) => {
    const treatment = getTreatment(params.treatmentId);
    if (!treatment) throw notFound();
    return { treatment };
  },
  head: ({ loaderData }) => {
    const t = loaderData?.treatment;
    const title = t ? `${t.name} in India | MedGrid` : "Treatment not found | MedGrid";
    const desc = t ? t.description : "This treatment is not in the MedGrid list.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        ...(t ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: RouteError,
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
        <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl" data-testid="treatment-title">
          {treatment.name}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">{treatment.description}</p>
        <p className="mt-2 text-sm text-muted-foreground">Plan for about {treatment.typicalDays} days in India.</p>
      </header>
      {treatment.system === "allopathy" ? (
        <AllopathyPackages treatmentId={treatment.id} />
      ) : (
        <AyushPrograms treatmentId={treatment.id} />
      )}
    </PageShell>
  );
}

function AllopathyPackages({ treatmentId }: { treatmentId: string }) {
  const navigate = useNavigate();
  const packages = packagesForTreatment(treatmentId);
  const [selected, setSelected] = useState<string[]>(packages.slice(0, 2).map((p) => p.id));
  const hospitalIds = new Set(packages.map((p) => p.hospitalId));
  const doctors = data.doctors.filter((d) => hospitalIds.has(d.hospitalId));

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2)));

  if (packages.length === 0) {
    return <p className="text-muted-foreground">No hospital packages are listed for this treatment yet.</p>;
  }

  return (
    <div className="space-y-10">
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Hospital packages</h2>
            <p className="text-sm text-muted-foreground">Tick two packages to compare them side by side.</p>
          </div>
          <button
            type="button"
            data-testid="compare-selected"
            disabled={selected.length !== 2}
            onClick={() => navigate({ to: "/compare", search: { a: selected[0], b: selected[1] } })}
            className={cn(buttonVariants(), "disabled:opacity-50")}
          >
            Compare {selected.length === 2 ? "these two" : `(${selected.length}/2)`} <ArrowRight className="size-4" />
          </button>
        </div>
        {packages.length < 2 && (
          <p className="mb-3 text-sm text-muted-foreground">Only one hospital lists this treatment so far.</p>
        )}
        <ul className="grid gap-4 md:grid-cols-2">
          {packages.map((p) => {
            const h = getHospital(p.hospitalId);
            if (!h) return null;
            const isOn = selected.includes(p.id);
            return (
              <li key={p.id}>
                <Card className={cn("h-full", isOn && "border-primary ring-1 ring-primary")} data-testid="package-card">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        to="/hospitals/$hospitalId"
                        params={{ hospitalId: h.id }}
                        className="font-display text-xl font-semibold hover:underline"
                      >
                        {h.name}
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {h.city} · {h.accreditation}
                      </p>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={isOn}
                        onChange={() => toggle(p.id)}
                        className="size-4 accent-primary"
                        aria-label={`Compare ${h.name}`}
                      />
                      Compare
                    </label>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <VerifiedBadge verified={h.verified} source={h.verificationSource} />
                    <BedsAvailable available={h.bedsAvailable} total={h.bedsTotal} />
                  </div>
                  <div className="mt-4">
                    <Price usd={p.priceUSD} />
                    <p className="text-xs text-muted-foreground">{p.stayDays} days total stay</p>
                  </div>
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
                  <Link
                    to="/quote"
                    search={{ treatment: treatmentId, package: p.id }}
                    className="mt-4 inline-flex text-sm font-semibold text-primary underline underline-offset-4"
                  >
                    Free quote for this package
                  </Link>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      {doctors.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-2xl font-semibold">Doctors at these hospitals</h2>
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
        </section>
      )}
    </div>
  );
}

function AyushPrograms({ treatmentId }: { treatmentId: string }) {
  const programs = programsForTreatment(treatmentId);
  if (programs.length === 0) {
    return <p className="text-muted-foreground">No programs are listed for this practice yet.</p>;
  }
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
              <EvidenceLabel text={a.evidenceLabel} />
              <div>
                <h3 className="text-sm font-semibold">Included</h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {a.inclusions.map((i) => (
                    <li key={i} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-verified-foreground" /> {i}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Practitioners</h3>
                <ul className="mt-1 space-y-2">
                  {a.practitionerIds.map((pid) => {
                    const p = getPractitioner(pid);
                    if (!p) return null;
                    return (
                      <li key={pid} className="text-sm">
                        <span className="font-medium">{p.name}</span>{" "}
                        <VerifiedBadge verified={p.verified} source={`${p.registry} register`} />
                        <span className="block text-xs text-muted-foreground">
                          {p.centre} · {p.registry} register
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
              <Link
                to="/quote"
                search={{ treatment: treatmentId, package: a.id }}
                className={cn(buttonVariants({ variant: "outline" }), "mt-auto self-start")}
              >
                Free quote for this program
              </Link>
            </Card>
          </li>
        ))}
      </ul>
      <Link
        to="/travel"
        className="flex items-center gap-3 rounded-xl border bg-evidence p-4 text-sm text-evidence-foreground"
      >
        <Plane className="size-5 shrink-0" />
        Travelling for an AYUSH program? Read about the AYUSH visa on the Travel help page.
      </Link>
    </div>
  );
}
