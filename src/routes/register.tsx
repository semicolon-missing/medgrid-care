import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";
import { data } from "@/data";
import { api } from "@/lib/api";
import { signInPatient } from "@/lib/session";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Create an account | MedGrid" }] }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    country: "",
    language: "English",
    phone: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const r = await api.register(form);
      signInPatient(r.token, r.patient);
      navigate({ to: "/profile" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageShell className="max-w-md">
      <PageTitle
        title="Create an account"
        intro="Keep your enquiries, quotes and case summaries in one place."
      />
      <form onSubmit={submit} className="space-y-4">
        <Field id="r-name" label="Full name">
          <input
            id="r-name"
            className={fieldClass}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            required
          />
        </Field>
        <Field id="r-email" label="Email">
          <input
            id="r-email"
            type="email"
            className={fieldClass}
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            autoComplete="email"
            required
          />
        </Field>
        <Field id="r-password" label="Password (6+ characters)">
          <input
            id="r-password"
            type="password"
            className={fieldClass}
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            autoComplete="new-password"
            minLength={6}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="r-country" label="Country">
            <select
              id="r-country"
              className={fieldClass}
              value={form.country}
              onChange={(e) => set("country", e.target.value)}
            >
              <option value="">Choose…</option>
              {data.meta.countries.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field id="r-language" label="Language">
            <select
              id="r-language"
              className={fieldClass}
              value={form.language}
              onChange={(e) => set("language", e.target.value)}
            >
              {data.meta.languages.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field id="r-phone" label="Phone (optional)">
          <input
            id="r-phone"
            className={fieldClass}
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </PageShell>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
