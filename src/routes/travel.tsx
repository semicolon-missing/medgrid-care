import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/medgrid/RouteError";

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

// Placeholder: full page is built in the next step.
function TravelPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Travel help</h1>
      <p className="mt-2 text-muted-foreground">Visa (including the AYUSH visa), stay and transfer guidance for patients.</p>
    </main>
  );
}
