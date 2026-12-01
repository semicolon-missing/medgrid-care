import { beforeAll, describe, expect, it, vi } from "vitest";

// Simulate a deployment where the trained model file is missing.
vi.mock("../src/prediction/predict", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/prediction/predict")>();
  return {
    ...actual,
    predictEstimate: () => {
      throw new Error("Ridge artifact not found");
    },
  };
});

const { seed } = await import("../seed");
const { createEnquiry } = await import("../enquiries");
const { db } = await import("../db");
const { getCatalog } = await import("../catalog");

const kneeRecords = () => getCatalog().treatments.find((t) => t.id === "trt_02")!.requiredRecords;

describe("a prediction engine failure never blocks a quote", () => {
  beforeAll(() => seed());

  it("issues the quote from the package price and logs PREDICTION_UNAVAILABLE", () => {
    const view = createEnquiry(
      {
        name: "Fallback Test",
        country: "Kenya",
        language: "English",
        treatmentId: "trt_02",
        packageId: "pkg_02",
        arrivalCode: "DEL",
        consentGiven: true,
        recordsProvided: kneeRecords(),
      },
      { name: "Fallback Test", role: "patient" },
    );
    expect(view.status).toBe("quote_issued");
    expect(view.quote?.amountUSD).toBe(5500);
    expect(view.quote?.prediction).toBeUndefined();
    const actions = (
      db.prepare("SELECT action FROM audit_log WHERE entity_id = ?").all(view.reference) as {
        action: string;
      }[]
    ).map((a) => a.action);
    expect(actions).toContain("PREDICTION_UNAVAILABLE");
  });

  it("still issues a quote when no package is chosen", () => {
    const view = createEnquiry(
      {
        name: "Fallback Test 2",
        country: "Kenya",
        language: "French",
        treatmentId: "trt_02",
        arrivalCode: "DEL",
        consentGiven: true,
        recordsProvided: kneeRecords(),
      },
      { name: "Fallback Test 2", role: "patient" },
    );
    expect(view.status).toBe("quote_issued");
    expect(view.quote?.amountUSD).toBeGreaterThan(0);
    expect(view.quote?.estimateSource).toBe("package");
  });
});
