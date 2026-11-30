import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search } from "lucide-react";
import { EnquiryDetail } from "@/components/medgrid/EnquiryDetail";
import { Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export const Route = createFileRoute("/quote-status")({
  validateSearch: (s: Record<string, unknown>): { id?: string | undefined } => ({
    id: typeof s["id"] === "string" && s["id"] ? s["id"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Track your quote | MedGrid" }] }),
  component: TrackPage,
});

function TrackPage() {
  const { id } = Route.useSearch();
  const navigate = useNavigate({ from: "/quote-status" });
  const [ref, setRef] = useState(id ?? "");
  const q = useQuery({ queryKey: ["enquiry", id], queryFn: () => api.enquiry(id!), enabled: !!id });

  return (
    <PageShell>
      <PageTitle
        eyebrow="Quotes"
        title="Track your quote"
        intro="Enter the reference you received, for example MG-7K2Q9P."
      />
      <form
        className="mb-8 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ref.trim()) navigate({ search: { id: ref.trim().toUpperCase() } });
        }}
      >
        <input
          aria-label="Reference"
          className={fieldClass}
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="MG-XXXXXX"
        />
        <Button type="submit">
          <Search className="size-4" /> Find
        </Button>
      </form>
      {q.isLoading && <p className="text-muted-foreground">Loading…</p>}
      {q.isError && <Notice tone="error">{(q.error as Error).message}</Notice>}
      {q.data && <EnquiryDetail e={q.data} />}
    </PageShell>
  );
}
