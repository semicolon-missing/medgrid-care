import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Siren } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { BedsAvailable, VerifiedBadge } from "@/components/medgrid/labels";
import { Card, Chips, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { data } from "@/data";

type Search = { city?: string | undefined };

export const Route = createFileRoute("/hospitals/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    city: typeof s["city"] === "string" && s["city"] ? s["city"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Hospitals | MedGrid" },
      { name: "description", content: "Browse verified hospitals across India with simulated bed availability." },
      { property: "og:title", content: "Hospitals | MedGrid" },
      { property: "og:description", content: "Browse verified hospitals across India with simulated bed availability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: RouteError,
  component: HospitalsPage,
});

function HospitalsPage() {
  const { city } = Route.useSearch();
  const navigate = Route.useNavigate();
  const cities = [...new Set(data.hospitals.map((h) => h.city))].sort();
  const list = data.hospitals.filter((h) => !city || h.city === city);

  return (
    <PageShell>
      <PageTitle
        eyebrow="Hospitals"
        title="Verified hospitals across India"
        intro="Each hospital shows where its verification comes from. Bed numbers are simulated."
      />
      <div className="mb-6 max-w-xs">
        <label htmlFor="city" className="mb-1 block text-sm font-medium">City</label>
        <select
          id="city"
          className={fieldClass}
          value={city ?? ""}
          onChange={(e) => navigate({ search: { city: e.target.value || undefined } })}
        >
          <option value="">All cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      {list.length === 0 ? (
        <p className="text-muted-foreground">No hospitals in the data yet.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" data-testid="hospital-list">
          {list.map((h) => (
            <li key={h.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <VerifiedBadge verified={h.verified} source={h.verificationSource} />
                  {h.erAvailable && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sos-soft px-2 py-0.5 text-xs font-semibold text-sos">
                      <Siren className="size-3.5" aria-hidden /> Emergency room
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-semibold">
                  <Link to="/hospitals/$hospitalId" params={{ hospitalId: h.id }} className="hover:underline">
                    {h.name}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  <MapPin className="mr-1 inline size-4" aria-hidden />
                  {h.city} · {h.accreditation}
                </p>
                <BedsAvailable available={h.bedsAvailable} total={h.bedsTotal} />
                <Chips items={h.specialties} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
