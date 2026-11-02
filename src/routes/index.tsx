import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, BadgeCheck, Leaf, Search, Siren, Stethoscope } from "lucide-react";
import courtyard from "@/assets/medgrid-courtyard.jpg";
import { RouteError } from "@/components/medgrid/RouteError";
import { PageShell } from "@/components/medgrid/ui";
import { buttonVariants } from "@/components/ui/button";
import { data, meta } from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MedGrid: verified hospitals and AYUSH care in India" },
      {
        name: "description",
        content:
          "Search treatments, compare hospital packages side by side and request a free quote. Allopathy, Ayurveda and homeopathy. Demo data.",
      },
      { property: "og:title", content: "MedGrid: verified hospitals and AYUSH care in India" },
      {
        property: "og:description",
        content: "Search, compare and get a free quote for care in India, with an SOS button on every page. Demo data.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: RouteError,
  component: HomePage,
});

const QUICK_SEARCHES = ["knee replacement", "panchakarma", "cataract", "homeopathy"];

function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const verifiedHospitals = data.hospitals.filter((h) => h.verified).length;
  const verifiedPractitioners = data.ayushPractitioners.filter((p) => p.verified).length;
  const cities = new Set(data.hospitals.map((h) => h.city)).size;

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
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-ink-foreground/70">
            Allopathy · Ayurveda · Homeopathy
          </p>
          <h1 className="max-w-2xl font-display text-4xl font-semibold leading-[1.05] md:text-6xl">
            Care in India, checked before you travel.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-foreground/80">
            Find verified hospitals and registered AYUSH practitioners, compare itemized packages, and ask for a free
            quote in your language.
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
              Search treatments
            </label>
            <Search className="ml-3 size-5 self-center text-muted-foreground" aria-hidden />
            <input
              id="home-search"
              data-testid="home-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Try “knee replacement” or “panchakarma”"
              className="min-w-0 flex-1 bg-transparent px-1 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button type="submit" className={cn(buttonVariants(), "rounded-full px-5")}>
              Search
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_SEARCHES.map((s) => (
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
        <div className="grid gap-4 md:grid-cols-3">
          <SystemCard
            icon={<Stethoscope className="size-5" />}
            title="Allopathy"
            text="Surgery and hospital care at accredited hospitals, with itemized packages you can compare."
            count={`${data.treatments.filter((t) => t.system === "allopathy").length} treatments`}
          />
          <SystemCard
            icon={<Leaf className="size-5" />}
            title="Ayurveda"
            text="Traditional practice programs with registered practitioners. Every program shows an evidence label."
            count={`${data.ayushPrograms.filter((a) => a.system === "ayurveda").length} programs`}
          />
          <SystemCard
            icon={<Leaf className="size-5" />}
            title="Homeopathy"
            text="Consultation programs with registered homeopaths. Every program shows an evidence label."
            count={`${data.ayushPrograms.filter((a) => a.system === "homeopathy").length} programs`}
          />
        </div>

        <section className="mt-12 grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="font-display text-2xl font-semibold">What we check</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-3">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-verified-foreground" />
                <span>
                  <strong>{verifiedHospitals} of {data.hospitals.length} hospitals</strong> across {cities} cities
                  checked against accreditation registries.
                </span>
              </li>
              <li className="flex gap-3">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-verified-foreground" />
                <span>
                  <strong>{verifiedPractitioners} of {data.ayushPractitioners.length} AYUSH practitioners</strong>{" "}
                  checked against the NCISM and NCH registers.
                </span>
              </li>
              <li className="flex gap-3">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-verified-foreground" />
                <span>Every price is labelled as an assumption until the hospital confirms it.</span>
              </li>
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
          <div className="rounded-xl border-2 border-sos/30 bg-sos-soft p-5">
            <Siren className="size-6 text-sos" aria-hidden />
            <h2 className="mt-2 font-display text-2xl font-semibold">In an emergency</h2>
            <p className="mt-2 text-sm text-foreground/80">
              Press SOS at the top of any page. You will see the emergency number ({meta.emergency.number}) and the
              best-fit emergency room straight away.
            </p>
            <Link to="/sos" className="mt-4 inline-flex text-sm font-semibold text-sos underline underline-offset-4">
              Open SOS
            </Link>
          </div>
        </section>
      </PageShell>
    </>
  );
}

function SystemCard({ icon, title, text, count }: { icon: React.ReactNode; title: string; text: string; count: string }) {
  return (
    <Link
      to="/treatments"
      search={{ q: title.toLowerCase() }}
      className="group rounded-xl border bg-card p-5 shadow-card transition-colors hover:border-primary/40"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-secondary text-secondary-foreground">{icon}</span>
      <h2 className="mt-3 font-display text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-primary">{count} →</p>
    </Link>
  );
}
