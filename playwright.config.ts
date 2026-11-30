import { defineConfig } from "@playwright/test";

// End-to-end rehearsal of the demo click path (docs/DEMO_SCRIPT.md).
// By default it builds nothing: it expects the production server on :3001
// (npm run build && npm start). Set BASE_URL to test a deployed copy.
const external = process.env["BASE_URL"];

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: {
    baseURL: external ?? "http://localhost:3001",
    viewport: { width: 1280, height: 800 },
  },
  ...(external
    ? {}
    : {
        webServer: {
          command: "npm start",
          url: "http://localhost:3001/api/health",
          reuseExistingServer: true,
          timeout: 60_000,
          env: { MEDGRID_DB: "server/data/e2e.sqlite", PORT: "3001" },
        },
      }),
});
