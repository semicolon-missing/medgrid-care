import type { InquiryDecision, RuleStep, Treatment } from "../../shared/types";

/**
 * Rules engine — every decision point is plain code that clinicians can read
 * and test (report §2.5.2, Figure 2.3). There is no AI here and nothing random:
 * the same input always produces the same output (test T9).
 *
 *   Inquiry ──▶ R1 consent given? ──no──▶ stop, nothing is shared         (T5)
 *                     │yes
 *                     ▼
 *               R2 records complete? ──no──▶ request the missing files   (T6)
 *                     │yes
 *                     ▼
 *               issue a free quote in the patient's language              (T7)
 *                     ▼
 *               teleconsultation ─▶ the DOCTOR decides suitability
 *                     ├─ suitable  ─▶ care plan (Stage 2, proposed)
 *                     └─ declined  ─▶ offer a second opinion
 */

export interface InquiryInput {
  consentGiven: boolean;
  treatment: Pick<Treatment, "id" | "name" | "requiredRecords">;
  recordsProvided: string[];
}

export function evaluateInquiry(input: InquiryInput): InquiryDecision {
  const steps: RuleStep[] = [];

  // R1 — consent comes before any record is shared.
  if (input.consentGiven !== true) {
    steps.push({
      rule: "R1 Consent before sharing",
      passed: false,
      detail: "Consent not given: the enquiry is stopped and no record is stored or shared.",
    });
    return { outcome: "CONSENT_REQUIRED", recordShared: false, missingRecords: [], steps };
  }
  steps.push({
    rule: "R1 Consent before sharing",
    passed: true,
    detail: "Patient gave consent to share records.",
  });

  // R2 — records complete? Compare against the treatment's required list.
  const provided = new Set(input.recordsProvided.map((r) => r.trim().toLowerCase()));
  const missing = input.treatment.requiredRecords.filter((r) => !provided.has(r.toLowerCase()));
  if (missing.length > 0) {
    steps.push({
      rule: "R2 Records complete",
      passed: false,
      detail: `${missing.length} of ${input.treatment.requiredRecords.length} required records missing: ${missing.join("; ")}.`,
    });
    return {
      outcome: "REQUEST_MISSING_FILES",
      recordShared: false,
      missingRecords: missing,
      steps,
    };
  }
  steps.push({
    rule: "R2 Records complete",
    passed: true,
    detail: `All ${input.treatment.requiredRecords.length} required records provided.`,
  });

  // R3 — issue the free quote.
  steps.push({
    rule: "R3 Issue free quote",
    passed: true,
    detail:
      "Free quote issued in the patient's language; records shared with the matched hospital under consent.",
  });
  return { outcome: "ISSUE_FREE_QUOTE", recordShared: true, missingRecords: [], steps };
}

/** After the teleconsultation the doctor, not the software, decides (§2.5.2). */
export function nextStepAfterDoctor(decision: "suitable" | "declined"): {
  status: "suitable" | "second_opinion_offered";
  message: string;
} {
  return decision === "suitable"
    ? {
        status: "suitable",
        message: "Doctor confirmed the treatment is suitable. Next: care plan (Stage 2, proposed).",
      }
    : {
        status: "second_opinion_offered",
        message: "Doctor declined. The patient is offered a second opinion.",
      };
}

/** Quote-to-bill variance, Equation 3.1: V = (B_final − Q_quoted) / Q_quoted × 100% */
export function quoteToBillVariance(quoted: number, finalBill: number): number {
  if (!(quoted > 0)) throw new Error("Quoted amount must be positive");
  return ((finalBill - quoted) / quoted) * 100;
}

/** The agreed cost band (Stage 3 final bill check): the quote −5% to +10%. */
export const COST_BAND = { below: 0.05, above: 0.1 } as const;

export function costBand(amount: number) {
  return {
    low: Math.round(amount * (1 - COST_BAND.below)),
    high: Math.round(amount * (1 + COST_BAND.above)),
  };
}

export function withinCostBand(quoted: number, finalBill: number): boolean {
  const band = costBand(quoted);
  return finalBill >= band.low && finalBill <= band.high;
}
