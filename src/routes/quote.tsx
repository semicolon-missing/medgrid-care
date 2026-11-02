import { createFileRoute } from "@tanstack/react-router";
import { RouteError } from "@/components/medgrid/RouteError";

export const Route = createFileRoute("/quote")({
  head: () => ({
    meta: [
      { title: "Free quote | MedGrid" },
      { name: "description", content: "Request a free quote in your language. Submission is simulated." },
      { property: "og:title", content: "Free quote | MedGrid" },
      { property: "og:description", content: "Request a free quote in your language. Submission is simulated." },
    ],
  }),
  errorComponent: RouteError,
  component: QuotePage,
});

// Placeholder: full page is built in the next step.
function QuotePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Free quote</h1>
      <p className="mt-2 text-muted-foreground">Request a free quote in your language. Submission is simulated.</p>
    </main>
  );
}
