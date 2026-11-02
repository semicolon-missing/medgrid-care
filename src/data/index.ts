import raw from "./medgrid.json";
import type { MedGridData, Treatment, System } from "./schema";

/**
 * The only way components get data. Validated by `npm run validate` before the
 * app starts, so a cast is enough here.
 */
export const data = raw as unknown as MedGridData;

export const meta = data.meta;

export const getHospital = (id: string) => data.hospitals.find((h) => h.id === id);
export const getDoctor = (id: string) => data.doctors.find((d) => d.id === id);
export const getTreatment = (id: string) => data.treatments.find((t) => t.id === id);
export const getPackage = (id: string) => data.packages.find((p) => p.id === id);
export const getPractitioner = (id: string) => data.ayushPractitioners.find((p) => p.id === id);

export const packagesForTreatment = (treatmentId: string) =>
  data.packages.filter((p) => p.treatmentId === treatmentId);
export const packagesForHospital = (hospitalId: string) =>
  data.packages.filter((p) => p.hospitalId === hospitalId);
export const programsForTreatment = (treatmentId: string) =>
  data.ayushPrograms.filter((a) => a.treatmentId === treatmentId);
export const doctorsForHospital = (hospitalId: string) =>
  data.doctors.filter((d) => d.hospitalId === hospitalId);

export const SYSTEM_LABEL: Record<System, string> = {
  allopathy: "Allopathy",
  ayurveda: "Ayurveda",
  homeopathy: "Homeopathy",
};

export const isAyush = (s: System) => s !== "allopathy";

function normalise(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Search treatments by name, description, keywords, system and related program names. */
export function searchTreatments(query: string): Treatment[] {
  const q = normalise(query);
  if (!q) return data.treatments;
  const tokens = q.split(" ");
  const scored = data.treatments
    .map((t) => {
      const programs = programsForTreatment(t.id).map((p) => p.name);
      const name = normalise(t.name);
      const hay = normalise(
        [t.name, t.description, t.system, ...(t.keywords ?? []), ...programs].join(" "),
      );
      if (!tokens.every((tok) => hay.includes(tok))) return null;
      let score = 0;
      if (name === q) score += 100;
      if (name.includes(q)) score += 50;
      tokens.forEach((tok) => name.includes(tok) && (score += 10));
      if ((t.keywords ?? []).some((k) => normalise(k) === q)) score += 40;
      return { t, score };
    })
    .filter((x): x is { t: Treatment; score: number } => x !== null)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.t);
}

export function formatUSD(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}
