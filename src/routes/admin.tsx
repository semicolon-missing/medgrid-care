import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity,
  ClipboardList,
  Gauge,
  LogOut,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ScrollText,
} from "lucide-react";
import type { EnquiryView } from "@shared/types";
import { CapacityBadge } from "@/components/medgrid/labels";
import { Card, Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { data, formatDate, getTreatment, refreshCatalog } from "@/data";
import { api, ApiError } from "@/lib/api";
import { signOut, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { EnquiryDetail } from "@/components/medgrid/EnquiryDetail";

type Tab = "enquiries" | "capacity" | "audit" | "measures";
type Search = { tab?: Tab | undefined; ref?: string | undefined };

export const Route = createFileRoute("/admin")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: ["enquiries", "capacity", "audit", "measures"].includes(String(s["tab"]))
      ? (s["tab"] as Tab)
      : undefined,
    ref: typeof s["ref"] === "string" && s["ref"] ? s["ref"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Coordinator console | MedGrid" }] }),
  component: AdminPage,
});

const STATUS: Record<string, { label: string; cls: string }> = {
  records_requested: { label: "Records requested", cls: "bg-amber-100 text-amber-900" },
  quote_issued: { label: "Quote issued", cls: "bg-sky-100 text-sky-900" },
  teleconsult_scheduled: { label: "Teleconsult booked", cls: "bg-indigo-100 text-indigo-900" },
  suitable: { label: "Suitable", cls: "bg-emerald-100 text-emerald-900" },
  second_opinion_offered: { label: "Second opinion", cls: "bg-rose-100 text-rose-900" },
  treated: { label: "Treated", cls: "bg-zinc-200 text-zinc-900" },
};

function AdminPage() {
  const session = useSession();
  const navigate = useNavigate({ from: "/admin" });
  const { tab = "enquiries", ref } = Route.useSearch();
  if (session.role !== "staff") {
    return (
      <PageShell className="max-w-md">
        <PageTitle
          title="Coordinator console"
          intro="For the MedGrid care and verification team."
        />
        <Link to="/login" search={{ as: "staff" }} className={buttonVariants()}>
          Sign in as coordinator
        </Link>
      </PageShell>
    );
  }
  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "enquiries", label: "Enquiries", icon: <ClipboardList className="size-4" /> },
    { key: "capacity", label: "Capacity updates", icon: <MessageCircle className="size-4" /> },
    { key: "audit", label: "Share log", icon: <ScrollText className="size-4" /> },
    { key: "measures", label: "Measures", icon: <Activity className="size-4" /> },
  ];
  return (
    <PageShell className="max-w-7xl">
      <PageTitle eyebrow={`Signed in as ${session.name}`} title="Coordinator console">
        <div className="flex gap-2">
          <ResetButton />
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              signOut();
              navigate({ to: "/login" });
            }}
          >
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </PageTitle>
      <div className="mb-6 flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => navigate({ search: { tab: t.key } })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium",
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-muted",
            )}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      {tab === "enquiries" && (ref ? <CaseView reference={ref} /> : <EnquiryList />)}
      {tab === "capacity" && <CapacityPanel />}
      {tab === "audit" && <AuditPanel />}
      {tab === "measures" && <MeasuresPanel />}
    </PageShell>
  );
}

function ResetButton() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: api.admin.reset,
    onSuccess: async () => {
      await refreshCatalog();
      await qc.invalidateQueries();
    },
  });
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={m.isPending}
      onClick={() => {
        if (
          confirm(
            "Reset the demo? This reloads the sample data and deletes all enquiries, synopses and patient accounts.",
          )
        )
          m.mutate();
      }}
    >
      <RotateCcw className="size-4" />{" "}
      {m.isPending ? "Resetting…" : m.isSuccess ? "Reset done" : "Reset demo data"}
    </Button>
  );
}

function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, cls: "bg-muted" };
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", s.cls)}>
      {s.label}
    </span>
  );
}

function EnquiryList() {
  const q = useQuery({
    queryKey: ["admin-enquiries"],
    queryFn: api.admin.enquiries,
    refetchInterval: 15000,
  });
  const list = q.data?.enquiries ?? [];
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {list.length} enquir{list.length === 1 ? "y" : "ies"} · refreshes every 15 s
        </p>
        <Button variant="ghost" size="sm" onClick={() => q.refetch()}>
          <RefreshCw className="size-4" /> Refresh
        </Button>
      </div>
      {q.isError && (
        <Notice tone="error" className="m-4">
          {(q.error as Error).message}
        </Notice>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-muted-foreground">
              {["Reference", "Patient", "Treatment", "Language", "Status", "Received", ""].map(
                (h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {list.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  No enquiries yet. Send one from the Free quote page.
                </td>
              </tr>
            )}
            {list.map((e) => (
              <tr key={e.reference} className="hover:bg-muted/20">
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">{e.reference}</td>
                <td className="px-4 py-2.5">
                  {e.name}
                  <span className="block text-xs text-muted-foreground">{e.country}</span>
                </td>
                <td className="px-4 py-2.5">{getTreatment(e.treatmentId)?.name}</td>
                <td className="px-4 py-2.5">{e.language}</td>
                <td className="px-4 py-2.5">
                  <StatusPill status={e.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                  {formatDate(e.createdAt, true)}
                </td>
                <td className="px-4 py-2.5">
                  <Link
                    to="/admin"
                    search={{ tab: "enquiries", ref: e.reference }}
                    className={buttonVariants({ size: "sm", variant: "outline" })}
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function CaseView({ reference }: { reference: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-enquiry", reference],
    queryFn: () => api.admin.enquiry(reference),
  });
  const refresh = (v?: EnquiryView) => {
    if (v) qc.setQueryData(["enquiry", reference], v);
    void qc.invalidateQueries({ queryKey: ["admin-enquiry", reference] });
    void qc.invalidateQueries({ queryKey: ["admin-enquiries"] });
  };
  if (q.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (q.isError) return <Notice tone="error">{(q.error as Error).message}</Notice>;
  const { enquiry: e, audit } = q.data!;
  return (
    <div className="space-y-6">
      <Link
        to="/admin"
        search={{ tab: "enquiries" }}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← All enquiries
      </Link>
      <Actions e={e} onDone={refresh} />
      <EnquiryDetail e={e} staffView />
      <Card>
        <h2 className="font-display text-lg font-semibold">Share log for this case</h2>
        <AuditTable entries={audit} />
      </Card>
    </div>
  );
}

function Actions({ e, onDone }: { e: EnquiryView; onDone: (v?: EnquiryView) => void }) {
  const [note, setNote] = useState("");
  const [at, setAt] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16),
  );
  const [doctor, setDoctor] = useState("");
  const [bill, setBill] = useState(e.quote ? String(Math.round(e.quote.amountUSD * 1.04)) : "");
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<EnquiryView>) => {
    setError(null);
    try {
      onDone(await fn());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    }
  };
  const canTele = ["quote_issued", "teleconsult_scheduled"].includes(e.status);
  return (
    <Card className="border-primary/30 bg-secondary/30">
      <h2 className="font-display text-lg font-semibold">Coordinator actions</h2>
      <p className="text-xs text-muted-foreground">
        Every action is written to the share log with your name and the time.
      </p>
      {error && (
        <Notice tone="error" className="mt-3">
          {error}
        </Notice>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-4">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Message the patient</p>
          <textarea
            className={cn(fieldClass, "h-20 py-2")}
            value={note}
            onChange={(x) => setNote(x.target.value)}
            placeholder="e.g. We have shared your records with the hospital…"
          />
          <Button
            size="sm"
            disabled={!note.trim()}
            onClick={() => run(() => api.admin.reply(e.reference, note)).then(() => setNote(""))}
          >
            Send note
          </Button>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold">1 · Book teleconsultation</p>
          <input
            type="datetime-local"
            className={fieldClass}
            value={at}
            onChange={(x) => setAt(x.target.value)}
            disabled={!canTele}
          />
          <Button
            size="sm"
            disabled={!canTele}
            onClick={() =>
              run(() => api.admin.teleconsult(e.reference, new Date(at).toISOString()))
            }
            data-testid="book-teleconsult"
          >
            Book
          </Button>
          {!canTele && (
            <p className="text-xs text-muted-foreground">Available once the quote is issued.</p>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold">2 · Doctor's decision</p>
          <input
            className={fieldClass}
            value={doctor}
            onChange={(x) => setDoctor(x.target.value)}
            placeholder="Doctor's name"
            disabled={e.status !== "teleconsult_scheduled"}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={e.status !== "teleconsult_scheduled" || !doctor.trim()}
              onClick={() => run(() => api.admin.decision(e.reference, "suitable", doctor))}
              data-testid="decision-suitable"
            >
              Suitable
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={e.status !== "teleconsult_scheduled" || !doctor.trim()}
              onClick={() => run(() => api.admin.decision(e.reference, "declined", doctor))}
            >
              Declined
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            The doctor decides; the software only records it. If declined, a second opinion is
            offered.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold">3 · Final bill check (Eq. 3.1)</p>
          <input
            type="number"
            min={1}
            className={fieldClass}
            value={bill}
            onChange={(x) => setBill(x.target.value)}
            disabled={e.status !== "suitable"}
            placeholder="Final bill, USD"
          />
          <Button
            size="sm"
            disabled={e.status !== "suitable" || !(Number(bill) > 0)}
            onClick={() => run(() => api.admin.finalBill(e.reference, Number(bill)))}
            data-testid="final-bill"
          >
            Record bill
          </Button>
          {e.variancePct != null && (
            <p className="text-xs">
              V = {e.variancePct.toFixed(2)}% · {e.withinBand ? "within band" : "outside band"}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function AuditTable({
  entries,
}: {
  entries: {
    id: number;
    at: string;
    actor: string;
    actorRole: string;
    action: string;
    entityId: string;
    details: string;
  }[];
}) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-xs" data-testid="audit-table">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {["Time", "Who", "Action", "Record", "Details"].map((h) => (
              <th key={h} className="px-2 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {entries.map((a) => (
            <tr key={a.id} className="align-top">
              <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                {formatDate(a.at, true)}
              </td>
              <td className="px-2 py-1.5">
                {a.actor}
                <span className="block text-muted-foreground">{a.actorRole}</span>
              </td>
              <td className="px-2 py-1.5 font-mono font-semibold">{a.action}</td>
              <td className="px-2 py-1.5 font-mono">{a.entityId}</td>
              <td className="px-2 py-1.5 text-muted-foreground">{a.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AuditPanel() {
  const q = useQuery({ queryKey: ["audit"], queryFn: api.admin.audit, refetchInterval: 15000 });
  return (
    <Card>
      <h2 className="font-display text-lg font-semibold">Share log (latest 200)</h2>
      <p className="text-sm text-muted-foreground">
        Every consent, record share, quote, synopsis and coordinator action, with time and identity.
      </p>
      {q.isError && (
        <Notice tone="error" className="mt-3">
          {(q.error as Error).message}
        </Notice>
      )}
      {q.data && <AuditTable entries={q.data.entries} />}
    </Card>
  );
}

function CapacityPanel() {
  const qc = useQueryClient();
  const [, force] = useState(0);
  const [facilityId, setFacilityId] = useState(data.facilities[0]!.id);
  const [band, setBand] = useState("medium");
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => api.admin.capacity(facilityId, band, note),
    onSuccess: async () => {
      await refreshCatalog();
      await qc.invalidateQueries({ queryKey: ["ranking"] });
      setNote("");
      force((n) => n + 1);
    },
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit">
        <h2 className="font-display text-lg font-semibold">Record a capacity update</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          In the pilot, hospital coordinators send their capacity band on WhatsApp. Enter one here.
          It feeds the capacity score A(h) at once.
        </p>
        <div className="mt-4 space-y-3">
          <select
            aria-label="Facility"
            className={fieldClass}
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
          >
            {data.facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}, {f.city}
              </option>
            ))}
          </select>
          <select
            aria-label="Band"
            className={fieldClass}
            value={band}
            onChange={(e) => setBand(e.target.value)}
          >
            {["high", "medium", "low", "full"].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <input
            aria-label="Message"
            className={fieldClass}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder='e.g. "Ortho ward 70% full this week"'
          />
          {m.isError && <Notice tone="error">{(m.error as Error).message}</Notice>}
          {m.isSuccess && <Notice tone="ok">Saved. Rankings now use the new band.</Notice>}
          <Button onClick={() => m.mutate()} disabled={m.isPending}>
            Save update
          </Button>
        </div>
      </Card>
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Facility</th>
              <th className="px-4 py-2.5 font-medium">Latest band</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.facilities.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-2">
                  {f.name}
                  <span className="block text-xs text-muted-foreground">
                    {f.city} · {f.kind === "hospital" ? "Hospital" : "AYUSH centre"}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <CapacityBadge capacity={f.capacity} detail />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function MeasuresPanel() {
  const q = useQuery({
    queryKey: ["measures"],
    queryFn: api.admin.measures,
    refetchInterval: 15000,
  });
  if (q.isError) return <Notice tone="error">{(q.error as Error).message}</Notice>;
  const m = q.data;
  const fmt = (v: number | null | undefined, unit: string) => (v == null ? "—" : `${v}${unit}`);
  const tiles = [
    {
      label: "Quote reply time",
      value: fmt(m?.avgQuoteReplyMinutes, " min"),
      hint: "Average from enquiry to free quote",
    },
    {
      label: "Data freshness",
      value: fmt(m?.dataFreshnessPct, "%"),
      hint: "Providers with a capacity update in the last 72 h",
    },
    {
      label: "Verification coverage",
      value: fmt(m?.verificationCoveragePct, "%"),
      hint: "Doctors and practitioners at L3 or L4",
    },
    {
      label: "Quote-to-bill variance",
      value: fmt(m?.meanAbsVariancePct, "%"),
      hint: "Mean |V| across treated cases (Eq. 3.1)",
    },
    {
      label: "Time-to-Right-Care",
      value: fmt(m?.avgTimeToRightCareHours, " h"),
      hint: "Enquiry to doctor's confirmation",
    },
    {
      label: "Shares logged",
      value: String(m?.sharesLogged ?? "—"),
      hint: `${m?.enquiries ?? 0} enquiries · ${m?.quotesIssued ?? 0} quotes issued`,
    },
  ];
  return (
    <div>
      <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
        <Gauge className="mr-1 inline size-4" aria-hidden />
        The pilot measures from the report (§3.4.3), computed live from the database.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label}>
            <p className="text-sm text-muted-foreground">{t.label}</p>
            <p className="mt-1 font-display text-4xl font-semibold tabular-nums">{t.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
