import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import type { Package } from "@shared/types";
import { CapacityBadge, FacilityVerified, Price, SourceStamp } from "@/components/medgrid/labels";
import { PageShell, PageTitle } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import { data, formatUSD, getFacility, getPackage, getTreatment } from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/compare")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { a?: string | undefined; b?: string | undefined } => ({
    a: typeof s["a"] === "string" ? s["a"] : undefined,
    b: typeof s["b"] === "string" ? s["b"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Compare packages | MedGrid" }] }),
  component: ComparePage,
});

function resolve(a?: string, b?: string): [Package, Package] {
  const [defA, defB] = data.meta.demo.comparePackageIds;
  const pa = (a && getPackage(a)) || getPackage(defA) || data.packages[0]!;
  let pb = (b && getPackage(b)) || getPackage(defB) || data.packages[1]!;
  if (pb.id === pa.id)
    pb =
      data.packages.find((p) => p.id !== pa.id && p.treatmentId === pa.treatmentId) ??
      data.packages.find((p) => p.id !== pa.id)!;
  return [pa, pb];
}

function ComparePage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/compare" });
  const cols = resolve(search.a, search.b).map((pkg) => ({
    pkg,
    h: getFacility(pkg.facilityId)!,
    t: getTreatment(pkg.treatmentId)!,
  }));
  const [A, B] = cols as [(typeof cols)[0], (typeof cols)[0]];
  const diff = B.pkg.priceUSD - A.pkg.priceUSD;
  const setCol = (key: "a" | "b", id: string) =>
    navigate({
      search: { a: key === "a" ? id : A.pkg.id, b: key === "b" ? id : B.pkg.id },
      replace: true,
    });

  return (
    <PageShell>
      <PageTitle
        eyebrow="Discover · Compare"
        title="Two packages, side by side"
        intro="Itemised inclusions and exclusions come straight from the provider data. Every price is an assumption until the hospital confirms it in writing."
      />
      <div className="mb-6 grid gap-3 md:grid-cols-2">
        {(["a", "b"] as const).map((key, i) => (
          <label key={key} className="text-sm font-medium">
            {i === 0 ? "Left" : "Right"} package
            <select
              data-testid={`compare-select-${key}`}
              value={cols[i]!.pkg.id}
              onChange={(e) => setCol(key, e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              {data.treatments
                .filter((t) => t.system === "allopathy")
                .map((t) => (
                  <optgroup key={t.id} label={t.name}>
                    {data.packages
                      .filter((p) => p.treatmentId === t.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {getFacility(p.facilityId)?.name} · {formatUSD(p.priceUSD)}
                        </option>
                      ))}
                  </optgroup>
                ))}
            </select>
          </label>
        ))}
      </div>

      {A.t.id !== B.t.id && (
        <p className="mb-4 rounded-lg bg-muted p-3 text-sm">
          These packages are for different treatments ({A.t.name} and {B.t.name}).
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
        <table className="w-full min-w-[640px] border-collapse text-sm" data-testid="compare-table">
          <thead>
            <tr className="border-b align-top">
              <th className="w-40 p-4" />
              {cols.map((c) => (
                <th key={c.pkg.id} className="p-4 text-left" data-testid="compare-column">
                  <Link
                    to="/hospitals/$hospitalId"
                    params={{ hospitalId: c.h.id }}
                    className="font-display text-xl font-semibold hover:underline"
                  >
                    {c.h.name}
                  </Link>
                  <p className="font-normal text-muted-foreground">{c.t.name}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row label="Price">
              {cols.map((c) => (
                <td key={c.pkg.id} className="p-4" data-testid="compare-price">
                  <Price usd={c.pkg.priceUSD} size="lg" />
                  <SourceStamp
                    className="mt-1"
                    sourceId={c.pkg.sourceId}
                    recordedAt={c.pkg.recordedAt}
                    prefix="Price recorded"
                  />
                </td>
              ))}
            </Row>
            <Row label="City">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>{c.h.city}</Cell>
              ))}
            </Row>
            <Row label="Accreditation">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>
                  <FacilityVerified verified={c.h.verified} accreditation={c.h.accreditation} />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {c.h.accreditation}
                  </span>
                </Cell>
              ))}
            </Row>
            <Row label="Capacity band">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>
                  <CapacityBadge capacity={c.h.capacity} detail />
                </Cell>
              ))}
            </Row>
            <Row label="Total stay">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>{c.pkg.stayDays} days</Cell>
              ))}
            </Row>
            <Row label="Languages">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>{c.h.languages.join(", ")}</Cell>
              ))}
            </Row>
            <Row label="Included">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>
                  <ItemList items={c.pkg.inclusions} kind="in" />
                </Cell>
              ))}
            </Row>
            <Row label="Not included">
              {cols.map((c) => (
                <Cell key={c.pkg.id}>
                  <ItemList items={c.pkg.exclusions} kind="out" />
                </Cell>
              ))}
            </Row>
            <tr>
              <td className="p-4" />
              {cols.map((c) => (
                <td key={c.pkg.id} className="p-4">
                  <Link
                    to="/quote"
                    search={{ treatment: c.t.id, package: c.pkg.id }}
                    data-testid="compare-quote"
                    className={cn(buttonVariants(), "w-full")}
                  >
                    Free quote here
                  </Link>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {diff !== 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          The {diff > 0 ? "left" : "right"} package is {formatUSD(Math.abs(diff))} lower on these
          assumed prices. Check what is not included before you choose.
        </p>
      )}
    </PageShell>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="border-b align-top last:border-0">
      <th
        scope="row"
        className="p-4 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {label}
      </th>
      {children}
    </tr>
  );
}

function Cell({ children }: { children: React.ReactNode }) {
  return <td className="p-4">{children}</td>;
}

function ItemList({ items, kind }: { items: string[]; kind: "in" | "out" }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i} className="flex gap-2">
          {kind === "in" ? (
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Included" />
          ) : (
            <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Not included" />
          )}
          {i}
        </li>
      ))}
    </ul>
  );
}
