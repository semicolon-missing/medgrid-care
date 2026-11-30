import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  FileText,
  Leaf,
  MessageSquareQuote,
  Plane,
  Search,
  Stethoscope,
} from "lucide-react";
import courtyard from "@/assets/medgrid-courtyard.jpg";
import { PageShell } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import { AYUSH_SYSTEMS, ayushCentres, data, hospitals, SYSTEM_LABEL } from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "MedGrid: verified hospitals and AYUSH care in India" }] }),
  component: HomePage,
});

const QUICK = ["knee replacement", "cataract", "panchakarma", "yoga", "homoeopathy"];

function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const hs = hospitals();
  const people = [...data.doctors, ...data.ayushPractitioners];
  const checked = people.filter((p) => p.verificationLevel >= 3).length;
  const cities = new Set(data.facilities.map((h) => h.city)).size;

  return (
    <>
      <section className="relative overflow-hidden border-b bg-ink text-ink-foreground">
        <img
          src={courtyard}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-35"
          width={1600}
          height={900}
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30"
          aria-hidden
        />
        <div className="relative mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-ink-foreground/70">
            Plan · Book · Heal — Allopathy and AYUSH in one place
          </p>
          <h1 className="max-w-2xl font-display text-4xl font-semibold leading-[1.05] md:text-6xl">
            Care in India, checked before you travel.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-foreground/80">
            Find verified hospitals and AYUSH centres, compare itemised packages, see how fresh each
            listing is, and get a free quote in your language.
          </p>
          <form
            role="search"
            className="mt-8 flex max-w-xl gap-2 rounded-full bg-background p-1.5 shadow-card"
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/treatments", search: { q: q.trim() || undefined } });
            }}
          >
            <label htmlFor="home-search" className="sr-only">
              Search by treatment or system of medicine
            </label>
            <Search className="ml-3 size-5 self-center text-muted-foreground" aria-hidden />
            <input
              id="home-search"
              data-testid="home-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Treatment or system, e.g. “knee” or “ayurveda”"
              className="min-w-0 flex-1 bg-transparent px-1 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button type="submit" className={cn(buttonVariants(), "rounded-full px-5")}>
              Search
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK.map((s) => (
              <Link
                key={s}
                to="/treatments"
                search={{ q: s }}
                className="rounded-full border border-ink-foreground/30 px-3 py-1 text-sm text-ink-foreground/90 hover:bg-ink-foreground/10"
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <PageShell>
        <section aria-labelledby="caps">
          <h2 id="caps" className="font-display text-3xl font-semibold">
            One platform. Four capabilities.
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Capability
              to="/treatments"
              icon={<Search className="size-5" />}
              title="Discover"
              text="Search by treatment or system of medicine. Compare itemised packages and see capacity bands."
            />
            <Capability
              to="/quote"
              icon={<MessageSquareQuote className="size-5" />}
              title="Quote"
              text="A free quote in your language. Consent comes before any record is shared."
            />
            <Capability
              to="/travel"
              icon={<Plane className="size-5" />}
              title="Travel help"
              text="Medical and AYUSH visa guidance, stay, airport transfer and interpreters through partners."
            />
            <Capability
              to="/synopsis"
              icon={<FileText className="size-5" />}
              title="Synopsis"
              text="A one-page case summary sent to the receiving hospital before the patient arrives."
            />
          </div>
        </section>

        <section className="mt-14 grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="font-display text-2xl font-semibold">What you can trust, and why</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <Fact>
                <strong>Every record shows its source and the time</strong> it was recorded —{" "}
                {hs.length} hospitals and {ayushCentres().length} AYUSH centres across {cities}{" "}
                cities.
              </Fact>
              <Fact>
                <strong>Doctors carry a verification level</strong> from L0 (unverified) to L4
                (institution-attested): {checked} of {people.length} are registry-checked or better.
              </Fact>
              <Fact>
                <strong>Every AYUSH programme carries an evidence label</strong>, from
                “RCT-supported” to “No evidence cited”.
              </Fact>
              <Fact>
                <strong>
                  Hospitals are ranked on travel time, capability, capacity and past reliability.
                </strong>{" "}
                Insurance and ability to pay are never read.
              </Fact>
              <Fact>
                <strong>Every share of your records is logged</strong>, and nothing is shared
                without your consent.
              </Fact>
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/compare" className={buttonVariants({ variant: "outline" })}>
                Compare two hospitals
              </Link>
              <Link to="/quote" className={buttonVariants()}>
                Get a free quote <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
          <div className="rounded-xl border bg-evidence/40 p-5 shadow-card">
            <Leaf className="size-6 text-evidence-foreground" aria-hidden />
            <h2 className="mt-2 font-display text-2xl font-semibold">
              AYUSH: India’s traditional healing
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Explore Ayurveda, Yoga and Naturopathy, Unani, Siddha and Homoeopathy alongside
              conventional care, with registered practitioners and an honest evidence label on every
              programme.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {AYUSH_SYSTEMS.map((s) => (
                <Link
                  key={s}
                  to="/ayush"
                  search={{ system: s }}
                  className="rounded-full border border-evidence-foreground/30 bg-background px-3 py-1 text-xs font-semibold text-evidence-foreground hover:bg-evidence"
                >
                  {SYSTEM_LABEL[s]}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-14 rounded-xl border bg-card p-6 shadow-card">
          <div className="grid gap-6 md:grid-cols-4">
            <Stat value="USD 8.7 bn" label="India medical value travel market, 2025" />
            <Stat value="USD 16.2 bn" label="Projected market size, 2030" />
            <Stat value="≈13%" label="Expected annual growth (CAGR)" />
            <Stat value="10th of 46" label="Medical Tourism Index 2020–21" />
          </div>
          <p className="mt-4 text-[11px] text-muted-foreground">
            Source: Press Information Bureau, Government of India, “Medical and wellness tourism in
            India”, May 2026.
          </p>
        </section>

        <section className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-ink p-6 text-ink-foreground">
          <div className="flex items-start gap-3">
            <Stethoscope className="mt-1 size-6 shrink-0" aria-hidden />
            <div>
              <p className="font-display text-xl font-semibold">
                Plain-code rules decide. AI never diagnoses.
              </p>
              <p className="text-sm text-ink-foreground/75">
                See the rules engine, the scoring formula and the 18-entity database behind every
                page.
              </p>
            </div>
          </div>
          <Link to="/about" className={cn(buttonVariants({ variant: "secondary" }))}>
            How MedGrid works
          </Link>
        </section>
      </PageShell>
    </>
  );
}

function Capability({
  to,
  icon,
  title,
  text,
}: {
  to: "/treatments" | "/quote" | "/travel" | "/synopsis";
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col rounded-xl border bg-card p-5 shadow-card transition-colors hover:border-primary/40"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-secondary text-secondary-foreground">
        {icon}
      </span>
      <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">{text}</p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-primary group-hover:underline">
        Open →
      </p>
    </Link>
  );
}

function Fact({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold text-primary">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
