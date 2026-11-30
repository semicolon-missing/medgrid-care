import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { Card, Notice, PageShell, PageTitle, fieldClass } from "@/components/medgrid/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { data, formatDate, getTreatment } from "@/data";
import { api } from "@/lib/api";
import { signOut, updatePatient, useSession } from "@/lib/session";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "My account | MedGrid" }] }),
  component: ProfilePage,
});

const STATUS: Record<string, string> = {
  records_requested: "Waiting for records",
  quote_issued: "Free quote issued",
  teleconsult_scheduled: "Teleconsultation booked",
  suitable: "Doctor confirmed suitable",
  second_opinion_offered: "Second opinion offered",
  treated: "Treated · bill checked",
};

function ProfilePage() {
  const session = useSession();
  const navigate = useNavigate();
  if (session.role !== "patient") {
    return (
      <PageShell className="max-w-md">
        <PageTitle title="My account" />
        <Notice>
          <Link to="/login" className="font-semibold underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link to="/register" className="font-semibold underline">
            create an account
          </Link>{" "}
          to see your enquiries.
        </Notice>
      </PageShell>
    );
  }
  return (
    <PageShell>
      <PageTitle eyebrow="My account" title={`Hello, ${session.patient.name.split(" ")[0]}`}>
        <Button
          variant="outline"
          onClick={() => {
            signOut();
            navigate({ to: "/" });
          }}
        >
          <LogOut className="size-4" /> Sign out
        </Button>
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <MyEnquiries />
        <ProfileForm />
      </div>
    </PageShell>
  );
}

function MyEnquiries() {
  const q = useQuery({ queryKey: ["mine"], queryFn: api.myEnquiries });
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">My enquiries</h2>
        <Link to="/quote" className={buttonVariants({ size: "sm" })}>
          New free quote
        </Link>
      </div>
      {q.isError && (
        <Notice tone="error" className="mt-3">
          {(q.error as Error).message}
        </Notice>
      )}
      {q.data && q.data.enquiries.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">No enquiries yet.</p>
      )}
      <ul className="mt-3 divide-y">
        {q.data?.enquiries.map((e) => (
          <li
            key={e.reference}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <span>
              <span className="font-mono font-semibold">{e.reference}</span> ·{" "}
              {getTreatment(e.treatmentId)?.name}
              <span className="block text-xs text-muted-foreground">
                {STATUS[e.status]} · {formatDate(e.createdAt)}
              </span>
            </span>
            <Link
              to="/quote-status"
              search={{ id: e.reference }}
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              Open
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ProfileForm() {
  const session = useSession();
  const p = session.role === "patient" ? session.patient : null;
  const [form, setForm] = useState({
    name: p?.name ?? "",
    country: p?.country ?? "",
    language: p?.language ?? "English",
    phone: p?.phone ?? "",
  });
  const m = useMutation({
    mutationFn: () => api.updateMe(form),
    onSuccess: (r) => updatePatient(r.patient),
  });
  return (
    <Card>
      <h2 className="font-display text-xl font-semibold">Profile</h2>
      <p className="text-sm text-muted-foreground">{p?.email}</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <input
          aria-label="Name"
          className={fieldClass}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <select
          aria-label="Country"
          className={fieldClass}
          value={form.country}
          onChange={(e) => setForm({ ...form, country: e.target.value })}
        >
          <option value="">Country…</option>
          {data.meta.countries.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Language"
          className={fieldClass}
          value={form.language}
          onChange={(e) => setForm({ ...form, language: e.target.value })}
        >
          {data.meta.languages.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <input
          aria-label="Phone"
          className={fieldClass}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="Phone"
        />
        {m.isSuccess && <Notice tone="ok">Saved.</Notice>}
        {m.isError && <Notice tone="error">{(m.error as Error).message}</Notice>}
        <Button type="submit" disabled={m.isPending}>
          Save
        </Button>
      </form>
    </Card>
  );
}
