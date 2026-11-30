import type {
  ArrivalPoint,
  CapacityBand,
  Doctor,
  Facility,
  Package,
  RankedHospital,
  ScoreBreakdown,
  ScoringWeights,
  Treatment,
} from "../../shared/types";

/**
 * Hospital scoring — Equation 2.1 of the project report:
 *
 *     S(h) = w1·T(h) + w2·C(h) + w3·A(h) + w4·R(h)
 *
 * T = travel-time score, C = capability, A = capacity, R = past reliability.
 * Each component is normalised to 0..1; the weights are configuration
 * (system_config.scoring_weights) and must sum to 1.
 *
 * FAIRNESS: insurance and ability to pay are never inputs. `rankHospitals`
 * copies only `treatmentId` and `arrivalCode` out of the case it is given, so
 * no payment field can reach the formula (test T8). Plain code, no AI, no
 * randomness: the same input always gives the same output (test T9).
 */

/** The only case fields the scorer is allowed to read. */
export interface ScoringCase {
  treatmentId: string;
  arrivalCode: string;
}

export interface ScoringContext {
  facilities: Facility[];
  packages: Package[];
  doctors: Doctor[];
  treatments: Treatment[];
  arrivalPoints: ArrivalPoint[];
  weights: ScoringWeights;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Estimated door-to-door minutes from the arrival airport to the hospital.
 * Within 150 km: road at 30 km/h on a road distance 1.3× the straight line.
 * Further: a domestic connection (2 h), flight at 600 km/h and a 45-minute transfer.
 */
export function travelMinutes(from: ArrivalPoint, to: { lat: number; lng: number }): number {
  const km = haversineKm(from, to);
  const exitAirport = 30;
  if (km <= 150) return Math.round(exitAirport + ((km * 1.3) / 30) * 60);
  return Math.round(exitAirport + 120 + (km / 600) * 60 + 45);
}

/** T(h): 1 at the airport door, falling linearly to 0 at 8 hours. */
export const travelScore = (minutes: number) => clamp01(1 - minutes / 480);

/** A(h): from the latest capacity band. A stale update counts as unknown (0.5). */
export function capacityScore(band: CapacityBand | null | undefined, stale: boolean): number {
  if (!band || stale) return 0.5;
  return { high: 1, medium: 0.66, low: 0.33, full: 0 }[band];
}

/**
 * C(h) = 0.6·specialty + 0.25·accreditation + 0.15·doctor verification
 *  specialty:     1 if the hospital lists a required specialty, 0.5 if only a related one, else 0
 *  accreditation: JCI 1, NABH 0.8, otherwise 0.4; halved if the facility is not verified
 *  doctor:        highest verification level of a doctor listed at the hospital ÷ 4
 */
export function capabilityScore(
  f: Facility,
  t: Treatment,
  doctors: Doctor[],
): { score: number; notes: string[] } {
  const specs = new Set(f.specialties.map((s) => s.toLowerCase()));
  const req = t.requiredSpecialties.find((s) => specs.has(s.toLowerCase()));
  const rel = t.relatedSpecialties.find((s) => specs.has(s.toLowerCase()));
  const specialty = req ? 1 : rel ? 0.5 : 0;

  const acc = f.accreditation.toUpperCase();
  let accreditation = acc.includes("JCI")
    ? 1
    : acc.includes("NABH") && !acc.includes("PENDING")
      ? 0.8
      : 0.4;
  if (!f.verified) accreditation *= 0.5;

  const levels = doctors.filter((d) => d.facilityId === f.id).map((d) => d.verificationLevel);
  const doctor = levels.length ? Math.max(...levels) / 4 : 0;

  const notes = [
    req ? `Lists ${req}` : rel ? `Lists related specialty ${rel}` : "No matching specialty listed",
    `Accreditation: ${f.accreditation}${f.verified ? "" : " (unverified)"}`,
    levels.length ? `Best doctor verification L${Math.max(...levels)}` : "No doctors listed yet",
  ];
  return { score: clamp01(0.6 * specialty + 0.25 * accreditation + 0.15 * doctor), notes };
}

export function weightedScore(c: ScoreBreakdown, w: ScoringWeights): number {
  return (
    w.travel * c.travel +
    w.capability * c.capability +
    w.capacity * c.capacity +
    w.reliability * c.reliability
  );
}

/**
 * Rank hospitals that offer a package for the treatment. `input` may be a whole
 * case record; only treatmentId and arrivalCode are read from it.
 */
export function rankHospitals(
  input: ScoringCase & Record<string, unknown>,
  ctx: ScoringContext,
): RankedHospital[] {
  const scoringCase: ScoringCase = {
    treatmentId: String(input.treatmentId),
    arrivalCode: String(input.arrivalCode),
  };

  const treatment = ctx.treatments.find((t) => t.id === scoringCase.treatmentId);
  if (!treatment) throw new Error(`Unknown treatment ${scoringCase.treatmentId}`);
  const arrival =
    ctx.arrivalPoints.find((a) => a.code === scoringCase.arrivalCode) ?? ctx.arrivalPoints[0];
  if (!arrival) throw new Error("No arrival points configured");

  // Cheapest package per hospital for this treatment.
  const pkgByFacility = new Map<string, Package>();
  for (const p of ctx.packages.filter((p) => p.treatmentId === treatment.id)) {
    const cur = pkgByFacility.get(p.facilityId);
    if (!cur || p.priceUSD < cur.priceUSD) pkgByFacility.set(p.facilityId, p);
  }

  const ranked = ctx.facilities
    .filter((f) => f.kind === "hospital" && pkgByFacility.has(f.id))
    .map((f): RankedHospital => {
      const minutes = travelMinutes(arrival, f);
      const cap = capabilityScore(f, treatment, ctx.doctors);
      const components: ScoreBreakdown = {
        travel: round3(travelScore(minutes)),
        capability: round3(cap.score),
        capacity: round3(capacityScore(f.capacity?.band, f.capacity?.stale ?? true)),
        reliability: round3(clamp01(f.reliability)),
      };
      const hours = Math.floor(minutes / 60);
      return {
        facilityId: f.id,
        packageId: pkgByFacility.get(f.id)?.id ?? null,
        score: round3(weightedScore(components, ctx.weights)),
        components,
        travelMinutes: minutes,
        explanation: [
          `About ${hours ? `${hours} h ` : ""}${minutes % 60} min from ${arrival.code}`,
          ...cap.notes,
          f.capacity
            ? `Capacity band: ${f.capacity.band}${f.capacity.stale ? " (update is stale, counted as unknown)" : ""}`
            : "No capacity update yet (counted as unknown)",
          `Past reliability ${Math.round(f.reliability * 100)}%`,
        ],
      };
    });

  // Deterministic order: score, then id.
  return ranked.sort((a, b) => b.score - a.score || a.facilityId.localeCompare(b.facilityId));
}
