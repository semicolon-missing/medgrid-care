/**
 * MedGrid API Client
 * Connects frontend modules (Discover, Quotes, Synopsis) to the Express.js + SQLite backend.
 * Falls back gracefully to local static data if the API server is unreachable.
 */

import {
  hospitals as localHospitals,
  doctors as localDoctors,
  treatments as localTreatments,
  packages as localPackages,
  ayushPrograms as localAyushPrograms,
  ambulances as localAmbulances,
  travelHelp as localTravelHelp,
} from "@/data";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api";

async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    // Graceful offline fallback
    return null;
  }
}

// ================= MODULE 1: DISCOVER =================

export async function getTreatments(query?: string, system?: string) {
  const queryParams = new URLSearchParams();
  if (query) queryParams.set("q", query);
  if (system) queryParams.set("system", system);

  const data = await apiFetch<{ treatments: any[] }>(`/treatments?${queryParams.toString()}`);
  if (data?.treatments) return data.treatments;

  // Fallback to local
  let res = [...localTreatments];
  if (system) res = res.filter((t) => t.system === system);
  if (query) {
    const q = query.toLowerCase();
    res = res.filter((t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  }
  return res;
}

export async function getHospitals(city?: string) {
  const q = city ? `?city=${encodeURIComponent(city)}` : "";
  const data = await apiFetch<{ hospitals: any[] }>(`/hospitals${q}`);
  return data?.hospitals || localHospitals;
}

export async function getDoctors(hospitalId?: string) {
  const q = hospitalId ? `?hospitalId=${encodeURIComponent(hospitalId)}` : "";
  const data = await apiFetch<{ doctors: any[] }>(`/doctors${q}`);
  return data?.doctors || localDoctors;
}

export async function getPackages() {
  const data = await apiFetch<{ packages: any[] }>("/packages");
  return data?.packages || localPackages;
}

export async function getAyushPrograms() {
  const data = await apiFetch<{ programs: any[] }>("/ayush/programs");
  return data?.programs || localAyushPrograms;
}

export async function getTravelHelp() {
  const data = await apiFetch<any>("/travel");
  return data || localTravelHelp;
}

// ================= MODULE 2: QUOTES =================

export async function submitQuoteInquiry(quote: {
  name: string;
  country: string;
  language: string;
  treatmentId: string;
  packageId?: string;
  message?: string;
  consentGiven: boolean;
}) {
  const res = await apiFetch<any>("/quotes", {
    method: "POST",
    body: JSON.stringify(quote),
  });

  if (res) return res;

  // Fallback simulation
  return {
    success: true,
    quoteId: `quote_${Date.now()}`,
    status: "received",
    simulated: true,
    message: "Quote inquiry registered locally (Simulated).",
  };
}

export async function getAuditTrail() {
  const res = await apiFetch<{ auditLogs: any[] }>("/quotes/audit-trail");
  return res?.auditLogs || [];
}

// ================= MODULE 3: SYNOPSIS / SOS =================

export async function triageEmergencySymptoms(symptoms: string[]) {
  const res = await apiFetch<any>("/emergency/triage", {
    method: "POST",
    body: JSON.stringify({ symptoms }),
  });
  return res;
}

export async function routeEmergencyHospitals(
  userLocation: { lat: number; lng: number },
  flags: string[]
) {
  const res = await apiFetch<any>("/emergency/route", {
    method: "POST",
    body: JSON.stringify({ userLocation, flags }),
  });
  return res;
}

export async function getAmbulanceFleet() {
  const res = await apiFetch<{ ambulances: any[] }>("/emergency/ambulances");
  return res?.ambulances || localAmbulances;
}

export async function generateSynopsis(data: {
  caseId?: string;
  patientName: string;
  country: string;
  treatmentId: string;
  hospitalId: string;
  consentedRecords?: string[];
  clinicalNotes?: string;
  consentGiven: boolean;
}) {
  const res = await apiFetch<any>("/synopsis/generate", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return res;
}

export async function getSynopses() {
  const res = await apiFetch<{ synopses: any[] }>("/synopsis");
  return res?.synopses || [];
}
