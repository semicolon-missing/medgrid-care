import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Siren } from "lucide-react";
import { CapacityBadge, FacilityVerified, SourceStamp } from "@/components/medgrid/labels";
import { Card, Chips, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { data } from "@/data";
import { cn } from "@/lib/utils";

type Search = { city?: string | undefined; kind?: "hospital" | "ayush_centre" | undefined };

export const Route = createFileRoute("/hospitals/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    city: typeof s["city"] === "string" && s["city"] ? s["city"] : undefined,
    kind: s["kind"] === "hospital" || s["kind"] === "ayush_centre" ? s["kind"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Hospitals and AYUSH centres | MedGrid" }] }),
  component: HospitalsPage,
});

function HospitalsPage() {
  const { city, kind = "hospital" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const ofKind = data.facilities.filter((f) => f.kind === kind);
  const cities = [...new Set(ofKind.map((h) => h.city))].sort();
  const list = ofKind.filter((h) => !city || h.city === city);

  return (
    <PageShell>
      <PageTitle
        eyebrow="Discover"
        title={kind === "hospital" ? "Hospitals across India" : "AYUSH centres across India"}
        intro="Every listing shows where its information came from, when it was recorded, and the latest capacity band sent by the provider."
      />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex rounded-full border p-1" role="group" aria-label="Provider type">
          {(["hospital", "ayush_centre"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => navigate({ search: { kind: k } })}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium",
                kind === k ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {k === "hospital"
                ? `Hospitals (${data.facilities.filter((f) => f.kind === "hospital").length})`
                : `AYUSH centres (${data.facilities.filter((f) => f.kind === "ayush_centre").length})`}
            </button>
          ))}
        </div>
        <div className="w-full max-w-xs">
          <label htmlFor="city" className="mb-1 block text-sm font-medium">
            City
          </label>
          <select
            id="city"
            className={fieldClass}
            value={city ?? ""}
            onChange={(e) => navigate({ search: { kind, city: e.target.value || undefined } })}
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <ul className="grid gap-4 md:grid-cols-2" data-testid="hospital-list">
        {list.map((h) => (
          <li key={h.id}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <FacilityVerified verified={h.verified} accreditation={h.accreditation} />
                {h.erAvailable && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sos-soft px-2 py-0.5 text-xs font-semibold text-sos">
                    <Siren className="size-3.5" aria-hidden /> 24×7 emergency department
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-semibold">
                <Link
                  to="/hospitals/$hospitalId"
                  params={{ hospitalId: h.id }}
                  className="hover:underline"
                >
                  {h.name}
                </Link>
              </h2>
              <p className="text-sm text-muted-foreground">
                <MapPin className="mr-1 inline size-4" aria-hidden />
                {h.city} · {h.accreditation}
              </p>
              <CapacityBadge capacity={h.capacity} detail />
              <Chips items={h.specialties} />
              <SourceStamp className="mt-auto" sourceId={h.sourceId} recordedAt={h.recordedAt} />
            </Card>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
