import { Router } from "express";
import { db } from "../db";

const router = Router();

// GET /api/treatments - List and search treatments
router.get("/treatments", (req, res) => {
  const { q, system } = req.query;
  let sql = "SELECT * FROM treatments WHERE 1=1";
  const params: any[] = [];

  if (system && typeof system === "string") {
    sql += " AND system = ?";
    params.push(system);
  }

  const rows = db.prepare(sql).all(...params) as any[];

  let results = rows.map((r) => ({
    ...r,
    keywords: r.keywords ? JSON.parse(r.keywords) : [],
  }));

  if (q && typeof q === "string") {
    const term = q.toLowerCase().trim();
    results = results.filter(
      (t) =>
        t.name.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term) ||
        t.keywords.some((k: string) => k.toLowerCase().includes(term))
    );
  }

  res.json({ count: results.length, treatments: results });
});

// GET /api/treatments/:id - Single treatment with packages and AYUSH programs
router.get("/treatments/:id", (req, res) => {
  const treatment = db.prepare("SELECT * FROM treatments WHERE id = ?").get(req.params.id) as any;
  if (!treatment) {
    return res.status(404).json({ error: "Treatment not found" });
  }

  treatment.keywords = treatment.keywords ? JSON.parse(treatment.keywords) : [];

  const packages = db.prepare("SELECT * FROM packages WHERE treatment_id = ?").all(req.params.id) as any[];
  const parsedPackages = packages.map((p) => ({
    ...p,
    inclusions: JSON.parse(p.inclusions),
    exclusions: JSON.parse(p.exclusions),
    isAssumption: Boolean(p.is_assumption),
    priceUSD: p.price_usd,
    stayDays: p.stay_days,
  }));

  const ayushPrograms = db.prepare("SELECT * FROM ayush_programs WHERE treatment_id = ?").all(req.params.id) as any[];
  const parsedAyush = ayushPrograms.map((ap) => ({
    ...ap,
    inclusions: JSON.parse(ap.inclusions),
    practitionerIds: JSON.parse(ap.practitioner_ids),
    evidenceLabel: ap.evidence_label,
    safetyNote: ap.safety_note,
  }));

  res.json({
    treatment,
    packages: parsedPackages,
    ayushPrograms: parsedAyush,
  });
});

// GET /api/hospitals - List hospitals with filtering
router.get("/hospitals", (req, res) => {
  const { city, specialty, erOnly } = req.query;
  let sql = "SELECT * FROM hospitals WHERE 1=1";
  const params: any[] = [];

  if (city && typeof city === "string") {
    sql += " AND LOWER(city) = LOWER(?)";
    params.push(city);
  }

  if (erOnly === "true") {
    sql += " AND er_available = 1";
  }

  const rows = db.prepare(sql).all(...params) as any[];
  let hospitals = rows.map((h) => ({
    ...h,
    specialties: JSON.parse(h.specialties),
    languages: JSON.parse(h.languages),
    verified: Boolean(h.verified),
    erAvailable: Boolean(h.er_available),
    bedsTotal: h.beds_total,
    bedsAvailable: h.beds_available,
    verificationSource: h.verification_source,
  }));

  if (specialty && typeof specialty === "string") {
    const specLower = specialty.toLowerCase();
    hospitals = hospitals.filter((h) =>
      h.specialties.some((s: string) => s.toLowerCase() === specLower)
    );
  }

  res.json({ count: hospitals.length, hospitals });
});

// GET /api/hospitals/:id - Single hospital with doctors and packages
router.get("/hospitals/:id", (req, res) => {
  const hospital = db.prepare("SELECT * FROM hospitals WHERE id = ?").get(req.params.id) as any;
  if (!hospital) {
    return res.status(404).json({ error: "Hospital not found" });
  }

  hospital.specialties = JSON.parse(hospital.specialties);
  hospital.languages = JSON.parse(hospital.languages);
  hospital.verified = Boolean(hospital.verified);
  hospital.erAvailable = Boolean(hospital.er_available);

  const doctors = db.prepare("SELECT * FROM doctors WHERE hospital_id = ?").all(req.params.id) as any[];
  const parsedDoctors = doctors.map((d) => ({
    ...d,
    languages: JSON.parse(d.languages),
    verified: Boolean(d.verified),
    verificationLevel: d.verification_level,
    experienceYears: d.experience_years,
    registryName: d.registry_name,
  }));

  const packages = db.prepare("SELECT * FROM packages WHERE hospital_id = ?").all(req.params.id) as any[];
  const parsedPackages = packages.map((p) => ({
    ...p,
    inclusions: JSON.parse(p.inclusions),
    exclusions: JSON.parse(p.exclusions),
    isAssumption: Boolean(p.is_assumption),
    priceUSD: p.price_usd,
  }));

  res.json({
    hospital,
    doctors: parsedDoctors,
    packages: parsedPackages,
  });
});

// GET /api/doctors - List doctors with trust verification levels (L0-L4)
router.get("/doctors", (req, res) => {
  const { hospitalId, specialty } = req.query;
  let sql = "SELECT * FROM doctors WHERE 1=1";
  const params: any[] = [];

  if (hospitalId && typeof hospitalId === "string") {
    sql += " AND hospital_id = ?";
    params.push(hospitalId);
  }

  if (specialty && typeof specialty === "string") {
    sql += " AND LOWER(specialty) = LOWER(?)";
    params.push(specialty);
  }

  const rows = db.prepare(sql).all(...params) as any[];
  const doctors = rows.map((d) => ({
    ...d,
    languages: JSON.parse(d.languages),
    verified: Boolean(d.verified),
    verificationLevel: d.verification_level,
    experienceYears: d.experience_years,
    registryName: d.registry_name,
  }));

  res.json({ count: doctors.length, doctors });
});

// GET /api/packages - List packages (compare support)
router.get("/packages", (req, res) => {
  const { treatmentId, hospitalId } = req.query;
  let sql = "SELECT * FROM packages WHERE 1=1";
  const params: any[] = [];

  if (treatmentId && typeof treatmentId === "string") {
    sql += " AND treatment_id = ?";
    params.push(treatmentId);
  }

  if (hospitalId && typeof hospitalId === "string") {
    sql += " AND hospital_id = ?";
    params.push(hospitalId);
  }

  const rows = db.prepare(sql).all(...params) as any[];
  const packages = rows.map((p) => ({
    ...p,
    inclusions: JSON.parse(p.inclusions),
    exclusions: JSON.parse(p.exclusions),
    isAssumption: Boolean(p.is_assumption),
    priceUSD: p.price_usd,
    stayDays: p.stay_days,
  }));

  res.json({ count: packages.length, packages });
});

// GET /api/ayush/programs - AYUSH programs with evidence labels
router.get("/ayush/programs", (_req, res) => {
  const rows = db.prepare("SELECT * FROM ayush_programs").all() as any[];
  const programs = rows.map((p) => ({
    ...p,
    inclusions: JSON.parse(p.inclusions),
    practitionerIds: JSON.parse(p.practitioner_ids),
    evidenceLabel: p.evidence_label,
    safetyNote: p.safety_note,
  }));

  res.json({ count: programs.length, programs });
});

// GET /api/ayush/practitioners - Verified AYUSH practitioners
router.get("/ayush/practitioners", (_req, res) => {
  const rows = db.prepare("SELECT * FROM ayush_practitioners").all() as any[];
  const practitioners = rows.map((p) => ({
    ...p,
    verified: Boolean(p.verified),
  }));

  res.json({ count: practitioners.length, practitioners });
});

// GET /api/travel - Travel help (visas, stays, transfers)
router.get("/travel", (_req, res) => {
  const visas = db.prepare("SELECT * FROM travel_visas").all() as any[];
  const stays = db.prepare("SELECT * FROM travel_stays").all() as any[];
  const transfers = db.prepare("SELECT * FROM travel_transfers").all() as any[];

  res.json({
    disclaimer: "MedGrid facilitates connections with accredited hospitals and travel partners; MedGrid does not provide direct medical or visa issuance services.",
    visa: visas.map((v) => ({ ...v, points: JSON.parse(v.points), isAyush: Boolean(v.is_ayush) })),
    stay: stays.map((s) => ({ ...s, points: JSON.parse(s.points) })),
    transfer: transfers.map((t) => ({ ...t, points: JSON.parse(t.points) })),
  });
});

export default router;
