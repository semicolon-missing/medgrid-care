/**
 * SOS INTEGRATION CONTRACT (Person 6 <-> Person 3)
 *
 * The route /sos renders <SosFlow {...SosFlowProps} /> from src/features/sos/index.ts.
 * Person 3 may replace every file in this folder EXCEPT the exported names and
 * shapes below. Keep them stable so the app needs no rewrites.
 */
import type { AmbulanceRecord, Hospital, MedGridMeta } from "@/data/schema";

export type RedFlagId = "chest_pain" | "stroke_signs" | "severe_bleeding" | "breathing_trouble";

/** Decided by plain code rules in redFlags.ts. Never by AI. */
export interface RedFlagResult {
  isRedFlag: boolean;
  flags: RedFlagId[];
  /** Which rule matched and on what text, for transparency on the ER card. */
  matches: { flag: RedFlagId; label: string; matchedText: string }[];
  source: "rules";
}

export interface RoutingResult {
  hospitalId: string;
  /** 0–100, higher is a better fit. */
  score: number;
  /** Plain-language explanation shown to the user. */
  reason: string;
  distanceKm?: number;
  etaMinutes?: number;
}

/** Summary handed to the ER. Contains what the patient said, never a diagnosis. */
export interface ErCard {
  hospitalId: string;
  hospitalName: string;
  patientLabel: string;
  language: string;
  symptomsReported: string[];
  redFlags: RedFlagResult;
  generatedAt: string;
  simulated: true;
}

export interface AmbulanceState {
  ambulanceId: string;
  vehicleId: string;
  hospitalId: string;
  status: "dispatched" | "en_route" | "arrived";
  lat: number;
  lng: number;
  /** 0..1 along the route. */
  progress: number;
  etaMinutes: number;
  /** The route the marker follows, as [lat, lng] points. */
  path: [number, number][];
  simulated: true;
}

export interface SosFlowProps {
  hospitals: Hospital[];
  ambulances: AmbulanceRecord[];
  emergency: MedGridMeta["emergency"];
  patientLocation: MedGridMeta["demo"]["patientLocation"];
  /** Who the ER card is for (from the data file in the demo). */
  patient: { label: string; language: string };
  /** Fixed in ?demo=1 mode so the ambulance route is repeatable. */
  seed: number;
  /** True in ?demo=1 mode. */
  demo: boolean;
  /** Called when the user confirms cancel. */
  onCancel: () => void;
}
