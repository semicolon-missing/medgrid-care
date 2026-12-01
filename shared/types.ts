/**
 * Types shared by the API (server/) and the React app (src/).
 * The front end talks to the back end only through the API (report §2.8.4),
 * so these describe API payloads, not database rows.
 */

export const SYSTEMS = [
  "allopathy",
  "ayurveda",
  "yoga",
  "naturopathy",
  "unani",
  "siddha",
  "homeopathy",
] as const;
export type System = (typeof SYSTEMS)[number];
export type AyushSystem = Exclude<System, "allopathy">;

export const CAPACITY_BANDS = ["high", "medium", "low", "full"] as const;
export type CapacityBand = (typeof CAPACITY_BANDS)[number];

/** Every record carries where it came from and when (report §2.5.2, Trust model). */
export interface Provenance {
  sourceId: string;
  recordedAt: string;
}

export interface DataSource {
  id: string;
  name: string;
  kind: "registry" | "provider" | "partner" | "government";
  url: string | null;
}

export interface VerificationLevel {
  level: 0 | 1 | 2 | 3 | 4;
  code: string;
  label: string;
  description: string;
}

export interface EvidenceLabel {
  id: string;
  label: string;
  rank: number;
  description: string;
}

export interface CapacityStatus {
  band: CapacityBand;
  recordedAt: string;
  channel: string;
  sourceId: string;
  /** True when the latest update is older than meta.capacityStaleAfterHours. */
  stale: boolean;
}

export interface Facility extends Provenance {
  id: string;
  kind: "hospital" | "ayush_centre";
  name: string;
  city: string;
  accreditation: string;
  verified: boolean;
  bedsTotal: number | null;
  specialties: string[];
  systems: System[];
  languages: string[];
  erAvailable: boolean;
  lat: number;
  lng: number;
  /** Past reliability, 0..1: share of past cases billed inside the quoted band (sample data). */
  reliability: number;
  capacity: CapacityStatus | null;
}

export interface Doctor extends Provenance {
  id: string;
  name: string;
  specialty: string;
  facilityId: string;
  languages: string[];
  experienceYears: number;
  verificationLevel: number;
  registryName: string;
}

export interface AyushPractitioner extends Provenance {
  id: string;
  name: string;
  system: AyushSystem;
  registry: string;
  verificationLevel: number;
  facilityId: string;
}

export interface Treatment extends Provenance {
  id: string;
  name: string;
  system: System;
  description: string;
  typicalDays: number;
  keywords: string[];
  requiredSpecialties: string[];
  relatedSpecialties: string[];
  /** Records the rules engine needs before a free quote can be issued (Figure 2.3). */
  requiredRecords: string[];
}

export interface Package extends Provenance {
  id: string;
  treatmentId: string;
  facilityId: string;
  priceUSD: number;
  isAssumption: true;
  inclusions: string[];
  exclusions: string[];
  stayDays: number;
}

export interface AyushProgram extends Provenance {
  id: string;
  treatmentId: string;
  name: string;
  system: AyushSystem;
  days: number;
  priceUSD: number;
  isAssumption: true;
  inclusions: string[];
  evidenceLabelId: string;
  evidenceNote: string;
  practitionerIds: string[];
  safetyNote: string;
}

export interface TravelGuidance extends Provenance {
  id: string;
  category: "visa" | "stay" | "transfer";
  title: string;
  summary: string;
  points: string[];
  isAyush: boolean;
}

export interface ArrivalPoint {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface ScoringWeights {
  travel: number;
  capability: number;
  capacity: number;
  reliability: number;
}

export interface CatalogMeta {
  version: string;
  languages: string[];
  countries: string[];
  emergency: { number: string; label: string };
  travelDisclaimer: string;
  scoringWeights: ScoringWeights;
  capacityStaleAfterHours: number;
  arrivalPoints: ArrivalPoint[];
  demo: {
    quotePrefill: {
      name: string;
      country: string;
      language: string;
      treatmentId: string;
      packageId?: string;
      arrivalCode: string;
      message?: string;
    };
    comparePackageIds: [string, string];
  };
}

export interface Catalog {
  meta: CatalogMeta;
  dataSources: DataSource[];
  verificationLevels: VerificationLevel[];
  evidenceLabels: EvidenceLabel[];
  facilities: Facility[];
  doctors: Doctor[];
  ayushPractitioners: AyushPractitioner[];
  treatments: Treatment[];
  packages: Package[];
  ayushPrograms: AyushProgram[];
  travelGuidance: TravelGuidance[];
  generatedAt: string;
}

/* ── Scoring (Equation 2.1) ─────────────────────────────────────────────── */

export interface ScoreBreakdown {
  /** T(h): travel-time score, 0..1 */
  travel: number;
  /** C(h): capability score, 0..1 */
  capability: number;
  /** A(h): capacity score, 0..1 */
  capacity: number;
  /** R(h): past-reliability score, 0..1 */
  reliability: number;
}

export interface RankedHospital {
  facilityId: string;
  packageId: string | null;
  score: number;
  components: ScoreBreakdown;
  travelMinutes: number;
  explanation: string[];
}

/* ── Rules engine (Figure 2.3) ─────────────────────────────────────────── */

export type RuleOutcome = "CONSENT_REQUIRED" | "REQUEST_MISSING_FILES" | "ISSUE_FREE_QUOTE";

export interface RuleStep {
  rule: string;
  passed: boolean;
  detail: string;
}

export interface InquiryDecision {
  outcome: RuleOutcome;
  recordShared: boolean;
  missingRecords: string[];
  steps: RuleStep[];
}

/* ── Enquiries / quotes ────────────────────────────────────────────────── */

export const ENQUIRY_STATUSES = [
  "records_requested",
  "quote_issued",
  "teleconsult_scheduled",
  "suitable",
  "second_opinion_offered",
  "treated",
] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export interface PredictionEstimate {
  estimate_usd: number;
  band_low_usd: number;
  band_high_usd: number;
  estimated_turnaround_hours: number;
  model_version: string;
  label: "Estimate";
  disclaimer: string;
  conformal_target_coverage: number;
}

export interface IssuedQuote {
  language: string;
  amountUSD: number;
  bandLowUSD: number;
  bandHighUSD: number;
  stayDays: number;
  validDays: number;
  facilityId: string;
  /** Lines of the quote letter in the patient's language. */
  lines: string[];
  title: string;
  dir: "ltr" | "rtl";
  issuedAt: string;
  estimateSource?: "prediction" | "package";
  prediction?: PredictionEstimate;
}

export interface PatientRecord {
  id: number;
  recordName: string;
  status: "provided" | "missing";
  sharedWithFacilityId: string | null;
  sharedAt: string | null;
}

export interface EnquiryView {
  reference: string;
  name: string;
  country: string;
  language: string;
  treatmentId: string;
  packageId: string | null;
  arrivalCode: string;
  facilityId: string | null;
  message: string | null;
  status: EnquiryStatus;
  decision: InquiryDecision;
  missingMessage: string | null;
  quote: IssuedQuote | null;
  records: PatientRecord[];
  consent: { granted: boolean; statement: string; grantedAt: string } | null;
  coordinatorNote: string | null;
  coordinatorName: string | null;
  teleconsultAt: string | null;
  doctorDecision: "pending" | "suitable" | "declined";
  finalBillUSD: number | null;
  variancePct: number | null;
  withinBand: boolean | null;
  synopsisId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Synopsis {
  id: string;
  enquiryReference: string;
  facilityId: string;
  generatedAt: string;
  sharedAt: string;
  generatedBy: string;
  content: {
    patient: { name: string; country: string; language: string };
    treatment: { id: string; name: string; system: System; typicalDays: number };
    facility: { id: string; name: string; city: string; accreditation: string };
    quote: { amountUSD: number; bandLowUSD: number; bandHighUSD: number; stayDays: number } | null;
    consentedRecords: { name: string; sharedAt: string | null }[];
    consentStatement: string;
    consentGrantedAt: string;
    patientMessage: string | null;
    arrivalPoint: string;
    rulesTrace: RuleStep[];
    doctorDecision: string;
    teleconsultAt: string | null;
    safeguard: string;
  };
}

export interface AuditEntry {
  id: number;
  at: string;
  actor: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  subjectName: string | null;
  details: string;
}

export interface Measures {
  enquiries: number;
  quotesIssued: number;
  avgQuoteReplyMinutes: number | null;
  dataFreshnessPct: number;
  verificationCoveragePct: number;
  meanAbsVariancePct: number | null;
  avgTimeToRightCareHours: number | null;
  sharesLogged: number;
}
