# Project report ↔ implementation

How each claim in `MedGrid_ProjectReport.docx` and the `MEDGRID-SEC` slides maps to code and to a test.

| Report | Claim | Where it is implemented | Verified by |
|---|---|---|---|
| Abstract, §1.4, §2.1 | Three modules (Discover, Quotes, Synopsis), one API, one database of 18 entities | `server/app.ts`, `server/db.ts` (`ENTITY_TABLES`) | `health reports all 18 entities`, T12 |
| §1.1.3, slides | Allopathy and AYUSH (Ayurveda, Yoga & Naturopathy, Unani, Siddha, Homoeopathy) together | `server/seed/medgrid-seed.json`, `/treatments`, `/ayush` | T2, `covers every system of medicine` |
| Table 1.3, §2.8.1 | Search by treatment and by system of medicine | `GET /api/treatments?q=&system=` (`server/catalog.ts`) | T1, T2 |
| Table 1.3 | Itemised packages and capacity bands | `packages`, `capacity_updates`; `/compare`, ranking cards | T1 |
| §2.5.2, §2.8.1 | Source and time on every record | `source_id` and `recorded_at` on every provider table; `SourceStamp` component | T3 |
| Table 2.3 | Doctor verification L0–L4 | `verification_levels`; `VerificationBadge` | T4 |
| §2.5.2 | AYUSH evidence labels | `evidence_labels`; `EvidenceLabel` | T2 |
| §2.8.1 | Consent before any share; every share logged | `consents`, `audit_log`; `server/enquiries.ts` | T5, T11 |
| Fig. 2.3, §2.8.1 | Records complete? → request missing files → free quote | `server/engine/rules.ts` (R1–R3) | T6, T9 |
| §2.8.1 | Free quote in the patient's language | `server/engine/quoteLetter.ts` (7 languages, Arabic right-to-left) | T7 |
| §2.5.2 | After the teleconsultation the doctor decides; if declined, a second opinion | `recordDoctorDecision`, `nextStepAfterDoctor` | `a doctor who declines…` |
| Eq. 2.1, §2.8.1 | S(h) = w1·T + w2·C + w3·A + w4·R; weights are configuration | `server/engine/scoring.ts`; weights in `system_config` | `scoring components`, T1 |
| §2.4, §2.8.1 | Insurance and ability to pay are never read | `rankHospitals` copies only `treatmentId` and `arrivalCode` | T8 |
| §2.8.2 | Deterministic rules | No randomness or AI in `engine/` | T9 |
| §3.3.3 | Synopsis from consented records; creation and share logged | `generateSynopsis`, `synopses` table, `/synopsis` (printable) | T10 |
| Table 2.1, Stage 3 | Cost-band and final bill check | `recordFinalBill`, `COST_BAND` (−5% to +10%) | Eq. 3.1 test |
| Eq. 3.1 | V = (B_final − Q_quoted) / Q_quoted × 100% | `quoteToBillVariance` | Eq. 3.1 test |
| §3.4.3 | Quote reply time, data freshness, verification coverage, Time-to-Right-Care | `measures()`; Coordinator → Measures | manual |
| §2.7, §3.2 | Capacity updates by WhatsApp in the pilot | `POST /api/admin/capacity` (channel `whatsapp`) | `capacity updates by WhatsApp…` |
| §2.8.4 | Front end talks to the back end only through the API | `src/lib/api.ts`; the app loads `/api/catalog` at start and bundles no data | build output contains no seed data |
| Table 3.1 | Node.js, Express.js, React, HTML/CSS, SQLite | `package.json`; `node:sqlite` | — |
| Table 2.1 | Stages 2, 4, 5 and the SOS Command Center are proposed, not built | Shown as "Proposed" on `/about` | — |

## Changes since the previous version

- Replaced TanStack Start (SSR, Cloudflare build) with a plain React SPA served by Express. The old build never
  produced the `dist/` folder that the server and Dockerfile expected, so the app could not actually be hosted.
- Rebuilt the schema around the report's 18 entities. Removed the SOS, ambulance and escrow tables (future scope
  in the report); added data sources, verification levels, evidence labels, capacity updates, patient records,
  consents, persisted synopses and the audit log.
- Implemented Equation 2.1, the Figure 2.3 rules, quotes in the patient's language, the doctor's decision and
  the final bill check, none of which existed before.
- The coordinator password is now checked on the server; the browser bundle used to contain the password and
  the admin key.
- The quote form no longer shows a fake success message when the API is down.
- Tests T1–T12 now call the real API. Previously T5–T7 and T10 checked local variables, and T8 and T9 did not
  exist.
- Added the missing Siddha data, Ophthalmology for the cataract hospitals and Reproductive medicine for the IVF
  hospital.

## Report status

Filled in: session (2025 – 2029), University of Delhi seal, Figures 3.1–3.3 (screenshots of the running app),
Table 3.2 results (all Pass), and a note under Table 3.2 on how the tests are automated. The List of Figures and
List of Tables page numbers were updated to match.

Still to be written in by hand: roll numbers (title page and Table A.1), the guide's name and designation, the
Head of Department's name, and the project start and end dates in the Declaration.
