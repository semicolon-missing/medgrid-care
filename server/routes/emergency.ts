import { Router } from "express";
import { db } from "../db";
import crypto from "node:crypto";

const router = Router();

// Plain-code emergency rules (Slide 5: "Plain-code rules flag emergencies. The AI never diagnoses")
const RED_FLAG_RULES = [
  {
    flag: "chest_pain",
    label: "Chest pain",
    specialty: "Cardiology",
    patterns: [/\bchest\s+(pain|tightness|pressure|hurts?)\b/i, /\bpain\s+in\s+(my\s+)?chest\b/i],
  },
  {
    flag: "stroke_signs",
    label: "Stroke signs",
    specialty: "Neurology",
    patterns: [
      /\bstroke\b/i,
      /\bface\s+(droop|drooping|numb)/i,
      /\bslurred\s+speech\b/i,
      /\b(arm|leg)\s+(weakness|numb)/i,
      /\bcan'?t\s+(speak|talk)\b/i,
    ],
  },
  {
    flag: "severe_bleeding",
    label: "Severe bleeding",
    specialty: "Emergency medicine",
    patterns: [/\bsevere\s+bleeding\b/i, /\bbleeding\s+(heavily|a lot|won'?t stop)\b/i, /\bheavy\s+bleeding\b/i],
  },
  {
    flag: "breathing_trouble",
    label: "Breathing trouble",
    specialty: "Emergency medicine",
    patterns: [
      /\bcan'?t\s+breathe\b/i,
      /\bshort(ness)?\s+of\s+breath\b/i,
      /\b(trouble|difficulty)\s+breathing\b/i,
      /\bbreathing\s+(trouble|difficulty|problems?)\b/i,
      /\bchoking\b/i,
    ],
  },
];

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// POST /api/emergency/triage - Evaluate symptoms using deterministic rules (NO AI diagnosis)
router.post("/triage", (req, res) => {
  const { symptoms, sessionId } = req.body;
  if (!symptoms || !Array.isArray(symptoms)) {
    return res.status(400).json({ error: "symptoms must be an array of strings" });
  }

  const matches: { flag: string; label: string; matchedText: string }[] = [];
  const detectedSpecialties = new Set<string>();

  for (const rule of RED_FLAG_RULES) {
    for (const text of symptoms) {
      if (typeof text !== "string") continue;
      const matched = rule.patterns.find((p) => p.test(text));
      if (matched) {
        matches.push({ flag: rule.flag, label: rule.label, matchedText: text });
        detectedSpecialties.add(rule.specialty);
        break;
      }
    }
  }

  const isEmergency = matches.length > 0;
  const incidentSessionId = sessionId || `session_${crypto.randomUUID().slice(0, 8)}`;

  // Record incident in SQLite
  try {
    const insertIncident = db.prepare(`
      INSERT INTO emergency_incidents (session_id, symptoms, red_flags_detected, is_emergency)
      VALUES (?, ?, ?, ?)
    `);
    insertIncident.run(
      incidentSessionId,
      JSON.stringify(symptoms),
      JSON.stringify(matches),
      isEmergency ? 1 : 0
    );
  } catch (err) {
    console.error("Failed to log incident:", err);
  }

  res.json({
    sessionId: incidentSessionId,
    isEmergency,
    matches,
    recommendedSpecialties: Array.from(detectedSpecialties),
    disclaimer: "Simulated emergency triage using deterministic clinician-reviewed rules. AI never makes medical diagnoses.",
    emergencyNumber: "112",
    ambulanceNumber: "102",
  });
});

// POST /api/emergency/route - Hospital scoring engine (Slide 5: scored on travel time, capability, capacity, past reliability; never reads ability to pay)
router.post("/route", (req, res) => {
  const { userLocation, flags } = req.body;
  const loc = userLocation || { lat: 28.6139, lng: 77.209 }; // default Connaught Place, New Delhi

  const hospitalRows = db.prepare(`
    SELECT h.*, COALESCE(hr.score, 9.0) as past_reliability
    FROM hospitals h
    LEFT JOIN hospital_ratings hr ON h.id = hr.hospital_id AND hr.metric = 'past_reliability'
    WHERE h.er_available = 1 AND h.beds_available > 0
  `).all() as any[];

  const wantedSpecialties = new Set<string>();
  if (Array.isArray(flags)) {
    for (const f of flags) {
      const found = RED_FLAG_RULES.find((r) => r.flag === f);
      if (found) wantedSpecialties.add(found.specialty);
    }
  }

  const KMH = 28; // Assumed urban driving speed
  const ranked = hospitalRows.map((h) => {
    const specs = JSON.parse(h.specialties) as string[];
    const distanceKm = haversineKm(loc, { lat: h.lat, lng: h.lng });

    // Distance points (up to 40)
    const distanceScore = Math.max(0, 40 - distanceKm * 2);

    // Bed capacity points (up to 20)
    const capacityScore = Math.min(20, h.beds_available);

    // Capability / Specialty match points (up to 25)
    const matchedSpecs = specs.filter((s) => wantedSpecialties.has(s));
    const capabilityScore = wantedSpecialties.size > 0
      ? (matchedSpecs.length / wantedSpecialties.size) * 25
      : 15;

    // Past reliability score from database (up to 15)
    const reliabilityScore = (h.past_reliability / 10) * 15;

    const totalScore = Math.round(Math.min(100, distanceScore + capacityScore + capabilityScore + reliabilityScore));
    const etaMinutes = Math.max(3, Math.round((distanceKm / KMH) * 60));

    return {
      hospitalId: h.id,
      name: h.name,
      city: h.city,
      score: totalScore,
      distanceKm: Number(distanceKm.toFixed(1)),
      etaMinutes,
      bedsAvailable: h.beds_available,
      specialtiesMatched: matchedSpecs,
      pastReliability: h.past_reliability,
      reason: `ER Active: ${distanceKm.toFixed(1)}km away (${etaMinutes} min), ${h.beds_available} beds free, reliability score ${h.past_reliability}/10`,
      fairnessGuarantee: "Insurance and ability to pay were NOT accessed or evaluated in this routing.",
    };
  });

  ranked.sort((a, b) => b.score - a.score);

  res.json({
    origin: loc,
    count: ranked.length,
    bestMatch: ranked[0] || null,
    rankedHospitals: ranked,
  });
});

// GET /api/emergency/ambulances - Simulated ambulance fleet tracking
router.get("/ambulances", (req, res) => {
  const { hospitalId } = req.query;
  let sql = "SELECT * FROM ambulances WHERE 1=1";
  const params: any[] = [];

  if (hospitalId && typeof hospitalId === "string") {
    sql += " AND hospital_id = ?";
    params.push(hospitalId);
  }

  const rows = db.prepare(sql).all(...params) as any[];
  const ambulances = rows.map((a) => ({
    ...a,
    simulated: Boolean(a.simulated),
  }));

  res.json({ count: ambulances.length, ambulances });
});

export default router;
