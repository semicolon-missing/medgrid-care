import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "node:path";

// MedGrid front end: a React single-page app. In production it is built to dist/
// and served by the Express API (server/index.ts) on one port. In development
// Vite serves the app on :8080 and proxies /api to Express on :3001.
export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  server: {
    port: 8080,
    proxy: {
      "/api": { target: "http://localhost:3001", changeOrigin: true },
    },
  },
  preview: { port: 8080 },
  build: { outDir: "dist", emptyOutDir: true },
});
