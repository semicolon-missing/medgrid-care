import type { Hospital } from "@/data/schema";
import type { RedFlagId, RoutingResult } from "./types";

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const FLAG_SPECIALTY: Record<RedFlagId, string> = {
  chest_pain: "Cardiology",
  stroke_signs: "Neurology",
  severe_bleeding: "Emergency medicine",
  breathing_trouble: "Emergency medicine",
};

/** Assumed city driving speed for the simulated ETA. */
const KMH = 28;

/**
 * Equation 2.1 (Section 2.5.2 of Project Report):
 * S(h) = w1 T(h) + w2 C(h) + w3 A(h) + w4 R(h)
 * Normalized scores in range [0, 1] with weights summing to 1.0 (w1=0.40, w2=0.25, w3=0.20, w4=0.15).
 * Strictly independent of insurance status and ability to pay (T8 safeguard).
 */
export const EQUATION_2_1_WEIGHTS = {
  w1_travelTime: 0.40,
  w2_capability: 0.25,
  w3_capacity: 0.20,
  w4_reliability: 0.15,
};

export function scoreHospitalEquation2_1(
  hospital: { lat: number; lng: number; specialties: string[]; bedsAvailable: number; pastReliability?: number },
  from: { lat: number; lng: number },
  wantedSpecialties: Set<string>,
  weights = EQUATION_2_1_WEIGHTS,
): { score: number; distanceKm: number; etaMinutes: number } {
  const distanceKm = haversineKm(from, hospital);
  // T(h): Travel time component (normalized 0 to 1, max distance 30km)
  const T = Math.max(0, 1 - distanceKm / 30);

  // C(h): Capability component (specialty match)
  const matched = hospital.specialties.filter((s) => wantedSpecialties.has(s));
  const C = wantedSpecialties.size > 0 ? matched.length / wantedSpecialties.size : 0.8;

  // A(h): Capacity component (bed availability normalized against 50)
  const A = Math.min(1, Math.max(0, hospital.bedsAvailable / 50));

  // R(h): Past reliability component (normalized to 0-1)
  const R = Math.min(1, (hospital.pastReliability ?? 9.5) / 10);

  const normalizedScore =
    weights.w1_travelTime * T +
    weights.w2_capability * C +
    weights.w3_capacity * A +
    weights.w4_reliability * R;

  const score = Math.round(normalizedScore * 100);
  const etaMinutes = Math.max(3, Math.round((distanceKm / KMH) * 60));

  return { score, distanceKm, etaMinutes };
}

/**
 * Deterministic hospital routing score based on Equation 2.1.
 * Rules, not AI:
 * ER required; distance, capacity, capability, and past reliability are combined.
 * Insurance and ability to pay are NEVER accessed.
 */
export function rankHospitals(
  hospitals: Hospital[],
  from: { lat: number; lng: number },
  flags: RedFlagId[] = [],
  _caseIgnoredContext?: { insurance?: string; abilityToPay?: number },
): RoutingResult[] {
  const wanted = new Set(flags.map((f) => FLAG_SPECIALTY[f]));
  return hospitals
    .filter((h) => h.erAvailable && h.bedsAvailable > 0)
    .map((h) => {
      const { score, distanceKm, etaMinutes } = scoreHospitalEquation2_1(h, from, wanted);
      const specMatch = [...wanted].filter((s) => h.specialties.includes(s));
      const parts = [`${distanceKm.toFixed(1)} km away`, `${h.bedsAvailable} beds free (simulated)`];
      if (specMatch.length) parts.push(`has ${specMatch.join(", ")}`);
      return {
        hospitalId: h.id,
        score,
        reason: `ER open, ${parts.join(", ")}`,
        distanceKm,
        etaMinutes,
      };
    })
    .sort((a, b) => b.score - a.score);
}
