import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ShieldCheck, User } from "lucide-react";
import { Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { signInPatient, signInStaff } from "@/lib/session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { as?: "staff" | undefined } => ({
    as: s["as"] === "staff" ? "staff" : undefined,
  }),
  head: () => ({ meta: [{ title: "Sign in | MedGrid" }] }),
  component: LoginPage,
});

function LoginPage() {
  const { as } = Route.useSearch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"patient" | "staff">(as === "staff" ? "staff" : "patient");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [staffName, setStaffName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === "patient") {
        const r = await api.login(email, password);
        signInPatient(r.token, r.patient);
        navigate({ to: "/profile" });
      } else {
        const r = await api.staffLogin(staffName, password);
        signInStaff(r.token, r.name);
        navigate({ to: "/admin" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageShell className="max-w-md">
      <PageTitle
        title="Sign in"
        intro="Patients track their enquiries. Care coordinators manage cases in the coordinator console."
      />
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-1" role="tablist">
        {(["patient", "staff"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setError(null);
              setPassword("");
            }}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
              tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "patient" ? <User className="size-4" /> : <ShieldCheck className="size-4" />}
            {t === "patient" ? "Patient" : "Coordinator"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4">
        {tab === "patient" ? (
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              className={fieldClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
        ) : (
          <div>
            <label htmlFor="staff-name" className="mb-1 block text-sm font-medium">
              Your name (shown in the audit log)
            </label>
            <input
              id="staff-name"
              className={fieldClass}
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Priya, care coordinator"
            />
          </div>
        )}
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            {tab === "patient" ? "Password" : "Coordinator password"}
          </label>
          <input
            id="password"
            type="password"
            className={fieldClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Signing in…" : tab === "patient" ? "Sign in" : "Open coordinator console"}
        </Button>
        {tab === "staff" && (
          <p className="text-center text-xs text-muted-foreground">
            Demo deployments use the password set in <code>STAFF_PASSWORD</code> (default{" "}
            <code>medgrid2024</code>).
          </p>
        )}
      </form>
      {tab === "patient" && (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link
            to="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      )}
    </PageShell>
  );
}
