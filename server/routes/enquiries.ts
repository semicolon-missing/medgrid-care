import { Router } from "express";
import { optionalAuth, requireRole, type AuthedRequest } from "../auth";
import {
  addRecords,
  createEnquiry,
  generateSynopsis,
  getEnquiry,
  getSynopsis,
  listEnquiries,
  type Actor,
} from "../enquiries";

/** Quotes module (enquiries) and Synopsis module. */
export const enquiriesRouter = Router();
export const synopsesRouter = Router();

const actorOf = (req: AuthedRequest, fallbackName: string): Actor =>
  req.auth
    ? {
        name: req.auth.name,
        role: req.auth.role,
        patientId: req.auth.role === "patient" ? req.auth.sub : undefined,
      }
    : { name: fallbackName, role: "patient" };

// POST /api/enquiries — submit an enquiry; the rules engine decides what happens.
enquiriesRouter.post("/", optionalAuth, (req: AuthedRequest, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "guest";
  const view = createEnquiry(req.body, actorOf(req, name || "guest"));
  res.status(201).json(view);
});

// GET /api/enquiries/mine — the signed-in patient's enquiries
enquiriesRouter.get("/mine", requireRole("patient"), (req: AuthedRequest, res) => {
  res.json({ enquiries: listEnquiries({ patientId: req.auth!.sub }) });
});

// GET /api/enquiries/:reference — the reference works like a tracking code
enquiriesRouter.get("/:reference", (req, res) => {
  res.json(getEnquiry(String(req.params["reference"])));
});

// POST /api/enquiries/:reference/records — supply records the rules engine asked for
enquiriesRouter.post("/:reference/records", optionalAuth, (req: AuthedRequest, res) => {
  const names = Array.isArray(req.body?.recordsProvided)
    ? req.body.recordsProvided.map(String)
    : [];
  const e = getEnquiry(String(req.params["reference"]));
  res.json(addRecords(e.reference, names, actorOf(req, e.name)));
});

// POST /api/enquiries/:reference/synopsis — prepare and send the one-page summary
enquiriesRouter.post("/:reference/synopsis", optionalAuth, (req: AuthedRequest, res) => {
  const e = getEnquiry(String(req.params["reference"]));
  res.status(201).json(generateSynopsis(e.reference, actorOf(req, e.name)));
});

synopsesRouter.get("/:id", (req, res) => {
  res.json(getSynopsis(String(req.params["id"])));
});
