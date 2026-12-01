import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import fs from "node:fs";
import {
  db,
  createSchema,
  migrateSchema,
  schemaVersion,
  SCHEMA_VERSION,
  ENTITY_TABLES,
  DB_PATH,
} from "./db";
import { seed } from "./seed";
import { HttpError } from "./enquiries";
import discoverRoutes from "./routes/discover";
import { enquiriesRouter, synopsesRouter } from "./routes/enquiries";
import authRoutes from "./routes/auth";
import adminRoutes from "./routes/admin";
import predictRoutes from "./routes/predict";

/** Make sure the schema is current and the sample data is loaded. */
export function prepareDatabase() {
  const empty = !db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='facilities'")
    .get();
  if (empty || schemaVersion() < 2) {
    seed();
    return "seeded";
  }
  if (schemaVersion() !== SCHEMA_VERSION) {
    migrateSchema();
  }
  createSchema();
  return "existing";
}

export function entityCounts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of ENTITY_TABLES)
    out[t] = Number((db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n);
  return out;
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    next();
  });
  if (process.env["NODE_ENV"] !== "test") {
    app.use("/api", (req, _res, next) => {
      console.log(`[${new Date().toISOString()}] ${req.method} /api${req.url}`);
      next();
    });
  }

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      platform: "MedGrid API",
      modules: ["Discover", "Quotes", "Synopsis"],
      database: {
        engine: "SQLite",
        file: DB_PATH === ":memory:" ? ":memory:" : path.basename(DB_PATH),
        entities: ENTITY_TABLES.length,
        counts: entityCounts(),
      },
      time: new Date().toISOString(),
    });
  });

  app.use("/api", discoverRoutes);
  app.use("/api/enquiries", enquiriesRouter);
  app.use("/api/synopses", synopsesRouter);
  app.use("/api/auth", authRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/predict", predictRoutes);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Production: serve the built React app from dist/ with an SPA fallback.
  const dist = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(path.join(dist, "index.html"))) {
    app.use(
      "/assets",
      express.static(path.join(dist, "assets"), {
        immutable: true,
        maxAge: "1y",
        fallthrough: false,
      }),
    );
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get(/.*/, (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(dist, "index.html"));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError)
      return res.status(err.status).json({ error: err.message, ...err.body });
    if (
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err as { type: string }).type === "entity.parse.failed"
    )
      return res.status(400).json({ error: "Request body is not valid JSON" });
    console.error("Unhandled error:", err);
    res.status(500).json({ error: "Something went wrong on the server" });
  });

  return app;
}
