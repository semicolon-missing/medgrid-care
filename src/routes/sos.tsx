import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RouteError, FeatureBoundary } from "@/components/medgrid/RouteError";
import { SosFlow } from "@/features/sos";
import { data, meta } from "@/data";
import { useDemoMode } from "@/lib/demo-mode";

export const Route = createFileRoute("/sos")({
  head: () => ({
    meta: [
      { title: "SOS | MedGrid" },
      {
        name: "description",
        content: "Emergency help: call the emergency number and see the best-fit ER. Demo flow is simulated.",
      },
      { property: "og:title", content: "SOS | MedGrid" },
      {
        property: "og:description",
        content: "Emergency number, best-fit ER, ER card and simulated ambulance.",
      },
    ],
  }),
  errorComponent: RouteError,
  component: SosPage,
});

function SosPage() {
  const navigate = useNavigate();
  const demo = useDemoMode();
  const fallback = (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <a
        href={`tel:${meta.emergency.number}`}
        className="inline-flex rounded-full bg-sos px-6 py-3 text-lg font-extrabold text-sos-foreground"
      >
        Call {meta.emergency.number}
      </a>
      <p className="mt-3 text-sm text-muted-foreground">The SOS screen failed to load. Call the emergency number.</p>
    </div>
  );
  return (
    <FeatureBoundary fallback={fallback}>
      <SosFlow
        hospitals={data.hospitals}
        ambulances={data.ambulances}
        emergency={meta.emergency}
        patientLocation={meta.demo.patientLocation}
        patient={{ label: meta.demo.quotePrefill.name, language: meta.demo.quotePrefill.language }}
        seed={meta.demo.ambulanceSeed}
        demo={demo}
        onCancel={() => navigate({ to: "/" })}
      />
    </FeatureBoundary>
  );
}
