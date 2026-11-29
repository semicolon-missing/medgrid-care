# MedGrid Express.js + SQLite Backend

This backend implements the architecture and tech stack specified in **Slide 4 (Architecture)** and **Slide 5 (Technical Approach)** of `MEDGRID-SEC (2)-1.pdf`.

---

## Tech Stack Alignment

* **Runtime & Framework**: Node.js + Express.js
* **Database**: SQLite (18 relational data entities)
* **API Style**: RESTful JSON API with CORS and audit trail logging
* **Core Philosophy**:
  * **Build**: Small enough to build and test end-to-end with 3 modules: **Discover**, **Quotes**, and **Synopsis**.
  * **Decide**: Plain-code rules flag emergencies; AI never diagnoses or makes medical decisions.
  * **Route**: Hospitals scored on travel time, capability, capacity, and past reliability. Ability to pay is never read.
  * **Trust**: Doctors carry verification levels (L0 to L4); AYUSH programs carry evidence labels; all data shares are audit logged.

---

## 18 SQLite Data Entities

1. `system_meta` — Platform configuration, emergency numbers (112, 102), countries, and languages.
2. `hospitals` — Accredited medical centers, coordinates, ER availability, bed counts.
3. `doctors` — Medical specialists with trust verification levels (L0 to L4).
4. `treatments` — Allopathy and AYUSH procedures with search keywords.
5. `packages` — Itemized allopathy pricing (labeled as assumptions).
6. `ayush_programs` — Traditional programs with mandatory evidence labels and safety notes.
7. `ayush_practitioners` — Board-registered practitioners (NCISM / NCH).
8. `ambulances` — Simulated real-time ambulance tracking.
9. `quotes` — Patient medical inquiries.
10. `consent_audit_log` — Identity and consent logging prior to data sharing.
11. `emergency_incidents` — Triage sessions evaluated by deterministic rules.
12. `hospital_ratings` — Past reliability and response metrics used by routing engine.
13. `travel_visas` — Medical visa & AYUSH visa guidelines.
14. `travel_stays` — Verified patient accommodations.
15. `travel_transfers` — Airport pickup and transfer options.
16. `patient_cases` — 4-stage workflow (Stage 1 Inquire, Stage 2 Prepare, Stage 3 Treat, Stage 4 Recover).
17. `teleconsultations` — Video consultation schedule records.
18. `escrow_deposits` — Simulated escrow payments prior to treatment travel.

---

## Running Locally

```bash
# 1. Seed or re-seed the SQLite database
npm run db:seed

# 2. Start the Express API server (default port: 3001)
npm run server
```

### Main API Endpoints

* **Health**: `GET /api/health`
* **Discover**:
  * `GET /api/treatments?q=knee`
  * `GET /api/hospitals?city=Delhi`
  * `GET /api/doctors`
  * `GET /api/packages`
  * `GET /api/ayush/programs`
  * `GET /api/travel`
* **Quotes**:
  * `POST /api/quotes` (requires consent; writes to `consent_audit_log`)
  * `GET /api/quotes/audit-trail`
* **Synopsis / SOS**:
  * `POST /api/emergency/triage` (plain-code rule evaluation)
  * `POST /api/emergency/route` (fair hospital scoring)
  * `GET /api/emergency/ambulances`
* **Workflow Stages**:
  * `GET /api/cases`
  * `POST /api/cases`
  * `POST /api/cases/:id/transition`

---

## Free-Tier Deployment Options

Because SQLite is stored in `server/data/medgrid.sqlite`, hosting on a free tier requires persistent storage or server hosting:

### Option A: Render.com (Recommended Free Tier)
1. Push this repo to GitHub.
2. In Render, click **New > Web Service**.
3. Set:
   * **Runtime**: Node
   * **Build Command**: `npm install && npm run db:seed`
   * **Start Command**: `npm run server`
4. Deploy for free.

### Option B: Fly.io (Free Tier with Persistent Volume)
1. Install flyctl: `curl -L https://fly.io/install.sh | sh`
2. Run `fly launch`
3. Attach a 1GB persistent volume: `fly volumes create medgrid_data --size 1`
4. Mount volume to `/server/data` in `fly.toml`.

### Option C: Koyeb (Free Container Tier)
1. Connect GitHub repository.
2. Choose **Node.js** builder with start command `npm run server`.
