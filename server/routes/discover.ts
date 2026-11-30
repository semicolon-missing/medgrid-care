import { Router } from "express";
import { getCatalog, searchTreatments } from "../catalog";
import { rankHospitals } from "../engine/scoring";

/** Discover module: catalogue, search by treatment or system, hospital ranking. */
const router = Router();

router.get("/catalog", (_req, res) => {
  res.json(getCatalog());
});

// GET /api/treatments?q=knee&system=ayush
router.get("/treatments", (req, res) => {
  const q = typeof req.query["q"] === "string" ? req.query["q"] : "";
  const system = typeof req.query["system"] === "string" ? req.query["system"] : undefined;
  const results = searchTreatments(getCatalog(), q, system);
  res.json({ count: results.length, treatments: results });
});

// GET /api/treatments/:id/ranking?arrival=DEL  — Equation 2.1
router.get("/treatments/:id/ranking", (req, res) => {
  const catalog = getCatalog();
  const treatment = catalog.treatments.find((t) => t.id === req.params["id"]);
  if (!treatment) return res.status(404).json({ error: "Treatment not found" });
  const arrival =
    typeof req.query["arrival"] === "string"
      ? req.query["arrival"]
      : catalog.meta.arrivalPoints[0]!.code;
  const ranking = rankHospitals(
    { treatmentId: treatment.id, arrivalCode: arrival },
    {
      facilities: catalog.facilities,
      packages: catalog.packages,
      doctors: catalog.doctors,
      treatments: catalog.treatments,
      arrivalPoints: catalog.meta.arrivalPoints,
      weights: catalog.meta.scoringWeights,
    },
  );
  res.json({ treatmentId: treatment.id, arrival, weights: catalog.meta.scoringWeights, ranking });
});

export default router;
