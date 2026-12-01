import type { AyushSystem, Catalog, Facility, System } from "@shared/types";
import { api } from "@/lib/api";

/**
 * Catalogue store. Loaded once from GET /api/catalog before the app renders
 * (src/main.tsx), so pages can read it synchronously. The data itself lives in
 * SQLite on the server; there is no copy bundled into the front end.
 */
export let data: Catalog;

export async function loadCatalog() {
  setCatalog(await api.catalog());
}

export function setCatalog(c: Catalog) {
  data = c;
}

/** Re-fetch after a coordinator changes data (e.g. a capacity update). */
export async function refreshCatalog() {
  await loadCatalog();
}

export const getFacility = (id: string) => data.facilities.find((f) => f.id === id);
export const getDoctor = (id: string) => data.doctors.find((d) => d.id === id);
export const getTreatment = (id: string) => data.treatments.find((t) => t.id === id);
export const getPackage = (id: string) => data.packages.find((p) => p.id === id);
export const getProgram = (id: string) => data.ayushPrograms.find((p) => p.id === id);
export const getPractitioner = (id: string) => data.ayushPractitioners.find((p) => p.id === id);
export const getSource = (id: string) => data.dataSources.find((s) => s.id === id);
export const getLevel = (n: number) => data.verificationLevels.find((l) => l.level === n);
export const getEvidence = (id: string) => data.evidenceLabels.find((e) => e.id === id);

export const hospitals = () => data.facilities.filter((f) => f.kind === "hospital");
export const ayushCentres = () => data.facilities.filter((f) => f.kind === "ayush_centre");
export const packagesForTreatment = (id: string) =>
  data.packages.filter((p) => p.treatmentId === id);
export const packagesForFacility = (id: string) => data.packages.filter((p) => p.facilityId === id);
export const programsForTreatment = (id: string) =>
  data.ayushPrograms.filter((a) => a.treatmentId === id);
export const doctorsForFacility = (id: string) => data.doctors.filter((d) => d.facilityId === id);
export const practitionersForFacility = (id: string) =>
  data.ayushPractitioners.filter((p) => p.facilityId === id);
export const programsForFacility = (id: string) => {
  const ids = new Set(practitionersForFacility(id).map((p) => p.id));
  return data.ayushPrograms.filter((a) => a.practitionerIds.some((pid) => ids.has(pid)));
};
export const facilityOfProgram = (programId: string): Facility | undefined => {
  const prog = getProgram(programId);
  const pr = prog && data.ayushPractitioners.find((p) => prog.practitionerIds.includes(p.id));
  return pr ? getFacility(pr.facilityId) : undefined;
};

export const SYSTEM_LABEL: Record<System, string> = {
  allopathy: "Allopathy",
  ayurveda: "Ayurveda",
  yoga: "Yoga",
  naturopathy: "Naturopathy",
  unani: "Unani",
  siddha: "Siddha",
  homeopathy: "Homoeopathy",
};

export const AYUSH_SYSTEMS: AyushSystem[] = [
  "ayurveda",
  "yoga",
  "naturopathy",
  "unani",
  "siddha",
  "homeopathy",
];
export const isAyush = (s: System) => s !== "allopathy";

export function lowestPrice(treatmentId: string): number | undefined {
  const prices = [...packagesForTreatment(treatmentId), ...programsForTreatment(treatmentId)].map(
    (p) => p.priceUSD,
  );
  return prices.length ? Math.min(...prices) : undefined;
}

export function formatUSD(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatDate(iso: string, withTime = false) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function predictionFacilityParams(f?: Facility) {
  if (!f) {
    return { city: "Delhi", hospital_tier: 2, accreditation: "NABH" };
  }
  const city = f.city === "New Delhi" ? "Delhi" : f.city;
  const accLower = f.accreditation.toLowerCase();
  const accreditation =
    accLower.includes("jci") && accLower.includes("nabh")
      ? "JCI+NABH"
      : accLower.includes("nabh") && !accLower.includes("pending")
        ? "NABH"
        : "none";
  const hospital_tier =
    accLower.includes("jci") || (f.bedsTotal != null && f.bedsTotal >= 450)
      ? 1
      : accLower.includes("nabh") || (f.bedsTotal != null && f.bedsTotal >= 200)
        ? 2
        : 3;
  return { city, hospital_tier, accreditation };
}
