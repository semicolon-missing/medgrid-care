import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { LogOut, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageShell } from "@/components/medgrid/ui";
import { fieldClass } from "@/components/medgrid/ui";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const ADMIN_KEY = "medgrid-admin-2024";
const DEMO_PASSWORD = "medgrid2024";

type QuoteStatus = "received" | "under_review" | "quote_ready" | "declined";

interface AdminQuote {
  id: number;
  reference_id?: string;
  name: string;
  country: string;
  language: string;
  treatment_id: string;
  treatment_name?: string;
  package_id?: string;
  message?: string;
  status: QuoteStatus | string;
  consent_given: boolean;
  simulated: boolean;
  created_at: string;
  admin_reply?: string;
  admin_replied_at?: string;
  admin_name?: string;
}

const STATUS_LABELS: Record<string, string> = {
  received: "Received",
  under_review: "Under Review",
  quote_ready: "Quote Ready",
  declined: "Declined",
  // legacy keys from backend
  reviewed: "Under Review",
  quoted: "Quote Ready",
};

function statusBadge(status: string) {
  const label = STATUS_LABELS[status] ?? status;
  const variants: Record<string, string> = {
    received: "bg-blue-100 text-blue-800",
    reviewed: "bg-yellow-100 text-yellow-800",
    under_review: "bg-yellow-100 text-yellow-800",
    quoted: "bg-green-100 text-green-800",
    quote_ready: "bg-green-100 text-green-800",
    declined: "bg-red-100 text-red-800",
  };
  const cls = variants[status] ?? "bg-gray-100 text-gray-800";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

// ── Login gate ──────────────────────────────────────────────────────────────

function LoginGate({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pw === DEMO_PASSWORD) {
      onLogin();
    } else {
      setErr("Incorrect password.");
    }
  }

  return (
    <PageShell>
      <div className="mx-auto mt-20 max-w-sm">
        <h1 className="mb-6 font-display text-3xl font-semibold text-center">Employee Login</h1>
        <form onSubmit={handleSubmit} className="rounded-xl border bg-card p-6 shadow-card space-y-4">
          <div>
            <label htmlFor="admin-pw" className="mb-1 block text-sm font-medium">
              Password
            </label>
            <input
              id="admin-pw"
              type="password"
              className={fieldClass}
              value={pw}
              autoFocus
              onChange={(e) => { setPw(e.target.value); setErr(""); }}
            />
            {err && <p className="mt-1 text-sm text-destructive">{err}</p>}
          </div>
          <Button type="submit" className="w-full">
            Sign in
          </Button>
          <p className="text-center text-xs text-muted-foreground">Demo password: {DEMO_PASSWORD}</p>
        </form>
      </div>
    </PageShell>
  );
}

// ── Reply modal ─────────────────────────────────────────────────────────────

interface ReplyModalProps {
  quote: AdminQuote;
  onClose: () => void;
  onSuccess: () => void;
}

function ReplyModal({ quote, onClose, onSuccess }: ReplyModalProps) {
  const [adminReply, setAdminReply] = useState(quote.admin_reply ?? "");
  const [adminName, setAdminName] = useState(quote.admin_name ?? "Admin");
  const [status, setStatus] = useState<string>(
    quote.status === "received" ? "under_review" : quote.status,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (adminReply.trim().length < 10) {
      setError("Reply must be at least 10 characters.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/admin/quotes/${quote.id}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": ADMIN_KEY,
        },
        body: JSON.stringify({ adminReply: adminReply.trim(), adminName, status }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
      }
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Reply to {quote.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-1 rounded-lg bg-muted/40 px-4 py-3 text-sm">
          <p><span className="font-medium">Treatment:</span> {quote.treatment_name ?? quote.treatment_id}</p>
          <p><span className="font-medium">Country:</span> {quote.country}</p>
          {quote.message && (
            <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{quote.message}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Admin reply *</label>
            <textarea
              rows={5}
              className={`${fieldClass} h-auto py-2`}
              value={adminReply}
              onChange={(e) => setAdminReply(e.target.value)}
              placeholder="Write your reply here (min. 10 characters)…"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Update status</label>
            <select
              className={fieldClass}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="under_review">Under Review</option>
              <option value="quote_ready">Quote Ready</option>
              <option value="declined">Declined</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Admin name</label>
            <input
              className={fieldClass}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              <Send className="mr-2 size-4" />
              {submitting ? "Sending…" : "Send reply"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Stats row ───────────────────────────────────────────────────────────────

function StatsRow({ quotes }: { quotes: AdminQuote[] }) {
  const total = quotes.length;
  const pending = quotes.filter((q) => q.status === "received").length;
  const replied = quotes.filter((q) =>
    ["under_review", "reviewed", "quote_ready", "quoted"].includes(q.status),
  ).length;
  const declined = quotes.filter((q) => q.status === "declined").length;

  const stats = [
    { label: "Total quotes", value: total, color: "text-foreground" },
    { label: "Pending", value: pending, color: "text-blue-600" },
    { label: "Replied", value: replied, color: "text-green-600" },
    { label: "Declined", value: declined, color: "text-red-600" },
  ];

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-xl border bg-card p-4 shadow-card text-center">
          <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

// ── Dashboard ───────────────────────────────────────────────────────────────

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [replyTarget, setReplyTarget] = useState<AdminQuote | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

  const fetchQuotes = useCallback(async () => {
    setFetchError("");
    try {
      const res = await fetch(`${API_BASE}/admin/quotes`, {
        headers: { "x-admin-key": ADMIN_KEY },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json() as { quotes?: AdminQuote[] } | AdminQuote[];
      const list = Array.isArray(json) ? json : (json.quotes ?? []);
      setQuotes(list);
    } catch (err: unknown) {
      setFetchError(
        err instanceof Error
          ? `Could not load quotes: ${err.message}`
          : "Could not connect to server.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchQuotes();
    const id = setInterval(() => { void fetchQuotes(); }, 30_000);
    return () => clearInterval(id);
  }, [fetchQuotes]);

  function handleReplySuccess() {
    setReplyTarget(null);
    setSuccessMsg("Reply sent successfully.");
    void fetchQuotes();
    setTimeout(() => setSuccessMsg(""), 4000);
  }

  return (
    <PageShell className="max-w-7xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">MedGrid Employee Dashboard</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => { void fetchQuotes(); }}>
            <RefreshCw className="mr-1.5 size-4" />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={onLogout}>
            <LogOut className="mr-1.5 size-4" />
            Logout
          </Button>
        </div>
      </div>

      {/* Stats */}
      {!loading && !fetchError && <StatsRow quotes={quotes} />}

      {/* Success banner */}
      {successMsg && (
        <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
          {successMsg}
        </div>
      )}

      {/* Error */}
      {fetchError && (
        <div className="mb-4 rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {fetchError}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="py-16 text-center text-muted-foreground">Loading quotes…</div>
      )}

      {/* Table */}
      {!loading && !fetchError && (
        <div className="rounded-xl border bg-card shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  {["Reference ID", "Patient", "Treatment", "Country", "Status", "Submitted", "Actions"].map(
                    (h) => (
                      <th key={h} className="px-4 py-3 font-medium text-muted-foreground">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {quotes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      No quote requests yet.
                    </td>
                  </tr>
                ) : (
                  quotes.map((q) => (
                    <tr key={q.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {q.reference_id ?? `#${q.id}`}
                      </td>
                      <td className="px-4 py-3 font-medium">{q.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {q.treatment_name ?? q.treatment_id}
                      </td>
                      <td className="px-4 py-3">{q.country}</td>
                      <td className="px-4 py-3">{statusBadge(q.status)}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDate(q.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReplyTarget(q)}
                        >
                          Reply
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reply modal */}
      {replyTarget && (
        <ReplyModal
          quote={replyTarget}
          onClose={() => setReplyTarget(null)}
          onSuccess={handleReplySuccess}
        />
      )}
    </PageShell>
  );
}

// ── Page root ───────────────────────────────────────────────────────────────

function AdminPage() {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("medgrid_employee") === "true") {
      setAuthed(true);
    }
  }, []);

  function handleLogin() {
    localStorage.removeItem("medgrid_token");
    localStorage.removeItem("medgrid_patient");
    localStorage.setItem("medgrid_employee", "true");
    window.dispatchEvent(new Event("medgrid-auth-change"));
    setAuthed(true);
  }

  function handleLogout() {
    localStorage.removeItem("medgrid_employee");
    window.dispatchEvent(new Event("medgrid-auth-change"));
    setAuthed(false);
    navigate({ to: "/login" });
  }

  if (!authed) {
    return <LoginGate onLogin={handleLogin} />;
  }

  return <Dashboard onLogout={handleLogout} />;
}
