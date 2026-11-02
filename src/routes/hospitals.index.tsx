import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/medgrid/RouteError";

export const Route = createFileRoute("/hospitals/")({
  head: () => ({
    meta: [
      { title: "Hospitals | MedGrid" },
      { name: "description", content: "Browse verified hospitals across India with simulated bed availability." },
      { property: "og:title", content: "Hospitals | MedGrid" },
      { property: "og:description", content: "Browse verified hospitals across India with simulated bed availability." },
    ],
  }),
  errorComponent: RouteError,
  component: HospitalsPage,
});

// Placeholder: full page is built in the next step.
function HospitalsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Hospitals</h1>
      <p className="mt-2 text-muted-foreground">Browse verified hospitals across India with simulated bed availability.</p>
    </main>
  );
}
