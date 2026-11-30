import { createFileRoute } from "@tanstack/react-router";
import { Car, Check, Home, Info, Languages, Plane } from "lucide-react";
import type { TravelGuidance } from "@shared/types";
import { SourceStamp } from "@/components/medgrid/labels";
import { Card, Notice, PageShell, PageTitle } from "@/components/medgrid/ui";
import { data } from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/travel")({
  head: () => ({ meta: [{ title: "Travel help | MedGrid" }] }),
  component: TravelPage,
});

function TravelPage() {
  const by = (c: TravelGuidance["category"]) => data.travelGuidance.filter((t) => t.category === c);
  return (
    <PageShell>
      <PageTitle
        eyebrow="Travel help"
        title="Planning your medical journey"
        intro="Visa and AYUSH visa guidance, stay, airport transfer and interpreters through partners."
      />
      <Notice className="mb-8 flex items-start gap-3">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <span>
          {data.meta.travelDisclaimer} Visa guidance is information that partners confirm for each
          patient; rules are set by the Government of India and may change.
        </span>
      </Notice>
      <div className="space-y-12">
        <Section
          icon={<Plane className="size-5 text-primary" />}
          title="Visa options"
          items={by("visa")}
          cols="md:grid-cols-3"
        />
        <Section
          icon={<Home className="size-5 text-primary" />}
          title="Stay"
          items={by("stay")}
          cols="md:grid-cols-2"
        />
        <Section
          icon={<Car className="size-5 text-primary" />}
          title="Airport transfer and local travel"
          items={by("transfer")}
          cols="md:grid-cols-2"
        />
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Languages className="size-5 text-primary" aria-hidden />
            <h2 className="font-display text-2xl font-semibold">Interpreters</h2>
          </div>
          <Card>
            <p className="text-sm text-muted-foreground">
              Your free quote is written in the language you choose. During the pilot, interpreters
              for consultations are arranged through partners on request; ask for one in your quote
              message.
            </p>
          </Card>
        </section>
      </div>
    </PageShell>
  );
}

function Section({
  icon,
  title,
  items,
  cols,
}: {
  icon: React.ReactNode;
  title: string;
  items: TravelGuidance[];
  cols: string;
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
      </div>
      <div className={cn("grid gap-4", cols)}>
        {items.map((v) => (
          <Card
            key={v.id}
            className={cn(
              "flex flex-col",
              v.isAyush && "border-evidence-foreground/30 bg-evidence/30",
            )}
          >
            {v.isAyush && (
              <span className="mb-2 inline-block w-fit rounded-full bg-evidence px-2.5 py-0.5 text-xs font-semibold text-evidence-foreground">
                AYUSH systems
              </span>
            )}
            <h3 className="font-display text-lg font-semibold">{v.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{v.summary}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {v.points.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <SourceStamp className="mt-4" sourceId={v.sourceId} recordedAt={v.recordedAt} />
          </Card>
        ))}
      </div>
    </section>
  );
}
