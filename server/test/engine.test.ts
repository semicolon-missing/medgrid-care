import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { SEED_FILE } from "../seed";
import { validateSeed } from "../seed/validate";
import {
  capacityScore,
  capabilityScore,
  travelMinutes,
  travelScore,
  weightedScore,
} from "../engine/scoring";
import { costBand, evaluateInquiry, nextStepAfterDoctor, withinCostBand } from "../engine/rules";
import { quoteLetter, QUOTE_LANGUAGES } from "../engine/quoteLetter";
import type { Facility, Treatment } from "../../shared/types";

describe("seed data", () => {
  it("passes validation (schema, references, sources, banned words, weights)", () => {
    const { data, issues } = validateSeed(JSON.parse(fs.readFileSync(SEED_FILE, "utf-8")));
    expect(issues).toEqual([]);
    expect(data).not.toBeNull();
  });

  it("covers every system of medicine named in the report", () => {
    const { data } = validateSeed(JSON.parse(fs.readFileSync(SEED_FILE, "utf-8")));
    const systems = new Set(data!.treatments.map((t) => t.system));
    for (const s of ["allopathy", "ayurveda", "yoga", "unani", "siddha", "homeopathy"])
      expect(systems.has(s as never), s).toBe(true);
  });

  it("has a quote template for every language a patient can choose", () => {
    const { data } = validateSeed(JSON.parse(fs.readFileSync(SEED_FILE, "utf-8")));
    for (const l of data!.meta.languages) expect(QUOTE_LANGUAGES, l).toContain(l);
  });
});

describe("rules engine (Figure 2.3)", () => {
  const t = { id: "t", name: "T", requiredRecords: ["A", "B"] } as Pick<
    Treatment,
    "id" | "name" | "requiredRecords"
  >;
  it("R1 stops everything without consent", () => {
    const d = evaluateInquiry({ consentGiven: false, treatment: t, recordsProvided: ["A", "B"] });
    expect(d).toMatchObject({ outcome: "CONSENT_REQUIRED", recordShared: false });
  });
  it("R2 lists exactly the missing records (case-insensitive)", () => {
    expect(
      evaluateInquiry({ consentGiven: true, treatment: t, recordsProvided: ["a"] }).missingRecords,
    ).toEqual(["B"]);
  });
  it("R3 issues the quote when complete", () => {
    expect(
      evaluateInquiry({ consentGiven: true, treatment: t, recordsProvided: ["A", "B"] }).outcome,
    ).toBe("ISSUE_FREE_QUOTE");
  });
  it("after the doctor declines, a second opinion is offered", () => {
    expect(nextStepAfterDoctor("declined").status).toBe("second_opinion_offered");
    expect(nextStepAfterDoctor("suitable").status).toBe("suitable");
  });
  it("cost band is −5% to +10% of the quote", () => {
    expect(costBand(1000)).toEqual({ low: 950, high: 1100 });
    expect(withinCostBand(1000, 1100)).toBe(true);
    expect(withinCostBand(1000, 1101)).toBe(false);
  });
});

describe("scoring components (Equation 2.1)", () => {
  it("travel score falls with time and stays in 0..1", () => {
    const del = { code: "DEL", name: "", lat: 28.5562, lng: 77.1 };
    const near = travelMinutes(del, { lat: 28.45, lng: 77.07 });
    const far = travelMinutes(del, { lat: 13.05, lng: 80.25 });
    expect(near).toBeLessThan(far);
    expect(travelScore(near)).toBeGreaterThan(travelScore(far));
    expect(travelScore(10_000)).toBe(0);
  });
  it("capacity band maps to a score; stale or missing counts as unknown", () => {
    expect(capacityScore("high", false)).toBe(1);
    expect(capacityScore("full", false)).toBe(0);
    expect(capacityScore("high", true)).toBe(0.5);
    expect(capacityScore(null, false)).toBe(0.5);
  });
  it("capability rewards the required specialty over a related one", () => {
    const tr = {
      requiredSpecialties: ["Cardiac surgery"],
      relatedSpecialties: ["Cardiology"],
    } as Treatment;
    const f = (specialties: string[]) =>
      ({ id: "f", specialties, accreditation: "JCI", verified: true }) as Facility;
    expect(capabilityScore(f(["Cardiac surgery"]), tr, []).score).toBeGreaterThan(
      capabilityScore(f(["Cardiology"]), tr, []).score,
    );
  });
  it("weighted sum uses the configured weights", () => {
    const w = { travel: 0.25, capability: 0.35, capacity: 0.2, reliability: 0.2 };
    expect(weightedScore({ travel: 1, capability: 1, capacity: 1, reliability: 1 }, w)).toBeCloseTo(
      1,
    );
    expect(weightedScore({ travel: 1, capability: 0, capacity: 0, reliability: 0 }, w)).toBeCloseTo(
      0.25,
    );
  });
});

describe("quote letter", () => {
  it("falls back to English for an unknown language and uses RTL for Arabic", () => {
    const args = {
      name: "A",
      treatmentName: "T",
      hospitalName: "H",
      amountUSD: 100,
      bandLowUSD: 95,
      bandHighUSD: 110,
      stayDays: 3,
      validDays: 30,
    };
    expect(quoteLetter({ ...args, language: "Klingon" }).title).toBe("Your free quote");
    expect(quoteLetter({ ...args, language: "Arabic" }).dir).toBe("rtl");
    expect(quoteLetter({ ...args, language: "Swahili" }).lines[0]).toBe("Mpendwa A,");
  });
});
