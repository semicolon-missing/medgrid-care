import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { User, LogOut, FileText, Shield } from "lucide-react";
import { PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { meta } from "@/data";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "My profile | MedGrid" },
      { name: "description", content: "View and update your MedGrid patient profile." },
    ],
  }),
  component: ProfilePage,
});

interface Patient {
  id: number;
  name: string;
  email: string;
  country?: string;
  language?: string;
  created_at?: string;
}

function ProfilePage() {
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", country: "", language: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const token = typeof window !== "undefined" ? localStorage.getItem("medgrid_token") : null;

  useEffect(() => {
    if (!token) {
      navigate({ to: "/login" });
      return;
    }
    // Try API first, fall back to localStorage cache
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error("Unauthorized");
        return r.json();
      })
      .then((data) => {
        setPatient(data.patient ?? data);
        setForm({
          name: data.patient?.name ?? data.name ?? "",
          country: data.patient?.country ?? data.country ?? "",
          language: data.patient?.language ?? data.language ?? "",
        });
      })
      .catch(() => {
        // Fall back to cached data
        const cached = localStorage.getItem("medgrid_patient");
        if (cached) {
          const p = JSON.parse(cached) as Patient;
          setPatient(p);
          setForm({ name: p.name ?? "", country: p.country ?? "", language: p.language ?? "" });
          setFetchError("Showing cached profile (API unavailable).");
        } else {
          navigate({ to: "/login" });
        }
      });
  }, [token, navigate]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Update failed.");
        return;
      }
      const updated = json.patient ?? json;
      setPatient((p) => ({ ...(p as Patient), ...updated }));
      localStorage.setItem("medgrid_patient", JSON.stringify({ ...patient, ...updated }));
      setSuccess("Profile updated.");
      setEditing(false);
    } catch {
      setError("Network error. Changes not saved.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("medgrid_token");
    localStorage.removeItem("medgrid_patient");
    window.dispatchEvent(new Event("medgrid-auth-change"));
    navigate({ to: "/" });
  }

  if (!patient) {
    return (
      <PageShell className="max-w-lg">
        <p className="text-center text-muted-foreground">Loading…</p>
      </PageShell>
    );
  }

  const initials = patient.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <PageShell className="max-w-lg">
      <PageTitle title="My profile" intro="Manage your MedGrid patient account." />

      {fetchError && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">{fetchError}</p>
      )}

      {/* Avatar card */}
      <div className="mb-6 flex items-center gap-4 rounded-xl border bg-muted/40 px-5 py-4">
        <div className="grid size-14 place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="truncate font-semibold">{patient.name}</p>
          <p className="truncate text-sm text-muted-foreground">{patient.email}</p>
          {patient.created_at && (
            <p className="text-xs text-muted-foreground">
              Joined {new Date(patient.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
            </p>
          )}
        </div>
        <Badge variant="secondary" className="shrink-0">
          <Shield className="mr-1 size-3" /> Patient
        </Badge>
      </div>

      {!editing ? (
        <div className="space-y-4">
          <dl className="rounded-xl border divide-y">
            {[
              { label: "Full name", value: patient.name },
              { label: "Email", value: patient.email },
              { label: "Country", value: patient.country || "—" },
              { label: "Language", value: patient.language || "—" },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between px-4 py-3">
                <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditing(true)} variant="outline" size="sm">
              <User className="mr-2 size-4" /> Edit profile
            </Button>
            <Link to="/quote-status" className="inline-flex">
              <Button variant="outline" size="sm">
                <FileText className="mr-2 size-4" /> My quotes
              </Button>
            </Link>
            <Button onClick={handleLogout} variant="ghost" size="sm" className="text-destructive hover:text-destructive">
              <LogOut className="mr-2 size-4" /> Sign out
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Full name</label>
            <input
              type="text"
              className={fieldClass}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Country</label>
            <select
              className={fieldClass}
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
            >
              <option value="">— select —</option>
              {meta.countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Preferred language</label>
            <select
              className={fieldClass}
              value={form.language}
              onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
            >
              {meta.languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {success && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{success}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : "Save changes"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </PageShell>
  );
}
