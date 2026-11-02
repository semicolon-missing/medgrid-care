import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { EvidenceLabel, Price, SystemTag } from "@/components/medgrid/labels";
import { PageShell, PageTitle } from "@/components/medgrid/ui";
import { programsForTreatment, searchTreatments, data } from "@/data";
import { lowestPrice } from "@/data/compare";

export const Route = createFileRoute("/treatments/")({
  validateSearch: (s: Record<string, unknown>): { q?: string | undefined } => {
    const q = s["q"];
    return { q: typeof q === "string" && q.trim() ? q : undefined };
  },
  head: () => ({
    meta: [
      { title: "Treatments | MedGrid" },
      { name: "description", content: "Search allopathy, Ayurveda and homeopathy options with verified providers." },
      { property: "og:title", content: "Treatments | MedGrid" },
      { property: "og:description", content: "Search allopathy, Ayurveda and homeopathy options with verified providers." },
    ],
  }),
  errorComponent: RouteError,
  component: TreatmentsPage,
});

function TreatmentsPage() {
  const { q = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/treatments/" });
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const results = useMemo(() => searchTreatments(q), [q]);

  return (
    <PageShell>
      <PageTitle
        eyebrow="Treatments"
        title="Find a treatment"
        intro="Search by treatment name, body part or system. Allopathy, Ayurveda and homeopathy appear together."
      />
      <form
        role="search"
        className="mb-6 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search: { q: text.trim() || undefined }, replace: true });
        }}
      >
        <label htmlFor="treatment-search" className="sr-only">
          Search treatments
        </label>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="treatment-search"
            data-testid="search-input"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="knee replacement, panchakarma…"
            className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <button
          type="submit"
          data-testid="search-submit"
          className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Search
        </button>
      </form>

      <p className="mb-4 text-sm text-muted-foreground" aria-live="polite" data-testid="search-count">
        {q ? `${results.length} result${results.length === 1 ? "" : "s"} for “${q}”` : `All ${data.treatments.length} treatments`}
      </p>

      {results.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nothing matched “{q}”. Try a body part (knee, hip, eye, heart) or a system (Ayurveda, homeopathy).
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((t) => {
            const programs = programsForTreatment(t.id);
            const from = lowestPrice(t.id);
            return (
              <li key={t.id}>
                <Link
                  to="/treatments/$treatmentId"
                  params={{ treatmentId: t.id }}
                  data-testid="treatment-result"
                  className="flex h-full flex-col rounded-xl border bg-card p-5 shadow-card transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SystemTag system={t.system} />
                    <span className="text-xs text-muted-foreground">About {t.typicalDays} days in India</span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl font-semibold">{t.name}</h2>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{t.description}</p>
                  <div className="mt-4">
                    {t.system === "allopathy" ? (
                      from !== undefined ? (
                        <span className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-muted-foreground">From</span>
                          <Price usd={from} />
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">No packages listed yet</span>
                      )
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">
                          {programs.length} program{programs.length === 1 ? "" : "s"}
                        </p>
                        {programs[0] && <EvidenceLabel text={programs[0].evidenceLabel} />}
                      </div>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
