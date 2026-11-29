import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { CheckCircle2, Clock, XCircle, MessageSquare, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/medgrid/ui";
import { SimulatedBadge } from "@/components/medgrid/labels";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api";

type QuoteStatus = "received" | "under_review" | "reviewed" | "quote_ready" | "quoted" | "declined";

interface QuoteStatusData {
  id: string;
  name: string;
  treatment_id: string;
  status: QuoteStatus | string;
  created_at: string;
  admin_reply?: string;
  admin_replied_at?: string;
  admin_name?: string;
  simulated: boolean;
}

type Search = { id?: string | undefined };

export const Route = createFileRoute("/quote-status")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    id: typeof s.id === "string" ? s.id : undefined,
  }),
  component: QuoteStatusPage,
});

const STATUS_INFO: Record<
  string,
  { label: string; icon: React.ReactNode; desc: string; color: string }
> = {
  received: {
    label: "Received",
    icon: <Clock className="size-5" />,
    desc: "Your request has been received and is waiting for a care coordinator to review it.",
    color: "text-blue-600",
  },
  under_review: {
    label: "Under Review",
    icon: <Clock className="size-5" />,
    desc: "A care coordinator is currently reviewing your request.",
    color: "text-yellow-600",
  },
  reviewed: {
    label: "Under Review",
    icon: <Clock className="size-5" />,
    desc: "A care coordinator is currently reviewing your request.",
    color: "text-yellow-600",
  },
  quote_ready: {
    label: "Quote Ready",
    icon: <CheckCircle2 className="size-5" />,
    desc: "Your quote is ready. See the reply below.",
    color: "text-green-600",
  },
  quoted: {
    label: "Quote Ready",
    icon: <CheckCircle2 className="size-5" />,
    desc: "Your quote is ready. See the reply below.",
    color: "text-green-600",
  },
  declined: {
    label: "Declined",
    icon: <XCircle className="size-5" />,
    desc: "Unfortunately this request could not be fulfilled. See the reply below.",
    color: "text-red-600",
  },
};

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function LookupForm({ onLookup }: { onLookup: (id: string) => void }) {
  const { id: searchId } = Route.useSearch();
  const [inputId, setInputId] = useState(searchId ?? "");
  const [err, setErr] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = inputId.trim();
    if (!trimmed) {
      setErr("Please enter your reference ID.");
      return;
    }
    setErr("");
    onLookup(trimmed);
  }

  // Auto-lookup if id is passed in URL
  useEffect(() => {
    if (searchId) onLookup(searchId);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <PageShell>
      <div className="mx-auto mt-12 max-w-md">
        <h1 className="mb-2 font-display text-3xl font-semibold">Track your quote</h1>
        <p className="mb-6 text-muted-foreground">
          Enter the reference ID from your submission confirmation to check the status.
        </p>
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border bg-card p-6 shadow-card space-y-4"
        >
          <div>
            <label htmlFor="ref-id" className="mb-1 block text-sm font-medium">
              Reference ID
            </label>
            <input
              id="ref-id"
              type="text"
              className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="e.g. quote_abc12345"
              value={inputId}
              autoFocus
              onChange={(e) => {
                setInputId(e.target.value);
                setErr("");
              }}
            />
            {err && <p className="mt-1 text-sm text-destructive">{err}</p>}
          </div>
          <Button type="submit" className="w-full">
            Check status
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Submitted a quote?{" "}
          <Link to="/quote" className="text-primary underline">
            Submit another
          </Link>
        </p>
      </div>
    </PageShell>
  );
}

function StatusCard({
  quote,
  onRefresh,
  refreshing,
}: {
  quote: QuoteStatusData;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const info = STATUS_INFO[quote.status] ?? {
    label: quote.status,
    icon: <Clock className="size-5" />,
    desc: "Status update pending.",
    color: "text-gray-600",
  };

  const hasReply =
    quote.admin_reply &&
    ["reviewed", "quoted", "quote_ready", "declined"].includes(quote.status);

  return (
    <PageShell>
      <div className="mx-auto mt-12 max-w-lg">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="font-display text-3xl font-semibold">Quote status</h1>
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 size-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <SimulatedBadge className="mb-4" label="Simulated submission" />

        <div className="rounded-xl border bg-card shadow-card divide-y overflow-hidden">
          {/* Status row */}
          <div className="flex items-start gap-3 p-5">
            <span className={`mt-0.5 flex-shrink-0 ${info.color}`}>{info.icon}</span>
            <div>
              <p className="font-semibold">{info.label}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{info.desc}</p>
            </div>
          </div>

          {/* Details */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
            <div>
              <dt className="text-muted-foreground">Reference</dt>
              <dd className="mt-0.5 font-mono font-medium">{quote.id}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="mt-0.5">{formatDate(quote.created_at)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd className="mt-0.5">{quote.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Treatment ID</dt>
              <dd className="mt-0.5 font-mono text-xs">{quote.treatment_id}</dd>
            </div>
          </dl>

          {/* Admin reply */}
          {hasReply && (
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare className="size-4 text-primary" />
                <span className="text-sm font-semibold">Reply from care coordinator</span>
                {quote.admin_replied_at && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDate(quote.admin_replied_at)}
                  </span>
                )}
              </div>
              {quote.admin_name && (
                <p className="mb-1.5 text-xs text-muted-foreground">
                  — {quote.admin_name}
                </p>
              )}
              <div className="rounded-lg bg-muted/50 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                {quote.admin_reply}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
          <Link to="/quote" className="text-primary underline">
            Submit another request
          </Link>
          <Link to="/treatments" className="text-primary underline">
            Browse treatments
          </Link>
        </div>
      </div>
    </PageShell>
  );
}

function QuoteStatusPage() {
  const { id: searchId } = Route.useSearch();
  const [lookedUp, setLookedUp] = useState<string | null>(searchId ?? null);
  const [quote, setQuote] = useState<QuoteStatusData | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function lookup(id: string) {
    setLoading(true);
    setFetchError("");
    setLookedUp(id);
    try {
      const res = await fetch(`${API_BASE}/quotes/${encodeURIComponent(id)}`);
      if (res.status === 404) {
        setFetchError(`No quote found with ID "${id}". Check your reference and try again.`);
        setQuote(null);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setQuote(await res.json());
    } catch {
      setFetchError("Could not reach the server. Please check your connection and try again.");
      setQuote(null);
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    if (!lookedUp) return;
    setRefreshing(true);
    try {
      const res = await fetch(`${API_BASE}/quotes/${encodeURIComponent(lookedUp)}`);
      if (res.ok) setQuote(await res.json());
    } finally {
      setRefreshing(false);
    }
  }

  // Show lookup form if we don't have a valid result yet
  if (!lookedUp || (!quote && !loading && !fetchError)) {
    if (!lookedUp) return <LookupForm onLookup={lookup} />;
  }

  if (loading) {
    return (
      <PageShell>
        <div className="py-20 text-center text-muted-foreground">Looking up your quote…</div>
      </PageShell>
    );
  }

  if (fetchError) {
    return (
      <PageShell>
        <div className="mx-auto mt-12 max-w-md">
          <div className="rounded-xl border bg-destructive/10 border-destructive/20 p-6 text-center">
            <XCircle className="mx-auto size-10 text-destructive mb-3" />
            <p className="font-semibold text-destructive">{fetchError}</p>
          </div>
          <div className="mt-4 text-center">
            <button
              type="button"
              className="text-primary underline text-sm"
              onClick={() => { setLookedUp(null); setFetchError(""); }}
            >
              Try a different ID
            </button>
          </div>
        </div>
      </PageShell>
    );
  }

  if (quote) {
    return <StatusCard quote={quote} onRefresh={refresh} refreshing={refreshing} />;
  }

  return <LookupForm onLookup={lookup} />;
}
