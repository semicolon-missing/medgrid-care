import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Leaf, FlaskConical, User, ArrowRight, ShieldCheck, Flame, Wind } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { EvidenceLabel } from "@/components/medgrid/labels";
import { Card, PageShell, PageTitle, Chips } from "@/components/medgrid/ui";
import { data } from "@/data";
import type { AyushProgram, AyushPractitioner } from "@/data/schema";

export const Route = createFileRoute("/ayush")({
  head: () => ({
    meta: [
      { title: "AYUSH Centres | MedGrid" },
      {
        name: "description",
        content:
          "Discover verified Ayurveda, Yoga, Unani, Siddha, Homoeopathy and Naturopathy centres in India. Compare programmes with evidence labels and practitioner verification.",
      },
      { property: "og:title", content: "AYUSH Centres | MedGrid" },
      {
        property: "og:description",
        content:
          "Verified AYUSH programmes — Ayurveda, Yoga, Naturopathy, Unani, Siddha, Homoeopathy — with evidence labels.",
      },
    ],
  }),
  errorComponent: RouteError,
  component: AyushPage,
});

type SystemFilter = "all" | "ayurveda" | "homeopathy" | "yoga" | "naturopathy" | "unani" | "siddha";

const SYSTEM_TABS: { key: SystemFilter; label: string; icon: React.ReactNode }[] = [
  { key: "all", label: "All systems", icon: <Leaf className="size-4" /> },
  { key: "ayurveda", label: "Ayurveda", icon: <Leaf className="size-4" /> },
  { key: "yoga", label: "Yoga & Naturopathy", icon: <Wind className="size-4" /> },
  { key: "naturopathy", label: "Naturopathy", icon: <Wind className="size-4" /> },
  { key: "unani", label: "Unani", icon: <Flame className="size-4" /> },
  { key: "siddha", label: "Siddha", icon: <Flame className="size-4" /> },
  { key: "homeopathy", label: "Homoeopathy", icon: <FlaskConical className="size-4" /> },
];

const SYSTEM_COLORS: Record<string, string> = {
  ayurveda: "bg-green-50 text-green-800 border-green-200",
  homeopathy: "bg-purple-50 text-purple-800 border-purple-200",
  yoga: "bg-sky-50 text-sky-800 border-sky-200",
  naturopathy: "bg-teal-50 text-teal-800 border-teal-200",
  unani: "bg-amber-50 text-amber-800 border-amber-200",
  siddha: "bg-orange-50 text-orange-800 border-orange-200",
};

const SYSTEM_LABELS: Record<string, string> = {
  ayurveda: "Ayurveda",
  homeopathy: "Homoeopathy",
  yoga: "Yoga",
  naturopathy: "Naturopathy",
  unani: "Unani",
  siddha: "Siddha",
};

function SystemPill({ system }: { system: string }) {
  const cls = SYSTEM_COLORS[system] ?? "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {SYSTEM_LABELS[system] ?? system}
    </span>
  );
}

function ProgramCard({ program }: { program: AyushProgram }) {
  const practitioners = program.practitionerIds
    .map((id) => data.ayushPractitioners.find((p) => p.id === id))
    .filter((p): p is AyushPractitioner => !!p);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-2">
        <SystemPill system={program.system} />
        <span className="ml-auto text-xs text-muted-foreground">{program.days} days</span>
      </div>

      <div>
        <h3 className="font-display text-xl font-semibold leading-snug">{program.name}</h3>
        <EvidenceLabel label={program.evidenceLabel} className="mt-2" />
      </div>

      {/* Inclusions */}
      <ul className="space-y-1">
        {program.inclusions.map((inc) => (
          <li key={inc} className="flex gap-2 text-sm text-muted-foreground">
            <span className="mt-0.5 flex-shrink-0 text-primary">✓</span>
            {inc}
          </li>
        ))}
      </ul>

      {/* Safety note */}
      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
        ⚠ {program.safetyNote}
      </p>

      {/* Practitioners */}
      {practitioners.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Practitioners
          </p>
          <ul className="space-y-2">
            {practitioners.map((prac) => (
              <li key={prac.id} className="flex items-center gap-2 text-sm">
                <User className="size-4 flex-shrink-0 text-muted-foreground" />
                <span className="font-medium">{prac.name}</span>
                <span className="text-muted-foreground">— {prac.centre}</span>
                {prac.verified && (
                  <span
                    className="ml-auto flex items-center gap-0.5 text-xs text-green-700"
                    title={`Verified with ${prac.registry}`}
                  >
                    <ShieldCheck className="size-3.5" />
                    {prac.registry}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto pt-2 border-t">
        <Link
          to="/quote"
          search={{ treatment: program.treatmentId }}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Request a quote <ArrowRight className="size-4" />
        </Link>
      </div>
    </Card>
  );
}

function CentresList() {
  // Group practitioners by centre
  const centreMap = new Map<string, AyushPractitioner[]>();
  for (const p of data.ayushPractitioners) {
    const list = centreMap.get(p.centre) ?? [];
    list.push(p);
    centreMap.set(p.centre, list);
  }

  return (
    <div className="space-y-4">
      {[...centreMap.entries()].map(([centre, practitioners]) => {
        const systems = [...new Set(practitioners.map((p) => p.system))];
        return (
          <Card key={centre} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {systems.map((s) => (
                <SystemPill key={s} system={s} />
              ))}
            </div>
            <h3 className="font-display text-lg font-semibold">{centre}</h3>
            <ul className="space-y-1">
              {practitioners.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="size-4 flex-shrink-0" />
                  <span>{p.name}</span>
                  {p.verified && (
                    <span className="ml-auto flex items-center gap-0.5 text-xs text-green-700">
                      <ShieldCheck className="size-3.5" />
                      {p.registry}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

function AyushPage() {
  const [activeTab, setActiveTab] = useState<SystemFilter>("all");
  const [view, setView] = useState<"programmes" | "centres">("programmes");

  const filteredPrograms = data.ayushPrograms.filter(
    (p) => activeTab === "all" || p.system === activeTab || (activeTab === "yoga" && p.system === "naturopathy"),
  );

  // Deduplicate tabs: only show tabs that have data
  const availableSystems = new Set(data.ayushPrograms.map((p) => p.system));
  const visibleTabs = SYSTEM_TABS.filter(
    (t) => t.key === "all" || availableSystems.has(t.key) || (t.key === "yoga" && availableSystems.has("naturopathy")),
  );

  return (
    <PageShell>
      <PageTitle
        eyebrow="AYUSH"
        title="Traditional Indian Medicine Centres"
        intro="Ayurveda, Yoga, Naturopathy, Unani, Siddha and Homoeopathy programmes from verified practitioners across India. Every programme shows its evidence label and safety note."
      />

      {/* Disclaimer */}
      <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <strong>Information only.</strong> These programmes are traditional wellness services, not
        replacements for allopathic medical care. Consult your primary physician before beginning any
        AYUSH programme, especially if you are on medication.
      </div>

      {/* View toggle */}
      <div className="mb-4 flex gap-2">
        <button
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${view === "programmes" ? "bg-primary text-primary-foreground" : "border hover:bg-muted"}`}
          onClick={() => setView("programmes")}
        >
          Programmes
        </button>
        <button
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${view === "centres" ? "bg-primary text-primary-foreground" : "border hover:bg-muted"}`}
          onClick={() => setView("centres")}
        >
          Centres
        </button>
      </div>

      {/* System filter tabs */}
      {view === "programmes" && (
        <div className="mb-6 flex flex-wrap gap-2" role="tablist">
          {visibleTabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input hover:bg-muted"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Count */}
      {view === "programmes" && (
        <p className="mb-4 text-sm text-muted-foreground">
          {filteredPrograms.length} programme{filteredPrograms.length !== 1 ? "s" : ""}
          {activeTab !== "all" ? ` in ${SYSTEM_LABELS[activeTab] ?? activeTab}` : " across all systems"}
        </p>
      )}

      {/* Content */}
      {view === "programmes" ? (
        filteredPrograms.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No programmes found for this system.
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {filteredPrograms.map((p) => (
              <li key={p.id}>
                <ProgramCard program={p} />
              </li>
            ))}
          </ul>
        )
      ) : (
        <CentresList />
      )}

      {/* CTA */}
      <div className="mt-10 rounded-xl border bg-muted/40 p-6 text-center">
        <p className="mb-3 text-muted-foreground">
          Interested in an AYUSH programme? Request a free quote and a practitioner will reply.
        </p>
        <Link
          to="/quote"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Get a free AYUSH quote <ArrowRight className="size-4" />
        </Link>
      </div>
    </PageShell>
  );
}
