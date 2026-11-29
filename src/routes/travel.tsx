import { createFileRoute } from "@tanstack/react-router";
import { Check, Info, Plane, Home, Car } from "lucide-react";
import { RouteError } from "@/components/medgrid/RouteError";
import { Card, PageShell, PageTitle } from "@/components/medgrid/ui";
import { data } from "@/data";

export const Route = createFileRoute("/travel")({
  head: () => ({
    meta: [
      { title: "Travel help | MedGrid" },
      { name: "description", content: "Visa (including the AYUSH visa), stay and transfer guidance for patients." },
      { property: "og:title", content: "Travel help | MedGrid" },
      { property: "og:description", content: "Visa (including the AYUSH visa), stay and transfer guidance for patients." },
    ],
  }),
  errorComponent: RouteError,
  component: TravelPage,
});

function TravelPage() {
  const { travelHelp } = data;

  return (
    <PageShell>
      <PageTitle
        eyebrow="Travel assistance"
        title="Planning your medical journey"
        intro="Guidance on medical and AYUSH visas, post-treatment accommodation, and local transport in India."
      />

      <div className="mb-8 flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-foreground">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>{travelHelp.disclaimer}</p>
      </div>

      <div className="space-y-12">
        {/* Visa Section */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Plane className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-semibold">Visa options</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {travelHelp.visa.map((v) => (
              <Card
                key={v.id}
                className={v.isAyush ? "border-evidence/60 bg-evidence/20" : ""}
              >
                {v.isAyush && (
                  <span className="mb-2 inline-block rounded-full bg-evidence px-2.5 py-0.5 text-xs font-semibold text-evidence-foreground">
                    Traditional systems
                  </span>
                )}
                <h3 className="font-display text-lg font-semibold">{v.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{v.summary}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {v.points.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-verified-foreground" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>

        {/* Accommodation Section */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Home className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-semibold">Accommodation and stay</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {travelHelp.stay.map((s) => (
              <Card key={s.id}>
                <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.summary}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {s.points.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-verified-foreground" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>

        {/* Transfers Section */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Car className="size-5 text-primary" />
            <h2 className="font-display text-2xl font-semibold">Local transit and transfers</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {travelHelp.transfer.map((t) => (
              <Card key={t.id}>
                <h3 className="font-display text-lg font-semibold">{t.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t.summary}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {t.points.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-verified-foreground" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
