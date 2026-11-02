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
 * Stub routing score (Person 3 replaces). Rules, not AI:
 * ER required; distance dominates; simulated beds and matching specialty add points.
 */
export function rankHospitals(
  hospitals: Hospital[],
  from: { lat: number; lng: number },
  flags: RedFlagId[] = [],
): RoutingResult[] {
  const wanted = new Set(flags.map((f) => FLAG_SPECIALTY[f]));
  return hospitals
    .filter((h) => h.erAvailable && h.bedsAvailable > 0)
    .map((h) => {
      const distanceKm = haversineKm(from, h);
      const distancePts = Math.max(0, 60 - distanceKm * 3);
      const bedPts = Math.min(20, h.bedsAvailable);
      const specMatch = [...wanted].filter((s) => h.specialties.includes(s));
      const specPts = wanted.size ? (specMatch.length / wanted.size) * 20 : 10;
      const score = Math.round(Math.min(100, distancePts + bedPts + specPts));
      const parts = [`${distanceKm.toFixed(1)} km away`, `${h.bedsAvailable} beds free (simulated)`];
      if (specMatch.length) parts.push(`has ${specMatch.join(", ")}`);
      return {
        hospitalId: h.id,
        score,
        reason: `ER open, ${parts.join(", ")}`,
        distanceKm,
        etaMinutes: Math.max(3, Math.round((distanceKm / KMH) * 60)),
      };
    })
    .sort((a, b) => b.score - a.score);
}
