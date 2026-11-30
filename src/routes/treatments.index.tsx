import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { EvidenceLabel, Price, SourceStamp, SystemTag } from "@/components/medgrid/labels";
import { Notice, PageShell, PageTitle } from "@/components/medgrid/ui";
import {
  AYUSH_SYSTEMS,
  lowestPrice,
  packagesForTreatment,
  programsForTreatment,
  SYSTEM_LABEL,
} from "@/data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type SearchParams = { q?: string | undefined; system?: string | undefined };

export const Route = createFileRoute("/treatments/")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    q: typeof s["q"] === "string" && s["q"].trim() ? s["q"] : undefined,
    system: typeof s["system"] === "string" && s["system"] ? s["system"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Find a treatment | MedGrid" }] }),
  component: TreatmentsPage,
});

const FILTERS: { key: string | undefined; label: string }[] = [
  { key: undefined, label: "All systems" },
  { key: "allopathy", label: "Allopathy" },
  { key: "ayush", label: "All AYUSH" },
  ...AYUSH_SYSTEMS.map((s) => ({ key: s, label: SYSTEM_LABEL[s] })),
];

function TreatmentsPage() {
  const { q = "", system } = Route.useSearch();
  const navigate = useNavigate({ from: "/treatments/" });
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const results = useQuery({
    queryKey: ["search", q, system],
    queryFn: () => api.searchTreatments(q, system),
  });
  const list = results.data?.treatments ?? [];

  return (
    <PageShell>
      <PageTitle
        eyebrow="Discover"
        title="Find a treatment"
        intro="Search by treatment or by system of medicine. Allopathy and AYUSH appear in the same results so you can compare them side by side."
      />
      <form
        role="search"
        className="mb-4 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search: { q: text.trim() || undefined, system }, replace: true });
        }}
      >
        <label htmlFor="treatment-search" className="sr-only">
          Search treatments
        </label>
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id="treatment-search"
            data-testid="search-input"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="knee replacement, cataract, panchakarma…"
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

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="System of medicine">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            data-testid={`filter-${f.key ?? "all"}`}
            aria-pressed={system === f.key}
            onClick={() =>
              navigate({ search: { q: q || undefined, system: f.key }, replace: true })
            }
            className={cn(
              "rounded-full border px-3 py-1 text-sm font-medium transition-colors",
              system === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {results.isError ? (
        <Notice tone="error">{(results.error as Error).message}</Notice>
      ) : (
        <p
          className="mb-4 text-sm text-muted-foreground"
          aria-live="polite"
          data-testid="search-count"
        >
          {results.isLoading
            ? "Searching…"
            : `${list.length} result${list.length === 1 ? "" : "s"}${q ? ` for “${q}”` : ""}${system ? ` in ${FILTERS.find((f) => f.key === system)?.label ?? system}` : ""}`}
        </p>
      )}

      {!results.isLoading && list.length === 0 && !results.isError ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nothing matched. Try a body part (knee, hip, eye, heart) or a system (Ayurveda, Yoga,
          Unani, Siddha).
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((t) => {
            const programs = programsForTreatment(t.id);
            const pkgs = packagesForTreatment(t.id);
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
                    <span className="text-xs text-muted-foreground">
                      About {t.typicalDays} days in India
                    </span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl font-semibold">{t.name}</h2>
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{t.description}</p>
                  <div className="mt-4 space-y-2">
                    {from !== undefined && (
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-muted-foreground">From</span>
                        <Price usd={from} />
                      </span>
                    )}
                    {t.system === "allopathy" ? (
                      <p className="text-sm font-medium">
                        {pkgs.length} itemised hospital package{pkgs.length === 1 ? "" : "s"}
                      </p>
                    ) : (
                      <>
                        <p className="text-sm font-medium">
                          {programs.length} programme{programs.length === 1 ? "" : "s"}
                        </p>
                        {programs[0] && (
                          <EvidenceLabel
                            labelId={programs[0].evidenceLabelId}
                            note={programs[0].evidenceNote}
                          />
                        )}
                      </>
                    )}
                    <SourceStamp sourceId={t.sourceId} recordedAt={t.recordedAt} />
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
