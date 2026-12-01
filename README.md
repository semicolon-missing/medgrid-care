# MedGrid — a medical tourism platform for India

B.Tech (CSE) project, Faculty of Technology, University of Delhi.
MedGrid helps international patients find verified care in India, see clear itemised prices and plan their
journey. It covers allopathy and the AYUSH systems (Ayurveda, Yoga & Naturopathy, Unani, Siddha, Homoeopathy).

**Three modules, one API, one database of 18 entities** — exactly as in the project report:

| Module | What you can do | Pages |
|---|---|---|
| **Discover** | Search by treatment or system of medicine, hospitals ranked by Equation 2.1, itemised packages, capacity bands, trust labels, visa and AYUSH guidance | `/treatments`, `/hospitals`, `/ayush`, `/compare`, `/travel` |
| **Quotes** | Consent first, records checked by plain-code rules, missing files requested, free quote issued in the patient's language | `/quote`, `/quote-status` |
| **Synopsis** | One-page case summary for the receiving hospital, from consented records only; creation and share both logged | `/synopsis` |
| Coordinator console | Teleconsultation, doctor's decision, final bill check (Eq. 3.1), WhatsApp capacity updates, share log, pilot measures | `/admin` |
| How it works | Live architecture, 18-entity row counts, rules, scoring, trust model, T1–T12 map | `/about` |

## Run it

Requires **Node.js 22.13 or newer** (it uses the built-in `node:sqlite`).

```bash
npm install
npm run dev          # API on :3001 + web app on :8080 → open http://localhost:8080
```

Production (one process, one port; this is what you deploy):

```bash
npm run build        # React app → dist/
npm start            # Express serves dist/ and /api on http://localhost:3001
```

Coordinator console: **Sign in → Coordinator**, password `medgrid2024` (change it with `STAFF_PASSWORD`).

| Command | Purpose |
|---|---|
| `npm test` | Unit and API tests, including test cases **T1–T12** from Table 3.2 (fresh in-memory DB) |
| `npm run test:e2e` | Browser rehearsal of the demo click path (`npm run test:e2e:install` once) |
| `npm run validate` | Validate the seed data (sources, references, banned AYUSH claims, weights) |
| `npm run db:reset` | Reset the local database to the sample data |
| `npm run typecheck` / `npm run lint` | Static checks |

## Deploy (public URL for the demo)

See [docs/DEPLOY.md](docs/DEPLOY.md). Shortest route: push to GitHub → Render → **New → Blueprint** → pick the repo
(`render.yaml` is included). Or anywhere Docker runs:

```bash
docker build -t medgrid .
docker run -p 3001:3001 -e JWT_SECRET=$(openssl rand -hex 32) -e STAFF_PASSWORD=choose-one -v medgrid-data:/app/data medgrid
```

## Layout

```
server/            Express API (Node.js) and SQLite
  db.ts            the 18-entity schema
  engine/          rules.ts (Fig. 2.3) · scoring.ts (Eq. 2.1) · quoteLetter.ts (quote in 7 languages)
  enquiries.ts     Quotes + Synopsis logic, consent, share log, measures (§3.4.3)
  routes/          discover · enquiries · auth · admin
  seed/            medgrid-seed.json (sample data) + validator
  test/            T1–T12 and engine tests
shared/types.ts    API types shared by server and app
src/               React app (Vite, TanStack Router, Tailwind CSS); reads all data through /api
e2e/               Playwright demo click path
docs/DEPLOY.md     step-by-step hosting on Render and Cloudflare Tunnel
docs/ER_DIAGRAM.md entity–relationship diagram of the 18 tables (image: docs/er-diagram.png)
```

All hospitals, doctors, prices and capacity bands are **sample data** for demonstration. Prices are labelled as
assumptions. MedGrid gives information, not medical advice; it never diagnoses.
