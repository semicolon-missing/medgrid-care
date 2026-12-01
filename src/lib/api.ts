import type {
  AuditEntry,
  Catalog,
  EnquiryView,
  Measures,
  PredictionEstimate,
  RankedHospital,
  ScoringWeights,
  Synopsis,
  Treatment,
} from "@shared/types";

/** The single API every module calls (report §2.2, Figure 2.2). Same origin in dev (Vite proxy) and production. */
const BASE = "/api";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const tokens = {
  patient: () => localStorage.getItem("medgrid_token"),
  staff: () => localStorage.getItem("medgrid_staff_token"),
};

async function request<T>(
  path: string,
  init: RequestInit & { auth?: "patient" | "staff" } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const token = init.auth ? tokens[init.auth]() : tokens.patient();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Could not reach the MedGrid API. Check that the server is running.", {});
  }
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    body = {};
  }
  if (!res.ok) {
    if (res.status === 401 && init.auth === "staff") localStorage.removeItem("medgrid_staff_token");
    throw new ApiError(
      res.status,
      typeof body["error"] === "string" ? body["error"] : `Request failed (${res.status})`,
      body,
    );
  }
  return body as T;
}

const post = <T>(path: string, data: unknown, auth?: "patient" | "staff") =>
  request<T>(path, { method: "POST", body: JSON.stringify(data), ...(auth ? { auth } : {}) });

export interface PatientProfile {
  id: string;
  email: string;
  name: string;
  country: string;
  language: string;
  phone: string | null;
  createdAt: string;
}

export interface Health {
  status: string;
  modules: string[];
  database: { engine: string; file: string; entities: number; counts: Record<string, number> };
  time: string;
}

export const api = {
  health: () => request<Health>("/health"),
  catalog: () => request<Catalog>("/catalog"),
  searchTreatments: (q: string, system?: string) =>
    request<{ count: number; treatments: Treatment[] }>(
      `/treatments?${new URLSearchParams({ q, ...(system ? { system } : {}) })}`,
    ),
  ranking: (treatmentId: string, arrival: string) =>
    request<{ ranking: RankedHospital[]; weights: ScoringWeights; arrival: string }>(
      `/treatments/${encodeURIComponent(treatmentId)}/ranking?arrival=${encodeURIComponent(arrival)}`,
    ),
  predictEstimate: (data: {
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
    patient_language?: string | undefined;
  }) =>
    post<PredictionEstimate & { prediction_id: string; timestamp: string }>(
      "/predict/estimate",
      data,
    ),

  createEnquiry: (data: unknown) => post<EnquiryView>("/enquiries", data),
  enquiry: (ref: string) => request<EnquiryView>(`/enquiries/${encodeURIComponent(ref)}`),
  myEnquiries: () => request<{ enquiries: EnquiryView[] }>("/enquiries/mine", { auth: "patient" }),
  addRecords: (ref: string, recordsProvided: string[]) =>
    post<EnquiryView>(`/enquiries/${encodeURIComponent(ref)}/records`, { recordsProvided }),
  generateSynopsis: (ref: string, as?: "staff") =>
    post<Synopsis>(`/enquiries/${encodeURIComponent(ref)}/synopsis`, {}, as),
  synopsis: (id: string) => request<Synopsis>(`/synopses/${encodeURIComponent(id)}`),

  register: (data: unknown) =>
    post<{ token: string; patient: PatientProfile }>("/auth/register", data),
  login: (email: string, password: string) =>
    post<{ token: string; patient: PatientProfile }>("/auth/login", { email, password }),
  staffLogin: (name: string, password: string) =>
    post<{ token: string; name: string }>("/auth/staff", { name, password }),
  me: () => request<{ patient: PatientProfile }>("/auth/me", { auth: "patient" }),
  updateMe: (data: unknown) =>
    request<{ patient: PatientProfile }>("/auth/me", {
      method: "PUT",
      body: JSON.stringify(data),
      auth: "patient",
    }),

  admin: {
    enquiries: () => request<{ enquiries: EnquiryView[] }>("/admin/enquiries", { auth: "staff" }),
    enquiry: (ref: string) =>
      request<{ enquiry: EnquiryView; audit: AuditEntry[] }>(
        `/admin/enquiries/${encodeURIComponent(ref)}`,
        { auth: "staff" },
      ),
    reply: (ref: string, note: string) =>
      post<EnquiryView>(`/admin/enquiries/${ref}/reply`, { note }, "staff"),
    teleconsult: (ref: string, at: string) =>
      post<EnquiryView>(`/admin/enquiries/${ref}/teleconsult`, { at }, "staff"),
    decision: (ref: string, decision: "suitable" | "declined", doctorName: string) =>
      post<EnquiryView>(`/admin/enquiries/${ref}/decision`, { decision, doctorName }, "staff"),
    finalBill: (ref: string, amountUSD: number) =>
      post<EnquiryView>(`/admin/enquiries/${ref}/final-bill`, { amountUSD }, "staff"),
    capacity: (facilityId: string, band: string, note: string) =>
      post<unknown>("/admin/capacity", { facilityId, band, note }, "staff"),
    audit: () => request<{ entries: AuditEntry[] }>("/admin/audit", { auth: "staff" }),
    measures: () => request<Measures>("/admin/measures", { auth: "staff" }),
    reset: () => post<{ ok: boolean }>("/admin/reset", {}, "staff"),
  },
};
