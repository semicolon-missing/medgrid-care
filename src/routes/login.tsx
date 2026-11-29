import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { User, ShieldCheck } from "lucide-react";
import { PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button } from "@/components/ui/button";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const DEMO_EMPLOYEE_PASSWORD = "medgrid2024";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in | MedGrid" },
      { name: "description", content: "Sign in to your MedGrid patient or employee account." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [loginType, setLoginType] = useState<"patient" | "employee">("patient");
  const [form, setForm] = useState({ email: "", password: "" });
  const [employeePassword, setEmployeePassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function handlePatientSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.email || !form.password) {
      setError("Email and password are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Login failed.");
        return;
      }
      localStorage.removeItem("medgrid_employee");
      localStorage.setItem("medgrid_token", json.token);
      localStorage.setItem("medgrid_patient", JSON.stringify(json.patient));
      window.dispatchEvent(new Event("medgrid-auth-change"));
      navigate({ to: "/profile" });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleEmployeeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (employeePassword === DEMO_EMPLOYEE_PASSWORD) {
      localStorage.removeItem("medgrid_token");
      localStorage.removeItem("medgrid_patient");
      localStorage.setItem("medgrid_employee", "true");
      window.dispatchEvent(new Event("medgrid-auth-change"));
      navigate({ to: "/admin" });
    } else {
      setError("Incorrect employee password.");
    }
  }

  return (
    <PageShell className="max-w-md">
      <PageTitle title="Sign in" intro="Choose patient or employee access to continue." />

      <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={loginType === "patient"}
          onClick={() => {
            setLoginType("patient");
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            loginType === "patient"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="size-4" />
          Patient
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={loginType === "employee"}
          onClick={() => {
            setLoginType("employee");
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            loginType === "employee"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ShieldCheck className="size-4" />
          Employee
        </button>
      </div>

      {loginType === "patient" ? (
        <>
          <form onSubmit={handlePatientSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Email</label>
              <input
                type="email"
                className={fieldClass}
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Password</label>
              <input
                type="password"
                className={fieldClass}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in as patient"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don't have an account?{" "}
            <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
              Register
            </Link>
          </p>
        </>
      ) : (
        <form onSubmit={handleEmployeeSubmit} className="space-y-4">
          <div>
            <label htmlFor="employee-pw" className="mb-1 block text-sm font-medium">
              Employee password
            </label>
            <input
              id="employee-pw"
              type="password"
              className={fieldClass}
              value={employeePassword}
              onChange={(e) => {
                setEmployeePassword(e.target.value);
                setError(null);
              }}
              autoComplete="current-password"
              required
            />
          </div>
          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full">
            Sign in as employee
          </Button>
          <p className="text-center text-xs text-muted-foreground">Demo employee password: {DEMO_EMPLOYEE_PASSWORD}</p>
        </form>
      )}
    </PageShell>
  );
}
