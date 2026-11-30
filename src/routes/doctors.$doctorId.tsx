import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SourceStamp, VerificationBadge } from "@/components/medgrid/labels";
import { Card, Chips, PageShell } from "@/components/medgrid/ui";
import { data, getDoctor, getFacility, getPractitioner, SYSTEM_LABEL } from "@/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/doctors/$doctorId")({
  loader: ({ params }) => {
    const doctor = getDoctor(params.doctorId);
    const practitioner = doctor ? undefined : getPractitioner(params.doctorId);
    if (!doctor && !practitioner) throw notFound();
    return { doctor, practitioner };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${loaderData?.doctor?.name ?? loaderData?.practitioner?.name ?? "Doctor"} | MedGrid`,
      },
    ],
  }),
  notFoundComponent: () => (
    <PageShell>
      <h1 className="font-display text-3xl font-semibold">Doctor not found</h1>
      <Link to="/hospitals" className="mt-4 inline-block text-primary underline">
        Back to hospitals
      </Link>
    </PageShell>
  ),
  component: DoctorProfile,
});

function DoctorProfile() {
  const { doctor, practitioner } = Route.useLoaderData();
  const person = (doctor ?? practitioner)!;
  const facility = getFacility(person.facilityId);
  const subtitle = doctor
    ? `${doctor.specialty} · ${doctor.experienceYears} years of experience`
    : `${SYSTEM_LABEL[practitioner!.system]} practitioner · ${practitioner!.registry} register`;

  return (
    <PageShell>
      <header className="mb-8 max-w-3xl">
        <VerificationBadge level={person.verificationLevel} />
        <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl">{person.name}</h1>
        <p className="mt-3 text-base text-muted-foreground md:text-lg">{subtitle}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <Card>
          <h2 className="font-display text-xl font-semibold">Registration and verification</h2>
          {doctor && (
            <p className="mt-2 text-sm text-muted-foreground">
              Registry: <strong className="text-foreground">{doctor.registryName}</strong>
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            Verification level:{" "}
            <strong className="text-foreground" data-testid="doctor-level">
              {data.verificationLevels.find((l) => l.level === person.verificationLevel)?.code} ·{" "}
              {data.verificationLevels.find((l) => l.level === person.verificationLevel)?.label}
            </strong>
          </p>
          <SourceStamp
            className="mt-3"
            sourceId={person.sourceId}
            recordedAt={person.recordedAt}
            prefix="Checked"
          />
          {facility && (
            <p className="mt-4 text-sm text-muted-foreground">
              Practises at{" "}
              <Link
                to="/hospitals/$hospitalId"
                params={{ hospitalId: facility.id }}
                className="font-semibold text-primary underline underline-offset-4"
              >
                {facility.name}
              </Link>{" "}
              · {facility.city}
            </p>
          )}
          {doctor && (
            <>
              <h2 className="mt-5 font-display text-xl font-semibold">Languages spoken</h2>
              <Chips items={doctor.languages} className="mt-3" />
            </>
          )}
        </Card>
        <Card>
          <h2 className="font-display text-xl font-semibold">What the levels mean</h2>
          <ol className="mt-3 space-y-2">
            {data.verificationLevels.map((l) => (
              <li
                key={l.level}
                className={cn(
                  "rounded-lg border p-2.5 text-sm",
                  l.level === person.verificationLevel && "border-primary bg-secondary",
                )}
              >
                <span className="font-semibold">
                  {l.code} · {l.label}
                </span>
                <span className="block text-xs text-muted-foreground">{l.description}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </PageShell>
  );
}
