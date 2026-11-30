# Live demo script (about 8 minutes)

Rehearse it automatically with `npm run test:e2e`. Before starting: open the coordinator console and click
**Reset demo data**.

| # | Screen | Do this | Say this | Report |
|---|---|---|---|---|
| 1 | Home | Point at the four capabilities and the market figures | "One platform, four capabilities: Discover, Quote, Travel help, Synopsis." | §1.1, slides |
| 2 | Home | Search **knee** | "A patient abroad searches in plain words, by treatment or by system." | T1 |
| 3 | Treatment | Change **Arriving at** from DEL to MAA | "Hospitals are ranked by S(h) = w1·T + w2·C + w3·A + w4·R. The ranking changes with the arrival airport. Insurance and ability to pay are never read." | Eq. 2.1, T8 |
| 4 | Treatment | Open **Why this score**; point at the source stamp and capacity band | "Every record shows its source and time. Capacity is a band sent by the hospital on WhatsApp, not a live bed count." | T3 |
| 5 | Treatments | Filter **Ayurveda**, open Panchakarma | "AYUSH programmes carry evidence labels, from RCT-supported to no evidence cited." | T2 |
| 6 | Doctor | Open Dr. P. Sen, then Dr. A. Sharma | "L0 is unverified; L4 is institution-attested." | T4, Table 2.3 |
| 7 | Compare | Show inclusions and exclusions, click **Free quote here** | "Itemised packages, side by side." | §2.2 |
| 8 | Quote | **Fill demo details**, untick consent, Send | "No consent, nothing is stored or shared. Rule R1." | T5 |
| 9 | Quote | Tick consent, choose **French**, untick one record, Send | "Rule R2 asks for the missing file, in the patient's language." | T6, Fig. 2.3 |
| 10 | Track | Tick the missing record, **Send records** | "Records complete: rule R3 issues a free quote in French, and the records are shared and logged." | T7 |
| 11 | Track | **Prepare synopsis** → Print one page | "A one-page summary for the hospital before arrival, from consented records only." | T10 |
| 12 | Coordinator | Open the case: book a teleconsult, enter a doctor's name, **Suitable**, record the bill | "The doctor decides, not the software. The final bill check gives the quote-to-bill variance, Equation 3.1." | Stage 1 and 3, Eq. 3.1 |
| 13 | Coordinator → Share log | Scroll the log | "Every share, with time and identity." | T11 |
| 14 | Coordinator → Capacity | Set the top hospital to **full**, go back to step 3 | "A WhatsApp capacity update changes the ranking straight away." | §2.7 |
| 15 | How it works | Show the live 18-entity counts and the T1–T12 table, then run `npm test` | "All twelve test cases run against the real API and a fresh database." | §3.4, T9, T12 |

## Likely questions

- **Where is the AI?** Nowhere in a decision. Rules (`server/engine/rules.ts`) and scoring
  (`server/engine/scoring.ts`) are plain, deterministic code that a clinician can read.
- **How is fairness enforced?** `rankHospitals` copies only `treatmentId` and `arrivalCode` from the case.
  Test T8 changes insurance and payment fields and asserts the scores are identical.
- **Is the data real?** Hospital names are real institutions, but doctors, prices, capacity bands and
  reliability figures are sample data, and the site says so. The pilot (roadmap T2) replaces them with verified
  listings.
- **Are quotes machine-translated?** No. They use fixed templates in 7 languages; provider names stay in English
  (report §2.4).
- **Why SQLite?** It is an embedded database in one file with no separate server, enough for the prototype
  (§1.3, §3.1). PostgreSQL is the step for a multi-user launch.
