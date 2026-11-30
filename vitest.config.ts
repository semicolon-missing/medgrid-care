import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  test: {
    globals: true,
    include: ["src/**/*.test.{ts,tsx}", "server/**/*.test.ts"],
    // Every test run uses a fresh in-memory database; the demo database is never touched.
    env: { MEDGRID_DB: ":memory:", NODE_ENV: "test" },
    setupFiles: ["./src/test/setup.ts"],
  },
});
