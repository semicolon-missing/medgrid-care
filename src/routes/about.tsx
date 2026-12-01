import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Database, Monitor, Server } from "lucide-react";
import { Card, PageShell, PageTitle } from "@/components/medgrid/ui";
import { data } from "@/data";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "How MedGrid works | MedGrid" }] }),
  component: AboutPage,
});

const GROUPS: { name: string; tables: string[] }[] = [
  {
    name: "Providers",
    tables: [
      "facilities",
      "capacity_updates",
      "doctors",
      "ayush_practitioners",
      "treatments",
      "packages",
      "ayush_programs",
      "travel_guidance",
    ],
  },
  { name: "Trust", tables: ["data_sources", "verification_levels", "evidence_labels"] },
  { name: "Cases", tables: ["patients", "enquiries", "patient_records", "synopses"] },
  { name: "Consent and audit", tables: ["consents", "audit_log"] },
  { name: "Configuration", tables: ["system_config"] },
];

const JOURNEY = [
  {
    stage: "1. Inquire",
    status: "Demonstrated",
    items:
      "Enquiry, consented record sharing, free quote, teleconsultation, doctor's suitability decision",
    where: "/quote",
  },
  {
    stage: "2. Prepare",
    status: "Proposed",
    items: "Care plan, deposit in escrow, visa letter, travel booking",
    where: null,
  },
  {
    stage: "3. Treat",
    status: "Demonstrated",
    items: "Synopsis before arrival, cost-band check, final bill check (Eq. 3.1)",
    where: "/synopsis",
  },
  {
    stage: "4. Recover",
    status: "Proposed",
    items: "Recovery stay, return trip, follow-up care, warning-sign check",
    where: null,
  },
  {
    stage: "5. Support layers",
    status: "Demonstrated",
    items: "Prediction engine (Ridge Eq. 2.2 + conformal band), audit trail, pilot measures",
    where: "/quote",
  },
] as const;

const TESTS: [string, string, string, string][] = [
  [
    "T1",
    "Discover",
    "Search by a treatment",
    "Treatments → search “knee”: ranked hospitals with itemised packages and capacity bands",
  ],
  [
    "T2",
    "Discover",
    "Search by an AYUSH system",
    "Treatments → filter “Ayurveda”: programmes with evidence labels",
  ],
  ["T3", "Trust", "Open any record", "Every card shows “Source · Recorded <date>”"],
  [
    "T4",
    "Trust",
    "View doctors at L0 and L4",
    "Dr. P. Sen (L0 · Unverified), Dr. A. Sharma (L4 · Institution-attested)",
  ],
  [
    "T5",
    "Quotes",
    "Submit without consent",
    "Untick consent and send: “No record was shared”, nothing stored",
  ],
  [
    "T6",
    "Quotes",
    "Submit incomplete records",
    "Untick a record: missing files are requested in the patient's language",
  ],
  [
    "T7",
    "Quotes",
    "Complete records with consent",
    "Free quote letter issued in the chosen language",
  ],
  [
    "T8",
    "Scoring",
    "Change insurance and payment fields",
    "Unit test: hospital scores are identical",
  ],
  ["T9", "Rules", "Run the same case twice", "Unit test: identical output"],
  [
    "T10",
    "Synopsis",
    "Generate a synopsis",
    "One-page summary; generation and share both in the log",
  ],
  ["T11", "Audit", "Share a record", "Coordinator console → Share log: time and identity"],
  [
    "T12",
    "Database",
    "CRUD on each entity",
    "API test suite exercises all 18 tables with foreign keys on",
  ],
  [
    "T13",
    "Prediction",
    "Deterministic Ridge estimate",
    "Same input to POST /api/predict/estimate yields identical estimate & band",
  ],
  [
    "T14",
    "Fairness",
    "No forbidden features",
    "Insurance, income, ability to pay & nationality excluded from features and rejected with HTTP 400",
  ],
  [
    "T15",
    "Calibration",
    "Estimate inside conformal band",
    "Predicted USD cost lies inside [band_low_usd, band_high_usd] and matches Python within 1e-6",
  ],
];

const STACK = [
  ["Node.js", "JavaScript runtime for the server and API"],
  ["Express.js", "The single API that all three modules call"],
  ["React", "Interface of the Discover, Quotes and Synopsis modules"],
  ["HTML and CSS", "Structure and styling (Tailwind CSS)"],
  ["SQLite", "Embedded database holding the 18 data entities (node:sqlite)"],
];

const ROADMAP = [
  [
    "T1",
    "Validate",
    "Interview hospitals, AYUSH centres and facilitators; verify competitors; settle legal questions on fees and data transfer.",
  ],
  [
    "T2",
    "Pilot build",
    "Real verified listings for one city and real quotes; capacity updates from pilot hospitals by WhatsApp.",
  ],
  ["T3", "Launch", "Limited launch; measure quote reply time and quote-to-bill variance."],
  [
    "T4",
    "Monitor",
    "Track Time-to-Right-Care, data freshness and verification coverage; safety review of the rules.",
  ],
  [
    "T5",
    "Expand",
    "More AYUSH systems, insurance portability, airport transfers and a human Command Center for SOS.",
  ],
];

const TEAM = [
  "Himanshu Singhal",
  "Prince Sharma",
  "Aashutosh Singh Parihar",
  "Vivek Kumar Pandey",
  "Shaik Ayesha Tahseen",
  "Vishal",
];

function AboutPage() {
  const health = useQuery({ queryKey: ["health"], queryFn: api.health, refetchInterval: 10000 });
  const counts = health.data?.database.counts ?? {};
  const w = data.meta.scoringWeights;

  return (
    <PageShell>
      <PageTitle
        eyebrow="How MedGrid works"
        title="Three modules, one API, one database"
        intro="This page maps the project report to what is running right now. Every number below comes live from the API."
      />

      <section aria-labelledby="arch">
        <h2 id="arch" className="mb-4 font-display text-2xl font-semibold">
          Architecture (Figure 2.2)
        </h2>
        <div className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <Tier
            icon={<Monitor className="size-5" />}
            title="React web app"
            lines={["Discover", "Quotes", "Synopsis"]}
          />
          <Arrow />
          <Tier
            icon={<Server className="size-5" />}
            title="One API · Node.js + Express"
            lines={[
              "Rules engine",
              "Hospital scoring",
              "Trust and verification",
              "Consent and audit log",
            ]}
          />
          <Arrow />
          <Tier
            icon={<Database className="size-5" />}
            title={`SQLite · ${health.data?.database.entities ?? 18} entities`}
            lines={[
              health.isError
                ? "API offline"
                : health.data
                  ? `API ${health.data.status} · ${health.data.database.file}`
                  : "Checking…",
            ]}
          />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-1 font-display text-2xl font-semibold">
          The 18 data entities (Table 2.5), with live row counts
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Counts refresh every 10 seconds. Send a quote and watch enquiries, records, consents and
          the audit log grow.
        </p>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <Card key={g.name}>
              <h3 className="text-sm font-bold uppercase tracking-wider text-primary">{g.name}</h3>
              <ul className="mt-2 divide-y text-sm" data-testid="entity-counts">
                {g.tables.map((t) => (
                  <li key={t} className="flex justify-between py-1.5">
                    <code className="text-xs">{t}</code>
                    <span className="tabular-nums font-semibold">{counts[t] ?? "…"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl font-semibold">
            Decide: plain-code rules (Figure 2.3)
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rules can be tested and reviewed by clinicians. AI never diagnoses and takes no medical
            decisions.
          </p>
          <ol className="mt-4 space-y-2 text-sm">
            <FlowStep n="R1" title="Consent given?" no="Stop. Nothing is stored or shared." />
            <FlowStep
              n="R2"
              title="Records complete?"
              no="Request the missing files in the patient's language."
            />
            <FlowStep
              n="R3"
              title="Issue the free quote"
              no={null}
              yes="Quote letter in the chosen language; consented records shared and logged."
            />
            <FlowStep
              n="Dr"
              title="Teleconsultation: is the treatment suitable?"
              no="Doctor declines → offer a second opinion."
              yes="The doctor decides, not the software."
            />
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            Source: <code>server/engine/rules.ts</code>
          </p>
        </Card>
        <Card>
          <h2 className="font-display text-2xl font-semibold">
            Route: hospital scoring (Equation 2.1)
          </h2>
          <p className="mt-3 rounded-lg bg-muted p-3 text-center font-mono text-sm">
            S(h) = {w.travel}·T(h) + {w.capability}·C(h) + {w.capacity}·A(h) + {w.reliability}·R(h)
          </p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li>
              <strong>T</strong> travel time from the arrival airport: 1 at the door, 0 at 8 hours
            </li>
            <li>
              <strong>C</strong> capability: specialty match, accreditation and the best doctor
              verification level
            </li>
            <li>
              <strong>A</strong> capacity band (high 1 · medium 0.66 · low 0.33 · full 0; stale
              counts as 0.5)
            </li>
            <li>
              <strong>R</strong> past reliability: share of past cases billed inside the quoted band
            </li>
          </ul>
          <p className="mt-3 rounded-lg border border-primary/30 bg-secondary/40 p-3 text-sm">
            <strong>Fairness:</strong> the scorer copies only the treatment and arrival airport from
            a case. Insurance and ability to pay never reach the formula (test T8).
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Weights live in <code>system_config</code>. Source:{" "}
            <code>server/engine/scoring.ts</code>
          </p>
        </Card>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 font-display text-2xl font-semibold">Trust: what each label means</h2>
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <h3 className="font-semibold">Doctor verification (Table 2.3)</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {data.verificationLevels.map((l) => (
                <li key={l.level}>
                  <strong>
                    {l.code} {l.label}.
                  </strong>{" "}
                  <span className="text-muted-foreground">{l.description}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h3 className="font-semibold">AYUSH evidence labels</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {data.evidenceLabels.map((e) => (
                <li key={e.id}>
                  <strong>{e.label}.</strong>{" "}
                  <span className="text-muted-foreground">{e.description}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h3 className="font-semibold">Data sources ({data.dataSources.length})</h3>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {data.dataSources.map((s) => (
                <li key={s.id}>{s.name}</li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 font-display text-2xl font-semibold">Patient journey (Table 2.1)</h2>
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Stage</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Main elements</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {JOURNEY.map((j) => (
                <tr key={j.stage}>
                  <td className="px-4 py-2.5 font-semibold">
                    {j.where ? (
                      <Link to={j.where} className="text-primary underline underline-offset-2">
                        {j.stage}
                      </Link>
                    ) : (
                      j.stage
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-semibold",
                        j.status === "Demonstrated"
                          ? "bg-verified text-verified-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {j.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{j.items}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-1 font-display text-2xl font-semibold">Test cases (Table 3.2)</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          All twelve run automatically with <code className="rounded bg-muted px-1">npm test</code>,
          against the real API and a fresh database. Here is where to see each one in the app.
        </p>
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                {["ID", "Module", "Test", "See it live"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {TESTS.map(([id, mod, test, where]) => (
                <tr key={id}>
                  <td className="px-4 py-2 font-mono font-semibold">{id}</td>
                  <td className="px-4 py-2">{mod}</td>
                  <td className="px-4 py-2">{test}</td>
                  <td className="px-4 py-2 text-muted-foreground">{where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <h2 className="font-display text-xl font-semibold">Tools (Table 3.1)</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {STACK.map(([k, v]) => (
              <div key={k}>
                <dt className="font-semibold">{k}</dt>
                <dd className="text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="font-display text-xl font-semibold">Roadmap</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {ROADMAP.map(([k, phase, text]) => (
              <li key={k} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                  {k}
                </span>
                <span>
                  <strong>{phase}.</strong> <span className="text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <section className="mt-12 rounded-xl bg-ink p-6 text-ink-foreground">
        <h2 className="font-display text-xl font-semibold">Team</h2>
        <p className="mt-1 text-sm text-ink-foreground/75">
          Faculty of Technology, University of Delhi · B.Tech Computer Science &amp; Engineering
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {TEAM.map((n) => (
            <li key={n} className="rounded-full border border-ink-foreground/30 px-3 py-1 text-sm">
              {n}
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}

function Tier({ icon, title, lines }: { icon: React.ReactNode; title: string; lines: string[] }) {
  return (
    <Card className="flex flex-col">
      <span className="grid size-9 place-items-center rounded-lg bg-secondary text-secondary-foreground">
        {icon}
      </span>
      <h3 className="mt-2 font-semibold">{title}</h3>
      <ul className="mt-1 text-sm text-muted-foreground">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </Card>
  );
}

function Arrow() {
  return (
    <div className="grid place-items-center text-muted-foreground" aria-hidden>
      <ArrowRight className="hidden size-6 md:block" />
      <ArrowDown className="size-6 md:hidden" />
    </div>
  );
}

function FlowStep({
  n,
  title,
  no,
  yes,
}: {
  n: string;
  title: string;
  no: string | null;
  yes?: string;
}) {
  return (
    <li className="rounded-lg border p-3">
      <p className="font-semibold">
        <span className="mr-2 rounded bg-primary px-1.5 py-0.5 font-mono text-xs text-primary-foreground">
          {n}
        </span>
        {title}
      </p>
      {yes && <p className="mt-1 text-xs text-emerald-800">Yes → {yes}</p>}
      {no && <p className="mt-1 text-xs text-destructive">No → {no}</p>}
    </li>
  );
}
