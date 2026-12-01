import fs from "node:fs";
import path from "node:path";
import { HttpError } from "../../enquiries";

export interface RidgeSubModel {
  target_transform: "log" | "identity";
  numeric_features: string[];
  categorical_features: string[];
  numeric_medians: Record<string, number>;
  categorical_modes: Record<string, string>;
  onehot_categories: Record<string, string[]>;
  feature_names: string[];
  scaler_means: number[];
  scaler_scales: number[];
  coefficients: number[];
  intercept: number;
  conformal_q: number;
}

export interface RidgeArtifact {
  model_version: string;
  seed: number;
  target_coverage: number;
  forbidden_features: string[];
  cost: RidgeSubModel;
  turnaround: RidgeSubModel;
}

export const FORBIDDEN_INPUT_KEYS = [
  "insurance",
  "insurance_status",
  "insurancestatus",
  "ability_to_pay",
  "abilitytopay",
  "income",
  "nationality",
  "country",
  "payment_method",
  "paymentmethod",
  "insured",
  "payer",
] as const;

export const ALLOWED_CITIES = [
  "Delhi",
  "Gurugram",
  "Mumbai",
  "Chennai",
  "Bengaluru",
  "Hyderabad",
  "Kochi",
  "Kolkata",
] as const;

export const ALLOWED_SYSTEMS = [
  "allopathy",
  "ayurveda",
  "yoga_naturopathy",
  "unani",
  "siddha",
  "homoeopathy",
] as const;

export const ALLOWED_ACCREDITATIONS = ["JCI+NABH", "NABH", "none"] as const;
export const ALLOWED_ROOM_TYPES = ["general", "semi-private", "private", "deluxe"] as const;
export const ALLOWED_COMPLEXITIES = ["low", "medium", "high"] as const;
export const ALLOWED_GRADES = ["standard", "premium"] as const;

const TREATMENT_ALIASES: Record<string, { treatment: string; system: string }> = {
  trt_01: { treatment: "CABG", system: "allopathy" },
  "coronary artery bypass grafting (cabg)": { treatment: "CABG", system: "allopathy" },
  cabg: { treatment: "CABG", system: "allopathy" },
  trt_02: { treatment: "total knee replacement", system: "allopathy" },
  "total knee replacement": { treatment: "total knee replacement", system: "allopathy" },
  trt_03: { treatment: "IVF cycle", system: "allopathy" },
  "in vitro fertilisation (ivf)": { treatment: "IVF cycle", system: "allopathy" },
  "ivf cycle": { treatment: "IVF cycle", system: "allopathy" },
  trt_04: { treatment: "Panchakarma", system: "ayurveda" },
  "panchakarma (ayush service listing)": { treatment: "Panchakarma", system: "ayurveda" },
  panchakarma: { treatment: "Panchakarma", system: "ayurveda" },
  trt_05: { treatment: "Homoeopathy programme", system: "homoeopathy" },
  "homeopathy consultation": { treatment: "Homoeopathy programme", system: "homoeopathy" },
  "homoeopathy programme": { treatment: "Homoeopathy programme", system: "homoeopathy" },
  trt_06: { treatment: "cataract surgery", system: "allopathy" },
  "cataract surgery": { treatment: "cataract surgery", system: "allopathy" },
  trt_07: { treatment: "liver transplant", system: "allopathy" },
  "liver transplant": { treatment: "liver transplant", system: "allopathy" },
  trt_08: { treatment: "total hip replacement", system: "allopathy" },
  "hip replacement": { treatment: "total hip replacement", system: "allopathy" },
  "total hip replacement": { treatment: "total hip replacement", system: "allopathy" },
  trt_09: { treatment: "Yoga and naturopathy retreat", system: "yoga_naturopathy" },
  "yoga & naturopathy wellness retreat": {
    treatment: "Yoga and naturopathy retreat",
    system: "yoga_naturopathy",
  },
  "yoga and naturopathy retreat": {
    treatment: "Yoga and naturopathy retreat",
    system: "yoga_naturopathy",
  },
  trt_10: { treatment: "Unani therapy", system: "unani" },
  "unani consultation & herbal formulation": { treatment: "Unani therapy", system: "unani" },
  "unani therapy": { treatment: "Unani therapy", system: "unani" },
  trt_11: { treatment: "Siddha therapy", system: "siddha" },
  "siddha consultation & varmam therapy": { treatment: "Siddha therapy", system: "siddha" },
  "siddha therapy": { treatment: "Siddha therapy", system: "siddha" },
};

let cachedArtifact: RidgeArtifact | null = null;

function resolveArtifactPath(): string {
  const candidates = [
    path.resolve(import.meta.dirname, "../../../ml/artifacts/ridge_model.json"),
    path.resolve(process.cwd(), "ml/artifacts/ridge_model.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`Ridge artifact not found. Checked: ${candidates.join(", ")}`);
}

export function loadRidgeArtifact(): RidgeArtifact {
  if (!cachedArtifact) {
    const raw = fs.readFileSync(resolveArtifactPath(), "utf-8");
    cachedArtifact = JSON.parse(raw) as RidgeArtifact;
    // Defensive guardrail: verify exported model never includes forbidden features.
    const loweredFeatures = [
      ...cachedArtifact.cost.feature_names,
      ...cachedArtifact.turnaround.feature_names,
    ].map((f) => f.toLowerCase());
    for (const f of loweredFeatures) {
      for (const bad of FORBIDDEN_INPUT_KEYS) {
        if (f === bad || f.startsWith(`${bad}=`)) {
          throw new Error(`Forbidden feature detected in ridge_model.json: ${f}`);
        }
      }
    }
  }
  return cachedArtifact;
}

/** Reset cached artifact (useful in tests if artifact is regenerated). */
export function resetArtifactCache() {
  cachedArtifact = null;
}

function scoreSubModel(
  sub: RidgeSubModel,
  rawInputs: Record<string, string | number | null | undefined>,
): number {
  const vector: number[] = [];

  for (const col of sub.numeric_features) {
    const rawVal = rawInputs[col];
    const numVal =
      rawVal === null || rawVal === undefined || rawVal === "" || Number.isNaN(Number(rawVal))
        ? (sub.numeric_medians[col] ?? 0)
        : Number(rawVal);
    vector.push(numVal);
  }

  for (const col of sub.categorical_features) {
    const rawVal = rawInputs[col];
    const catVal =
      rawVal === null || rawVal === undefined || String(rawVal).trim() === ""
        ? (sub.categorical_modes[col] ?? "")
        : String(rawVal);
    const categories = sub.onehot_categories[col] ?? [];
    for (const c of categories) {
      vector.push(catVal === c ? 1 : 0);
    }
  }

  if (vector.length !== sub.coefficients.length) {
    throw new Error(
      `Feature vector length mismatch: got ${vector.length}, expected ${sub.coefficients.length}`,
    );
  }

  let z = sub.intercept;
  for (let i = 0; i < vector.length; i++) {
    const mean = sub.scaler_means[i] ?? 0;
    const scale = sub.scaler_scales[i] ?? 1;
    const coef = sub.coefficients[i] ?? 0;
    const scaled = scale === 0 ? 0 : (vector[i]! - mean) / scale;
    z += scaled * coef;
  }
  return z;
}

export interface RawPredictionResult {
  estimate_usd: number;
  band_low_usd: number;
  band_high_usd: number;
  estimated_turnaround_hours: number;
  model_version: string;
}

/** Exact floating-point prediction matching Python scikit-learn Pipeline + Ridge. */
export function predictRaw(
  inputs: Record<string, string | number | null | undefined>,
): RawPredictionResult {
  const art = loadRidgeArtifact();
  const rawCostLog = scoreSubModel(art.cost, inputs);
  const rawTurnaround = scoreSubModel(art.turnaround, inputs);

  const estimate_usd = Math.exp(rawCostLog);
  const band_low_usd = Math.exp(rawCostLog - art.cost.conformal_q);
  const band_high_usd = Math.exp(rawCostLog + art.cost.conformal_q);
  const estimated_turnaround_hours = Math.max(0.5, rawTurnaround);

  return {
    estimate_usd,
    band_low_usd,
    band_high_usd,
    estimated_turnaround_hours,
    model_version: art.model_version,
  };
}

export function assertNoForbiddenFields(body: Record<string, unknown>) {
  const forbiddenSet = new Set<string>(FORBIDDEN_INPUT_KEYS);
  for (const key of Object.keys(body)) {
    const norm = key.trim().toLowerCase();
    if (
      forbiddenSet.has(norm) ||
      norm.includes("insurance") ||
      norm.includes("income") ||
      norm.includes("ability_to_pay") ||
      norm.includes("abilitytopay") ||
      norm.includes("nationality")
    ) {
      throw new HttpError(
        400,
        `Forbidden field "${key}": insurance status, ability to pay, income, and nationality are never permitted in MedGrid predictions.`,
        { forbiddenField: key },
      );
    }
  }
}

export function normalizeSystem(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (s === "yoga" || s === "naturopathy") return "yoga_naturopathy";
  if (s === "homeopathy") return "homoeopathy";
  return s;
}

export function normalizeCity(raw: string): string {
  const c = raw.trim();
  if (c.toLowerCase() === "new delhi") return "Delhi";
  const match = ALLOWED_CITIES.find((x) => x.toLowerCase() === c.toLowerCase());
  return match ?? c;
}

export function normalizeAccreditation(raw: string): string {
  const a = raw.trim().toLowerCase();
  if (a.includes("jci") && a.includes("nabh")) return "JCI+NABH";
  if (a.includes("nabh") && !a.includes("pending")) return "NABH";
  if (a === "none" || a.includes("pending")) return "none";
  return "NABH";
}

export function inferHospitalTier(accreditation: string, bedsTotal: number | null): 1 | 2 | 3 {
  if (accreditation.toLowerCase().includes("jci") || (bedsTotal != null && bedsTotal >= 450)) {
    return 1;
  }
  if (accreditation.toLowerCase().includes("nabh") || (bedsTotal != null && bedsTotal >= 200)) {
    return 2;
  }
  return 3;
}

export interface EstimateRequest {
  treatment: string;
  system: string;
  city: string;
  hospital_tier: number;
  accreditation: string;
  room_type: string;
  planned_stay_days: number;
  complexity_band: string;
  grade: string;
  records_complete: number;
  teleconsult_wait_days?: number | undefined;
  patient_language?: string | undefined;
  season_month?: number | undefined;
}

export interface EstimateResponse {
  estimate_usd: number;
  band_low_usd: number;
  band_high_usd: number;
  estimated_turnaround_hours: number;
  model_version: string;
  label: "Estimate";
  disclaimer: string;
  conformal_target_coverage: number;
  inputs_normalized: EstimateRequest;
}

export function validateAndNormalizeEstimateInput(raw: unknown): EstimateRequest {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }
  const body = raw as Record<string, unknown>;
  assertNoForbiddenFields(body);

  const art = loadRidgeArtifact();
  const validTreatments = art.cost.onehot_categories["treatment"] ?? [];

  const rawTreatment = typeof body["treatment"] === "string" ? body["treatment"].trim() : "";
  if (!rawTreatment) {
    throw new HttpError(400, "Missing required field: treatment", { field: "treatment" });
  }

  const alias = TREATMENT_ALIASES[rawTreatment.toLowerCase()];
  const exactTreatment = validTreatments.find(
    (t) => t.toLowerCase() === rawTreatment.toLowerCase(),
  );
  const treatment = alias?.treatment ?? exactTreatment;
  if (!treatment || !validTreatments.includes(treatment)) {
    throw new HttpError(400, `Invalid treatment "${rawTreatment}"`, { field: "treatment" });
  }

  const rawSystem =
    typeof body["system"] === "string" && body["system"].trim()
      ? body["system"].trim()
      : (alias?.system ?? "");
  if (!rawSystem) {
    throw new HttpError(400, "Missing required field: system", { field: "system" });
  }
  const system = normalizeSystem(rawSystem);
  if (!(ALLOWED_SYSTEMS as readonly string[]).includes(system)) {
    throw new HttpError(400, `Invalid system "${rawSystem}"`, { field: "system" });
  }

  const rawCity = typeof body["city"] === "string" ? body["city"].trim() : "";
  if (!rawCity) {
    throw new HttpError(400, "Missing required field: city", { field: "city" });
  }
  const city = normalizeCity(rawCity);

  const rawTier = body["hospital_tier"];
  const hospital_tier = Number(rawTier);
  if (
    rawTier === undefined ||
    rawTier === null ||
    !Number.isInteger(hospital_tier) ||
    hospital_tier < 1 ||
    hospital_tier > 3
  ) {
    throw new HttpError(400, "hospital_tier must be an integer 1, 2, or 3", {
      field: "hospital_tier",
    });
  }

  const rawAcc = typeof body["accreditation"] === "string" ? body["accreditation"].trim() : "";
  if (!rawAcc) {
    throw new HttpError(400, "Missing required field: accreditation", { field: "accreditation" });
  }
  const accreditation = (ALLOWED_ACCREDITATIONS as readonly string[]).includes(rawAcc)
    ? rawAcc
    : normalizeAccreditation(rawAcc);

  const rawRoom =
    typeof body["room_type"] === "string" ? body["room_type"].trim().toLowerCase() : "";
  if (!(ALLOWED_ROOM_TYPES as readonly string[]).includes(rawRoom)) {
    throw new HttpError(400, `room_type must be one of: ${ALLOWED_ROOM_TYPES.join(", ")}`, {
      field: "room_type",
    });
  }

  const rawStay = body["planned_stay_days"];
  const planned_stay_days = Number(rawStay);
  if (
    rawStay === undefined ||
    rawStay === null ||
    !Number.isFinite(planned_stay_days) ||
    planned_stay_days <= 0 ||
    planned_stay_days > 90
  ) {
    throw new HttpError(400, "planned_stay_days must be between 1 and 90", {
      field: "planned_stay_days",
    });
  }

  const rawComplexity =
    typeof body["complexity_band"] === "string" ? body["complexity_band"].trim().toLowerCase() : "";
  if (!(ALLOWED_COMPLEXITIES as readonly string[]).includes(rawComplexity)) {
    throw new HttpError(400, `complexity_band must be one of: ${ALLOWED_COMPLEXITIES.join(", ")}`, {
      field: "complexity_band",
    });
  }

  const gradeInput = body["grade"] ?? body["implant_or_consumable_grade"];
  const grade = typeof gradeInput === "string" ? gradeInput.trim().toLowerCase() : "";
  if (!(ALLOWED_GRADES as readonly string[]).includes(grade)) {
    throw new HttpError(400, `grade must be one of: ${ALLOWED_GRADES.join(", ")}`, {
      field: "grade",
    });
  }

  const recRaw = body["records_complete"];
  let records_complete: number;
  if (typeof recRaw === "boolean") {
    records_complete = recRaw ? 1 : 0;
  } else if (recRaw === 0 || recRaw === 1 || recRaw === "0" || recRaw === "1") {
    records_complete = Number(recRaw);
  } else {
    throw new HttpError(400, "records_complete must be 0 or 1", { field: "records_complete" });
  }

  const teleconsult_wait_days =
    body["teleconsult_wait_days"] !== undefined && body["teleconsult_wait_days"] !== null
      ? Number(body["teleconsult_wait_days"])
      : undefined;
  if (
    teleconsult_wait_days !== undefined &&
    (!Number.isFinite(teleconsult_wait_days) || teleconsult_wait_days < 0)
  ) {
    throw new HttpError(400, "teleconsult_wait_days must be non-negative", {
      field: "teleconsult_wait_days",
    });
  }

  const patient_language =
    typeof body["patient_language"] === "string" && body["patient_language"].trim()
      ? body["patient_language"].trim()
      : undefined;

  const season_month =
    body["season_month"] !== undefined && body["season_month"] !== null
      ? Number(body["season_month"])
      : undefined;
  if (
    season_month !== undefined &&
    (!Number.isInteger(season_month) || season_month < 1 || season_month > 12)
  ) {
    throw new HttpError(400, "season_month must be an integer 1..12", { field: "season_month" });
  }

  return {
    treatment,
    system,
    city,
    hospital_tier,
    accreditation,
    room_type: rawRoom,
    planned_stay_days,
    complexity_band: rawComplexity,
    grade,
    records_complete,
    teleconsult_wait_days,
    patient_language,
    season_month,
  };
}

export function predictEstimate(raw: unknown): EstimateResponse {
  const norm = validateAndNormalizeEstimateInput(raw);
  const art = loadRidgeArtifact();
  const rawPred = predictRaw({
    treatment: norm.treatment,
    system: norm.system,
    city: norm.city,
    hospital_tier: norm.hospital_tier,
    accreditation: norm.accreditation,
    room_type: norm.room_type,
    planned_stay_days: norm.planned_stay_days,
    complexity_band: norm.complexity_band,
    implant_or_consumable_grade: norm.grade,
    records_complete: norm.records_complete,
    teleconsult_wait_days: norm.teleconsult_wait_days ?? null,
    patient_language: norm.patient_language ?? null,
    season_month: norm.season_month ?? null,
  });

  const estimate_usd = Math.round(rawPred.estimate_usd);
  const band_low_usd = Math.min(estimate_usd, Math.round(rawPred.band_low_usd));
  const band_high_usd = Math.max(estimate_usd, Math.round(rawPred.band_high_usd));
  const estimated_turnaround_hours = Math.round(rawPred.estimated_turnaround_hours * 10) / 10;

  return {
    estimate_usd,
    band_low_usd,
    band_high_usd,
    estimated_turnaround_hours,
    model_version: rawPred.model_version,
    label: "Estimate",
    disclaimer:
      "Indicative estimate only, not a final bill. AI never diagnoses or makes medical decisions.",
    conformal_target_coverage: art.target_coverage,
    inputs_normalized: norm,
  };
}

export function getPredictionModelMetadata() {
  const art = loadRidgeArtifact();
  return {
    model_version: art.model_version,
    cost_features: [...art.cost.numeric_features, ...art.cost.categorical_features],
    turnaround_features: [
      ...art.turnaround.numeric_features,
      ...art.turnaround.categorical_features,
    ],
    forbidden_features: art.forbidden_features,
    target_coverage: art.target_coverage,
  };
}
