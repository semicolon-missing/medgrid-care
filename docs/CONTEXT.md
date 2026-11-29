# MedGrid — Agent Context, Decisions & Objectives

> **For future AI agents (and human developers) working on this codebase.**
> Read this before making changes. It records every significant architectural decision, the
> project goals and what has already been built.

---

## 1. What MedGrid Is

MedGrid is a **medical tourism platform for India** (academic B.Tech project, University of Delhi).
Its tagline is "Plan · Book · Heal". The market it serves: USD 8.7 bn (2025) → USD 16.2 bn (2030).

**Core thesis:** International patients face scattered information, unclear costs, trust gaps and
travel uncertainty. MedGrid brings allopathy + AYUSH treatment discovery, free quotes, and journey
planning into a single verifiable place.

**Three design commitments that must never be violated:**
1. All decisions are made by **plain-code rules** (not AI). AI is restricted to technical automation.
2. Hospital scoring uses travel time, capability, capacity, reliability — **never insurance or ability to pay**.
3. Trust is made visible: sources + timestamps on every record, L0–L4 doctor verification, AYUSH evidence labels, and a log of every share.

---

## 2. Architecture

```
Browser (React + TanStack Router)
        │  REST over /api/*
Express.js API server  (server/)
        │
   SQLite DB  (server/data/medgrid.sqlite)
   Static data  (src/data/medgrid.json)  ← read by frontend directly
```

- **Frontend**: React 18, TanStack Router (file-based routes in `src/routes/`), Tailwind CSS v4, shadcn/ui components
- **Backend**: Node.js + Express (TypeScript, `tsx` for dev), node:sqlite (native, no better-sqlite3)
- **Database**: SQLite at `server/data/medgrid.sqlite`; schema in `server/db.ts`; seed in `server/seed.ts`
- **Static data**: `src/data/medgrid.json` (validated by `src/data/schema.ts`). Frontend reads this directly — no API call for browsing. API is only for writes (quotes, auth) and admin.

### Ports (dev)
| Service | Port |
|---------|------|
| Vite dev server (frontend) | 5173 |
| Express API | 3001 |

In production, Vite output is served as static files by Express on port 3001 (or whatever `PORT` env sets).

---

## 3. Module Map

| Module | Route(s) | Status |
|--------|----------|--------|
| **Discover** | `/treatments/`, `/treatments/$treatmentId`, `/hospitals/`, `/hospitals/$hospitalId`, `/doctors/$doctorId` | ✅ Built |
| **AYUSH Centres** | `/ayush` | ✅ Built (new dedicated page, separate from treatments) |
| **Compare** | `/compare` | ✅ Built |
| **Quotes** | `/quote`, `/quote-status` | ✅ Built (real API submission) |
| **Synopsis** | `/synopsis` | ✅ Built |
| **SOS / Emergency** | `/sos` | ✅ Built (rule-based, simulated) |
| **Travel Help** | `/travel` | ✅ Built |
| **Patient Auth** | `/login`, `/register`, `/profile` | ✅ Built (profile page added session 5) |
| **Admin Dashboard** | `/admin` | ✅ Built (password: medgrid2024) |

---

## 4. Data Layer

### `src/data/medgrid.json`
Single source of truth for all browse/display data. Validated by `npm run validate` on startup.
Schema defined in `src/data/schema.ts`.

**Do not add fields to medgrid.json without updating `schema.ts` first.**

#### Current counts (as of this writing)
| Entity | Count |
|--------|-------|
| Hospitals | 20 (JCI/NABH across 11 cities) |
| AYUSH Centres (via practitioners + programmes) | 12 centres / 10 programmes |
| Treatments (allopathy) | 6 |
| AYUSH Treatments | 4 (ayurveda, homeopathy, yoga, unani) |
| Packages | 11 |
| Doctors | 10 |
| AYUSH Practitioners | 12 |
| Ambulances | 5 |

### Schema extension rules
1. Add field to `schema.ts` first (Zod schema)
2. Update `medgrid.json` with real values for all existing items
3. Run `npm run validate` to confirm
4. Update the seed in `server/seed.ts` if the field should live in SQLite too

---

## 5. Backend API Routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/quotes` | None | Submit quote inquiry (consent required) |
| GET | `/api/quotes/:id` | None | Patient status lookup (strips admin fields if status=received) |
| GET | `/api/quotes` | None | List all quotes |
| GET | `/api/admin/quotes` | `x-admin-key` header | Admin: list all quotes |
| POST | `/api/admin/quotes/:id/reply` | `x-admin-key` header | Admin: reply to quote |
| PUT | `/api/admin/quotes/:id/status` | `x-admin-key` header | Admin: update status |
| POST | `/api/auth/register` | None | Patient registration |
| POST | `/api/auth/login` | None | Patient login → JWT |
| GET | `/api/auth/me` | Bearer JWT | Get current patient profile |
| PUT | `/api/auth/me` | Bearer JWT | Update patient profile |
| GET | `/api/emergency` | None | Emergency routing |
| GET | `/api/discover` | None | Treatment/hospital search |
| GET | `/api/synopsis` | None | Synopsis generation |
| GET | `/api/cases` | None | Cases |

### Auth model
- Patients authenticate with email + password (bcrypt hashed)
- JWT tokens, 7-day expiry, secret from `JWT_SECRET` env var
- Admin dashboard uses a static key `x-admin-key: medgrid-admin-2024` (demo only — change for production)

---

## 6. Patient Auth Flow

1. Patient registers at `/register` → `POST /api/auth/register` → JWT stored in localStorage
2. Patient logs in at `/login` → `POST /api/auth/login` → JWT stored in localStorage
3. Profile page at `/profile` → `GET /api/auth/me` with Bearer token
4. Quote form pre-fills name/country/language from stored profile
5. All quotes are linked to `patient_id` when submitted with auth token

---

## 7. AYUSH Centres — Design Decisions

- AYUSH has its **own dedicated route** at `/ayush` (not mixed into the treatments list)
- The treatments page still shows AYUSH treatments when searched (for discoverability)
- AYUSH centres in `medgrid.json` → `ayushPractitioners[].centre` field
- Added `yoga`, `unani`, `siddha`, `naturopathy` as AYUSH systems (schema extended)
- Each AYUSH programme carries an `evidenceLabel` — always shown prominently
- The `/ayush` page has tabs: All / Ayurveda / Yoga & Naturopathy / Unani / Siddha / Homoeopathy

---

## 8. Hosting & Deployment

### Environment variables
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3001 | Express port |
| `JWT_SECRET` | **Yes (prod)** | `dev-secret-change-me` | JWT signing secret |
| `VITE_API_BASE_URL` | No | `http://localhost:3001/api` | Frontend → API base URL |
| `NODE_ENV` | No | `development` | Set to `production` for prod |

### Production build & run
```bash
npm run build          # Vite builds to dist/
npm run server         # Starts Express, serves dist/ as static + API
```

Express serves `dist/index.html` for all unknown routes (SPA fallback).

### Docker
See `Dockerfile` in root. Single-stage Node image:
```
docker build -t medgrid .
docker run -p 3001:3001 -e JWT_SECRET=changeme medgrid
```

### Recommended hosting
- **Railway / Render / Fly.io**: connect repo, set `JWT_SECRET` env var, deploy. No special config needed.
- **VPS**: `npm install && npm run build && node -r tsx/esm server/index.ts`
- SQLite file persists at `server/data/medgrid.sqlite` — mount as a volume in Docker.

---

## 9. Key Constraints & Rules (from Project Report)

1. **Never diagnose**: The system makes zero medical decisions. All clinical decisions are by humans.
2. **Consent before share**: Every quote requires `consentGiven: true`. Enforced server-side.
3. **Fairness**: Hospital scoring formula `S(h) = w1·T(h) + w2·C(h) + w3·A(h) + w4·R(h)` — no insurance/payment input.
4. **Trust visibility**: Source + timestamp on every record. Doctor verification L0 (unverified) to L4 (institution-attested).
5. **AYUSH evidence labels**: Every AYUSH programme must carry an evidence label (e.g. "Traditional practice", "RCT-supported").
6. **Audit log**: Every record share is logged in `consent_audit_log`.
7. **Price is assumption**: Every package price must have `isAssumption: true`. Always labeled in UI.
8. **No AI decisions**: AI tools may only help with code/automation. No AI in clinical or matching logic.

---

## 10. What Was Built in Each Session

### Session 1 (initial)
- Full Discover, Treatments, Hospitals, Compare, Quote, SOS, Travel modules
- 10 hospitals, 5 AYUSH programmes, 5 treatments

### Session 2 (swarm)
- Synopsis module (`/synopsis`)
- Backend API (Express + SQLite): discover, quotes, emergency, cases, synopsis routes
- Quote real API submission + audit logging
- SOS rules engine improvements
- Travel assistance page
- Doctor verification levels
- Screenshots for project report

### Session 3
- Admin dashboard (`/admin`) with quote management and reply functionality
- Quote tracking page (`/quote-status`)
- Quote form posts to real API with fallback

### Session 4 (previous)
- **Patient auth**: register/login/profile pages + JWT auth backend
- **Data expansion**: 20 hospitals, 12 AYUSH centres, 8+ treatments
- **AYUSH centres tab**: dedicated `/ayush` page with system filter tabs
- **Hostable build**: Dockerfile, env docs, production Express static serving
- **This context doc**

### Session 5 (this session)
- **Profile page** (`/profile`): view + edit profile, sign-out, link to quotes — was missing despite routeTree referencing it
- **SiteHeader update**: added AYUSH nav link, Login/Profile button (shows Profile when token exists, Sign In otherwise)
- **Schema expanded**: `systemSchema` and `ayushSystemSchema` now include `yoga`, `unani`, `siddha`, `naturopathy`; practitioner `registry` enum extended with `CCRUM`, `Ministry of AYUSH`
- **Data expanded to target counts**:
  - Hospitals: 20 (fac_01–23, 20 unique JCI/NABH entries across Chennai, Delhi, Gurugram, Bengaluru, Mumbai, Ahmedabad, Lucknow, Vellore, Kochi, Hyderabad, Chandigarh)
  - Doctors: 10 (doc_01–16, covering Cardiology, Orthopaedics, CT surgery, Oncology, Neurology, Bone marrow, Emergency)
  - Treatments: 10 (allopathy: knee replacement, CABG, IVF, cataract, liver transplant, hip replacement; AYUSH: panchakarma, homeopathy consult, yoga retreat, unani consult)
  - Packages: 11 (covering knee, CABG, IVF, cataract x2, liver transplant, hip, bilateral knee, min-invasive CABG x2)
  - AYUSH Programs: 10 (panchakarma 14d/21d/rasayana/shirodhara, yoga retreat/chronic back, homeopathy 7d/14d/paeds, unani 7d)
  - AYUSH Practitioners: 12 (Ayurveda x5, Homeopathy x3, Yoga x1, Naturopathy x1, Unani x2)
- **AYUSH page updated**: tabs now include Yoga & Naturopathy, Unani, Siddha; dynamic filtering; updated meta description

---

## 11. File Naming Conventions

- Routes: `src/routes/<name>.tsx` (file-based, TanStack Router)
- Nested: `src/routes/<parent>.$param.tsx` or `src/routes/<parent>.index.tsx`
- Components: `src/components/medgrid/` (MedGrid-specific) or `src/components/ui/` (shadcn)
- Server routes: `server/routes/<name>.ts`
- Data: `src/data/` (static JSON + schema + helpers)

---

## 12. Testing

| Command | What it runs |
|---------|-------------|
| `npm run validate` | Zod-validates medgrid.json against schema.ts |
| `npm test` | Vitest unit tests in `src/test/` |
| `npm run test:path` | Playwright e2e click-path test |

The click path is defined in `docs/CLICK_PATH.md` and enforced by `e2e/click-path.spec.ts`.

---

## 13. Known Limitations (prototype)

- SQLite is not suitable for concurrent multi-user production traffic → migrate to PostgreSQL before launch
- Admin key is hardcoded (change before any real deployment)
- JWT secret has a dev default (always set `JWT_SECRET` env in production)
- Prices are assumptions, not verified — always labeled as such
- Bed availability numbers are simulated, not live feeds
- Language support in quotes is UI-only (not actual translation)
- AYUSH visa guidance is informational — partners must verify for each patient

---

*Last updated by AI agent — 2026-11-30*
