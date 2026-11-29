# MedGrid demo click path (about 80 seconds)

Start everything with one command: `npm run demo` (installs, validates data, starts the app on http://localhost:8080).
Rehearse automatically: `npm run test:path` (first time: `npm run test:path:install`).

| # | Screen | Action | Say |
|---|--------|--------|-----|
| 1 | Home | Type "knee" in search, press Search | "A patient abroad searches in plain words." |
| 2 | Treatments | Open the first result | "Every treatment shows allopathy packages and AYUSH programs." |
| 3 | Treatment detail | Point at the price and "Assumption" label | "Prices are itemized and labeled as assumptions." |
| 4 | Compare | Show two packages side by side, click "Free quote here" | "Compare inclusions, exclusions and stay." |
| 5 | Quote | Click "Fill demo details", then "Send request" | "A free quote in their language. Submission is simulated." |
| 6 | Hospitals | Open any hospital | "Verification source and simulated bed availability." |
| 7 | SOS (Person 3) | Tap SOS, answer intake, show ER card and ambulance | "Rules, not AI, decide red flags. Everything here is simulated." |

## Screenshots for Person 1 (slide 6)
Home search, Compare, Quote success, SOS ER card. Capture at 1280x800.

## Recording for Person 4
Record steps 1-7 in one take, save the file on two devices.

## Teammate data integration status
- Person 2: 5 packages, 10 hospitals, 6 doctors integrated in `src/data/medgrid.json`.
- Person 5: AYUSH programs and practitioners integrated.
- Person 4: 5 ambulance records integrated.
- Person 3: SOS rules, ER card and simulated ambulance tracking integrated.
- Person 6: Travel assistance (visas, stays, transfers) integrated.
Run `npm run validate` after each data drop; the app will not start on invalid data.
