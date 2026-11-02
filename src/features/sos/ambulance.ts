import type { AmbulanceRecord } from "@/data/schema";
import { haversineKm } from "./routing";
import type { AmbulanceState } from "./types";

/** Small deterministic PRNG so ?demo=1 produces the same route every time. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick the closest available ambulance, preferring the chosen hospital's own fleet. */
export function pickAmbulance(
  ambulances: AmbulanceRecord[],
  hospitalId: string,
  to: { lat: number; lng: number },
): AmbulanceRecord | undefined {
  const usable = ambulances.filter((a) => a.status === "available");
  const own = usable.filter((a) => a.hospitalId === hospitalId);
  const pool = own.length ? own : usable;
  return [...pool].sort((a, b) => haversineKm(a, to) - haversineKm(b, to))[0];
}

/** Build a street-like zig-zag path from the ambulance to the patient. */
export function buildPath(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  seed: number,
  steps = 6,
): [number, number][] {
  const rand = mulberry32(seed);
  const pts: [number, number][] = [[from.lat, from.lng]];
  let cur = { ...from };
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const target = { lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t };
    const jitter = (rand() - 0.5) * 0.012;
    // Move along one axis then the other, like city blocks.
    if (i % 2) cur = { lat: cur.lat, lng: target.lng + jitter };
    else cur = { lat: target.lat + jitter, lng: cur.lng };
    pts.push([cur.lat, cur.lng]);
  }
  pts.push([to.lat, to.lng]);
  return pts;
}

export function pointAt(path: [number, number][], progress: number): [number, number] {
  const first = path[0] ?? [0, 0];
  const last = path[path.length - 1] ?? first;
  if (progress <= 0) return first;
  if (progress >= 1) return last;
  const lens = path.slice(1).map((p, i) => {
    const q = path[i]!;
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
  });
  const total = lens.reduce((a, b) => a + b, 0);
  let d = progress * total;
  for (let i = 0; i < lens.length; i++) {
    const len = lens[i]!;
    const a = path[i]!;
    const b = path[i + 1]!;
    if (d <= len) {
      const f = len ? d / len : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    d -= len;
  }
  return last;
}

export function ambulanceStateAt(
  record: AmbulanceRecord,
  path: [number, number][],
  progress: number,
  totalEtaMinutes: number,
): AmbulanceState {
  const [lat, lng] = pointAt(path, progress);
  return {
    ambulanceId: record.id,
    vehicleId: record.vehicleId,
    hospitalId: record.hospitalId,
    status: progress >= 1 ? "arrived" : progress > 0 ? "en_route" : "dispatched",
    lat,
    lng,
    progress,
    etaMinutes: Math.max(0, Math.ceil(totalEtaMinutes * (1 - progress))),
    path,
    simulated: true,
  };
}
