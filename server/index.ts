import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { initDatabase, migrateDatabase, DB_PATH } from "./db";
import { seed } from "./seed";
import discoverRoutes from "./routes/discover";
import quotesRoutes from "./routes/quotes";
import emergencyRoutes from "./routes/emergency";
import casesRoutes from "./routes/cases";
import synopsisRoutes from "./routes/synopsis";
import adminRoutes from "./routes/admin";
import authRoutes from "./routes/auth";

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize database schema and auto-seed if empty
initDatabase();
migrateDatabase();
if (!fs.existsSync(DB_PATH) || fs.statSync(DB_PATH).size === 0) {
  seed();
}

// Middleware
app.use(cors());
app.use(express.json());

// Request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    platform: "MedGrid Medical Tourism API",
    version: "1.0.0",
    database: "SQLite",
    modules: ["Discover", "Quotes", "Synopsis"],
    timestamp: new Date().toISOString(),
  });
});

// Mount modules
app.use("/api", discoverRoutes);
app.use("/api/quotes", quotesRoutes);
app.use("/api/emergency", emergencyRoutes);
app.use("/api/cases", casesRoutes);
app.use("/api/synopsis", synopsisRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoutes);

// Serve built frontend in production
const DIST_DIR = path.join(process.cwd(), "dist");
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  // SPA fallback — serve index.html for all non-API routes
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
  console.log(`📁 Serving static frontend from ${DIST_DIR}`);
}

// Global Error Handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal Server Error", message: err.message });
});

// Start listening
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 MedGrid Express + SQLite API is live on port ${PORT}`);
    console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`🏠 Frontend:     http://localhost:${PORT}`);
    console.log(`💬 Quotes:       http://localhost:${PORT}/api/quotes`);
    console.log(`🚨 Emergency:    http://localhost:${PORT}/api/emergency/triage`);
    console.log(`======================================================\n`);
  });
}

export default app;
