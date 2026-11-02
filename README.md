# Medgrid Care Compass

You are building the MedGrid web app demo. MedGrid is a medical tourism platform for foreign patients in India covering allopathy, Ayurveda and homeopathy. The demo runs ENTIRELY on mock data, with no real backend, real payments or real GPS. It will be shown in a 5-minute pitch and recorded as an 80-second click path.



## Stack

- Vite + React + TypeScript + React Router + Tailwind CSS.

- No backend. All data comes from one merged JSON file, loaded at build time.

- ONE command must start everything: `npm run demo` (install check, data validation, dev server). Test it from a clean clone.

- Must work offline once installed (no external API calls, no CDN-only assets that break offline).



## Hard rules (non-negotiable)

1. Every price is shown with the label "Assumption".

2. Every fake element says "Simulated": bed availability, payments, ambulance GPS, the ER board, quote submission. Use a small visible badge component.

3. AYUSH pages never claim a cure or effectiveness. Every Ayurveda and homeopathy program shows an evidence label. Use neutral wording like "traditional practice", not "treats" or "heals".

4. The AI never diagnoses. Red flags (chest pain, stroke signs, severe bleeding, breathing trouble) are decided by plain code rules, not AI.

5. Do not claim how MedGrid earns money. No commission or fee claims anywhere.

6. No hardcoded prices or names in components. Everything renders from the data file.



## Step 1: Schema and data (do this first)

Create `src/data/schema.ts` (TypeScript types plus a zod schema) and `src/data/medgrid.json` (one merged file). Entities:

- Hospital: id, name, city, accreditation, verified (bool), verificationSource, bedsTotal, bedsAvailable (simulated), specialties[], languages[], erAvailable, lat, lng.

- Doctor: id, name, specialty, hospitalId, languages[], experienceYears, verified, registryName.

- Treatment: id, name, system ("allopathy" | "ayurveda" | "homeopathy"), description, typicalDays.

- Package (allopathy): id, treatmentId, hospitalId, priceUSD, isAssumption (always true), inclusions[], exclusions[], stayDays.

- AyushProgram: id, treatmentId, system, days, inclusions[], evidenceLabel, practitionerIds[], safetyNote.

- AyushPractitioner: id, name, system, registry ("NCISM" | "NCH"), verified, centre.

- AmbulanceRecord: id, hospitalId, vehicleId, status, lat, lng, simulated: true.

- Quote request: name, country, language, treatmentId, packageId, message, simulated: true.

- Travel help: visa (including AYUSH visa explainer), stay, transfer.



Seed with placeholder data in the right counts so other people can replace it: 5 allopathy packages, 10 hospitals, 6 doctors, 3 Ayurveda programs, 2 homeopathy programs, 6 AYUSH practitioners, 5 ambulance records. Make sure "knee replacement" and "panchakarma" are searchable and produce good results for the demo.



Add `scripts/validate-data.ts` that validates the JSON against the schema and prints clear errors (file, field, id). Fail the run on any error. Also check: every package prices carry isAssumption=true; every AYUSH program has an evidenceLabel; no AYUSH text contains banned words (cure, cures, treats, heals, guaranteed, effective). Wire it into `npm run demo` and `npm run validate`.



## Step 2: Eight pages

Home, Treatments (list with search), Treatment detail, Hospitals (list), Hospital detail, Doctor profile, Compare (two hospitals side by side with itemized packages), Quote form (free, language selector, shows a "Simulated" confirmation).

- Search must handle "knee replacement" and "panchakarma".

- Compare page reads prices straight from the data (no copies), shows inclusions/exclusions, and labels prices "Assumption".

- Add a Travel help page (visa including AYUSH visa, stay, transfer), reading from data.

- Add a persistent header with an SOS button on every page.

- Build in this order: Home, Treatments + search, Treatment detail, Compare, Quote, then the rest. Admin and reviews pages are the FIRST things to cut, so do not build them unless everything else is done.



## Step 3: SOS integration contract with Person 3

Person 3 builds the SOS screen, symptom intake, ER card, routing score and simulated ambulance. Create a clearly defined integration point so their work plugs in without rewrites:

- Route `/sos` renders `<SosFlow />` imported from `src/features/sos/index.ts`. Create a working stub so the app runs before their code arrives.

- Shared types in `src/features/sos/types.ts`: RedFlagResult, RoutingResult (hospitalId, score, reason), ErCard, AmbulanceState.

- The SOS flow reads hospitals and ambulance records from the same data file.

- Requirements the final flow must meet: tap to ER card with no manual steps, cancel bar, always-visible emergency number button, a map with a moving ambulance, everything labeled "Simulated".



## Step 4: Demo readiness

- `docs/CLICK_PATH.md`: the exact 80-second path: search "knee replacement", then "panchakarma"; open a treatment page and compare two hospitals; submit the quote form; press SOS, show the emergency number and best-fit ER, show the ER card and moving ambulance.

- A `?demo=1` mode that pre-fills the quote form and uses a fixed seed for the ambulance route so the recording is repeatable.

- An error boundary on every route so one crash never blanks the demo.

- Playwright smoke test that runs the full click path and fails on any console error or failed navigation: `npm run test:path`.

- README with: one-command start, data update steps, how to run validation, how to capture the four screenshots (search, compare, quote, SOS + ER card).



## Definition of done

- `npm run demo` starts the app from a clean clone.

- The click path runs without errors (smoke test passes).

- Compare page matches the package data exactly; every price says "Assumption".

- No AYUSH text contains a cure or effectiveness claim; every program shows an evidence label.

- Every fake element visibly says "Simulated".

- Code is committed and tagged `freeze` after the final check. After that tag, only crash fixes.



Work in the order above. After each step, run validation and the build, and tell me what changed, what is stubbed, and what I need from other people (data from Persons 2, 4 and 5; SOS code from Person 3).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d01edcf5-87ed-4cbe-a15b-0e84941cdf11).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
