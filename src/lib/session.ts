import { useEffect, useState } from "react";
import type { PatientProfile } from "./api";

/** Who is signed in on this browser: a patient, a coordinator, or nobody. */
export type Session =
  | { role: "guest" }
  | { role: "patient"; patient: PatientProfile }
  | { role: "staff"; name: string };

const EVENT = "medgrid-auth-change";

export function readSession(): Session {
  if (typeof localStorage === "undefined") return { role: "guest" };
  const staff = localStorage.getItem("medgrid_staff_token");
  if (staff)
    return { role: "staff", name: localStorage.getItem("medgrid_staff_name") || "Coordinator" };
  const token = localStorage.getItem("medgrid_token");
  const raw = localStorage.getItem("medgrid_patient");
  if (token && raw) {
    try {
      return { role: "patient", patient: JSON.parse(raw) as PatientProfile };
    } catch {
      /* fall through */
    }
  }
  return { role: "guest" };
}

export function signInPatient(token: string, patient: PatientProfile) {
  localStorage.removeItem("medgrid_staff_token");
  localStorage.removeItem("medgrid_staff_name");
  localStorage.setItem("medgrid_token", token);
  localStorage.setItem("medgrid_patient", JSON.stringify(patient));
  window.dispatchEvent(new Event(EVENT));
}

export function updatePatient(patient: PatientProfile) {
  localStorage.setItem("medgrid_patient", JSON.stringify(patient));
  window.dispatchEvent(new Event(EVENT));
}

export function signInStaff(token: string, name: string) {
  localStorage.removeItem("medgrid_token");
  localStorage.removeItem("medgrid_patient");
  localStorage.setItem("medgrid_staff_token", token);
  localStorage.setItem("medgrid_staff_name", name);
  window.dispatchEvent(new Event(EVENT));
}

export function signOut() {
  for (const k of ["medgrid_token", "medgrid_patient", "medgrid_staff_token", "medgrid_staff_name"])
    localStorage.removeItem(k);
  window.dispatchEvent(new Event(EVENT));
}

export function useSession(): Session {
  const [s, setS] = useState<Session>(readSession);
  useEffect(() => {
    const sync = () => setS(readSession());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return s;
}
