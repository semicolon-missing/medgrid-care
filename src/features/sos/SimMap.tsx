import type { Hospital } from "@/data/schema";
import { SimulatedBadge } from "@/components/medgrid/labels";
import type { AmbulanceState } from "./types";

/**
 * Offline schematic map (no tiles, no network). Positions are projected from lat/lng.
 * Labeled Simulated: this is not real GPS.
 */
export function SimMap({
  hospitals,
  patient,
  ambulance,
  bestHospitalId,
}: {
  hospitals: Hospital[];
  patient: { lat: number; lng: number; label: string };
  ambulance?: AmbulanceState | undefined;
  bestHospitalId?: string | undefined;
}) {
  const W = 360;
  const H = 240;
  const pts = [
    patient,
    ...hospitals,
    ...(ambulance ? ambulance.path.map(([lat, lng]) => ({ lat, lng })) : []),
  ];
  const minLat = Math.min(...pts.map((p) => p.lat));
  const maxLat = Math.max(...pts.map((p) => p.lat));
  const minLng = Math.min(...pts.map((p) => p.lng));
  const maxLng = Math.max(...pts.map((p) => p.lng));
  const pad = 24;
  const sx = (lng: number) => pad + ((lng - minLng) / (maxLng - minLng || 1)) * (W - pad * 2);
  const sy = (lat: number) => pad + ((maxLat - lat) / (maxLat - minLat || 1)) * (H - pad * 2);

  return (
    <figure className="relative overflow-hidden rounded-xl border bg-map" data-testid="sos-map">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Simulated map">
        {/* street grid */}
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 45} y1={0} x2={i * 45 + 12} y2={H} className="stroke-map-street" strokeWidth={6} />
        ))}
        {Array.from({ length: 6 }).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 48} x2={W} y2={i * 48 - 8} className="stroke-map-street" strokeWidth={6} />
        ))}
        {ambulance && (
          <polyline
            points={ambulance.path.map(([lat, lng]) => `${sx(lng)},${sy(lat)}`).join(" ")}
            className="fill-none stroke-sos/50"
            strokeWidth={3}
            strokeDasharray="6 5"
          />
        )}
        {hospitals.map((h) => {
          const best = h.id === bestHospitalId;
          return (
            <g key={h.id} transform={`translate(${sx(h.lng)},${sy(h.lat)})`}>
              <rect x={-9} y={-9} width={18} height={18} rx={4} className={best ? "fill-primary" : "fill-muted-foreground/60"} />
              <path d="M-4 0h8M0 -4v8" className="stroke-primary-foreground" strokeWidth={2.2} />
              {best && <circle r={14} className="fill-none stroke-primary" strokeWidth={2} />}
            </g>
          );
        })}
        <g transform={`translate(${sx(patient.lng)},${sy(patient.lat)})`}>
          <circle r={11} className="fill-accent/40" />
          <circle r={6} className="fill-accent stroke-card" strokeWidth={2} />
        </g>
        {ambulance && (
          <g transform={`translate(${sx(ambulance.lng)},${sy(ambulance.lat)})`} data-testid="ambulance-marker">
            <circle r={10} className="fill-sos stroke-card" strokeWidth={2.5} />
            <path d="M-4 0h8M0 -4v8" className="stroke-sos-foreground" strokeWidth={2.2} />
          </g>
        )}
      </svg>
      <figcaption className="absolute left-2 top-2 flex items-center gap-2">
        <SimulatedBadge label="Simulated map · not real GPS" />
      </figcaption>
      <div className="absolute bottom-2 left-2 flex flex-wrap gap-3 rounded-md bg-card/90 px-2 py-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-accent" /> You</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-primary" /> Best-fit ER</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-sos" /> Ambulance</span>
      </div>
    </figure>
  );
}
