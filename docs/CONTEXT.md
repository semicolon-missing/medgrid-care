# MedGrid — context for developers and AI agents

Read `README.md`, then `docs/REPORT_ALIGNMENT.md`. The project report (`MedGrid_ProjectReport.docx`) and the slides
(`MEDGRID-SEC (2)-1.pdf`) are the specification; keep the code matching them.

## Rules that must never be broken

1. Decisions are plain-code rules (`server/engine/`). No AI in diagnosis, matching or any medical decision.
2. Hospital scoring never reads insurance or ability to pay (`rankHospitals` whitelists its inputs; test T8).
3. No record is stored or shared without consent; every share goes into `audit_log`.
4. Every provider record has `source_id` and `recorded_at`. Doctors have levels L0–L4. AYUSH programmes have an
   evidence label. Every price is an assumption (`is_assumption = 1`, enforced by a CHECK constraint).
5. Exactly 18 entities (`ENTITY_TABLES` in `server/db.ts`). Adding a table means changing the report too.
6. The front end reads data only through `/api`; it never imports the seed file.
7. AYUSH text must not claim to cure or heal (the validator rejects banned words).

## Architecture

React SPA (`src/`, Vite + TanStack Router + Tailwind) → `/api` → Express (`server/app.ts`) → SQLite
(`node:sqlite`). Development: Vite on :8080 proxies `/api` to Express on :3001 (`npm run dev`). Production:
Express serves `dist/` and the API on one port (`npm run build && npm start`).

## Changing data

Edit `server/seed/medgrid-seed.json`, run `npm run validate`, then `npm run db:reset`. A changed `SCHEMA_VERSION`
in `server/db.ts` makes the server rebuild and reseed the database on its next start.

## Tests

`npm test` runs the T1–T12 report tests and the engine tests against an in-memory database. `npm run test:e2e`
runs the browser click path from `docs/DEMO_SCRIPT.md`.
