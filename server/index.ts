import { createApp, prepareDatabase } from "./app";
import { DB_PATH } from "./db";
import { USING_DEFAULT_SECRETS } from "./auth";

const PORT = Number(process.env["PORT"]) || 3001;
const HOST = process.env["HOST"] || "0.0.0.0";

const state = prepareDatabase();
const app = createApp();

app.listen(PORT, HOST, () => {
  console.log("\n  MedGrid is running");
  console.log(`  ▸ App and API  http://localhost:${PORT}`);
  console.log(`  ▸ Health       http://localhost:${PORT}/api/health`);
  console.log(`  ▸ Database     ${DB_PATH} (${state})`);
  if (USING_DEFAULT_SECRETS && process.env["NODE_ENV"] === "production")
    console.warn("  ⚠ JWT_SECRET is not set; using the development secret.");
  console.log("");
});
