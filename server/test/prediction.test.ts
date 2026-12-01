import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { getCatalog } from "../catalog";
import { db } from "../db";
import { seed } from "../seed";
import {
  getPredictionModelMetadata,
  loadRidgeArtifact,
  predictEstimate,
  predictRaw,
} from "../src/prediction/predict";
import type { EnquiryView } from "../../shared/types";

interface SampleRow {
  inputs: Record<string, string | number | null>;
  python_prediction: {
    estimate_usd: number;
    band_low_usd: number;
    band_high_usd: number;
    estimated_turnaround_hours: number;
  };
}

let server: Server;
let base = "";

async function postJson<T = Record<string, unknown>>(
  endpoint: string,
  body: unknown,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${base}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as T };
}

const VALID_INPUT = {
  treatment: "total knee replacement",
  system: "allopathy",
  city: "Gurugram",
  hospital_tier: 1,
  accreditation: "JCI+NABH",
  room_type: "semi-private",
  planned_stay_days: 5,
  complexity_band: "medium",
  grade: "standard",
  records_complete: 1,
};

beforeAll(async () => {
  seed();
  server = createApp().listen(0);
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("MedGrid Prediction Engine (TypeScript + API)", () => {
  it("matches Python Ridge + conformal output within 1e-6 on 50 held-out test rows", () => {
    const samplePath = path.resolve(import.meta.dirname, "../../ml/artifacts/test_sample_50.json");
    const rows = JSON.parse(fs.readFileSync(samplePath, "utf-8")) as SampleRow[];
    expect(rows).toHaveLength(50);

    for (const row of rows) {
      const ts = predictRaw(row.inputs);
      const py = row.python_prediction;
      expect(Math.abs(ts.estimate_usd - py.estimate_usd)).toBeLessThan(1e-6);
      expect(Math.abs(ts.band_low_usd - py.band_low_usd)).toBeLessThan(1e-6);
      expect(Math.abs(ts.band_high_usd - py.band_high_usd)).toBeLessThan(1e-6);
      expect(Math.abs(ts.estimated_turnaround_hours - py.estimated_turnaround_hours)).toBeLessThan(
        1e-6,
      );
      expect(ts.band_low_usd).toBeLessThanOrEqual(ts.estimate_usd);
      expect(ts.estimate_usd).toBeLessThanOrEqual(ts.band_high_usd);
    }
  });

  it("never includes insurance, ability_to_pay, income, or nationality in model features", () => {
    const art = loadRidgeArtifact();
    const meta = getPredictionModelMetadata();
    const forbidden = [
      "insurance",
      "insurance_status",
      "ability_to_pay",
      "income",
      "nationality",
      "country",
      "payment_method",
    ];
    for (const f of [
      ...meta.cost_features,
      ...meta.turnaround_features,
      ...art.cost.feature_names,
      ...art.turnaround.feature_names,
    ]) {
      const lower = f.toLowerCase();
      for (const bad of forbidden) {
        expect(lower === bad || lower.startsWith(`${bad}=`)).toBe(false);
      }
    }
    expect(art.cost.feature_names.some((f) => f.startsWith("patient_language="))).toBe(false);
  });

  it("is deterministic and logs every prediction with model_version and timestamp", async () => {
    const a = await postJson<{
      prediction_id: string;
      timestamp: string;
      estimate_usd: number;
      band_low_usd: number;
      band_high_usd: number;
      estimated_turnaround_hours: number;
      model_version: string;
      label: string;
    }>("/predict/estimate", VALID_INPUT);
    const b = await postJson<typeof a.body>("/predict/estimate", VALID_INPUT);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body.label).toBe("Estimate");
    expect(a.body.estimate_usd).toBe(b.body.estimate_usd);
    expect(a.body.band_low_usd).toBe(b.body.band_low_usd);
    expect(a.body.band_high_usd).toBe(b.body.band_high_usd);
    expect(a.body.estimated_turnaround_hours).toBe(b.body.estimated_turnaround_hours);
    expect(a.body.model_version).toBe(b.body.model_version);
    expect(a.body.band_low_usd).toBeLessThanOrEqual(a.body.estimate_usd);
    expect(a.body.estimate_usd).toBeLessThanOrEqual(a.body.band_high_usd);

    const auditRow = db
      .prepare("SELECT * FROM audit_log WHERE entity_id = ? AND action = 'PREDICTION_ESTIMATED'")
      .get(a.body.prediction_id) as { details: string; at: string } | undefined;
    expect(auditRow).toBeDefined();
    expect(auditRow!.details).toContain(a.body.model_version);
    expect(Number.isNaN(Date.parse(auditRow!.at))).toBe(false);

    const predRow = db
      .prepare("SELECT * FROM prediction_log WHERE id = ?")
      .get(a.body.prediction_id) as { model_version: string; at: string } | undefined;
    expect(predRow).toBeDefined();
    expect(predRow!.model_version).toBe(a.body.model_version);
  });

  it("rejects forbidden insurance/income/nationality fields and invalid inputs with HTTP 400", async () => {
    for (const badField of [
      { insurance: "Global Gold" },
      { ability_to_pay: 50000 },
      { abilityToPay: 50000 },
      { income: 120000 },
      { nationality: "United Kingdom" },
      { payment_method: "card" },
    ]) {
      const res = await postJson("/predict/estimate", { ...VALID_INPUT, ...badField });
      expect(res.status).toBe(400);
    }

    const badTreatment = await postJson("/predict/estimate", {
      ...VALID_INPUT,
      treatment: "unknown-miracle-procedure",
    });
    expect(badTreatment.status).toBe(400);

    const missingField = await postJson("/predict/estimate", { treatment: "CABG" });
    expect(missingField.status).toBe(400);

    expect(() => predictEstimate({ ...VALID_INPUT, hospital_tier: 9 })).toThrow();
  });

  it("wires predicted estimate and conformal band into Quotes when no fixed package is chosen", async () => {
    const kneeRecords = getCatalog().treatments.find((t) => t.id === "trt_02")!.requiredRecords;
    const res = await postJson<EnquiryView>("/enquiries", {
      name: "Samuel Osei",
      country: "Kenya",
      language: "English",
      treatmentId: "trt_02",
      packageId: null,
      arrivalCode: "DEL",
      roomType: "deluxe",
      complexityBand: "high",
      grade: "premium",
      consentGiven: true,
      recordsProvided: kneeRecords,
    });
    expect(res.status).toBe(201);
    expect(res.body.quote).not.toBeNull();
    expect(res.body.quote!.estimateSource).toBe("prediction");
    expect(res.body.quote!.prediction).toBeDefined();
    expect(res.body.quote!.prediction!.label).toBe("Estimate");
    expect(res.body.quote!.amountUSD).toBe(res.body.quote!.prediction!.estimate_usd);
    expect(res.body.quote!.bandLowUSD).toBe(res.body.quote!.prediction!.band_low_usd);
    expect(res.body.quote!.bandHighUSD).toBe(res.body.quote!.prediction!.band_high_usd);
  });
});
