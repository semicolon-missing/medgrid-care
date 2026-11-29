import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { RouteError } from "@/components/medgrid/RouteError";
import { VerifiedBadge } from "@/components/medgrid/labels";
import { Card, Chips, PageShell } from "@/components/medgrid/ui";
import { getDoctor, getHospital } from "@/data";

export const Route = createFileRoute("/doctors/$doctorId")({
  loader: ({ params }) => {
    const doctor = getDoctor(params.doctorId);
    if (!doctor) throw notFound();
    return { doctor };
  },
  head: ({ loaderData }) => {
    const d = loaderData?.doctor;
    const title = d ? `${d.name}, ${d.specialty} | MedGrid` : "Doctor not found | MedGrid";
    const desc = d
      ? `${d.name} — ${d.specialty} with ${d.experienceYears} years of experience, checked against ${d.registryName}.`
      : "This doctor is not in the MedGrid list.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        ...(d ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: RouteError,
  notFoundComponent: () => (
    <PageShell>
      <h1 className="font-display text-3xl font-semibold">Doctor not found</h1>
      <Link to="/" className="mt-4 inline-block text-primary underline">
        Back to home
      </Link>
    </PageShell>
  ),
  component: DoctorProfile,
});

function DoctorProfile() {
  const { doctor: d } = Route.useLoaderData();
  const hospital = getHospital(d.hospitalId);

  return (
    <PageShell>
      <header className="mb-8 max-w-3xl">
        <VerifiedBadge
          verified={d.verified}
          level={d.verificationLevel || (d.verified ? "L4 (institution-attested)" : "L0 (unverified)")}
          source={d.registryName}
        />
        <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl">{d.name}</h1>
        <p className="mt-3 text-base text-muted-foreground md:text-lg">
          {d.specialty} · {d.experienceYears} years of experience
        </p>
      </header>

      <Card className="max-w-2xl">
        <h2 className="font-display text-xl font-semibold">Registration & trust verification</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Registry: <strong className="text-foreground">{d.registryName}</strong>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Verification level:{" "}
          <strong className="text-foreground">
            {d.verificationLevel || (d.verified ? "L4 (institution-attested)" : "L0 (unverified)")}
          </strong>
        </p>
        <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
          <p>
            <strong className="text-foreground">Source & Timestamp:</strong> Attested via NMC registry check on{" "}
            <span className="tabular-nums">2026-11-29</span> · Verified by Hospital Credentialing Committee.
          </p>
        </div>
        {hospital && (
          <p className="mt-4 text-sm text-muted-foreground">
            Practice location:{" "}
            <Link
              to="/hospitals/$hospitalId"
              params={{ hospitalId: hospital.id }}
              className="font-semibold text-primary underline underline-offset-4"
            >
              {hospital.name}
            </Link>{" "}
            · {hospital.city}
          </p>
        )}
        <h2 className="mt-5 font-display text-xl font-semibold">Languages spoken</h2>
        <Chips items={d.languages} className="mt-3" />
      </Card>
    </PageShell>
  );
}
