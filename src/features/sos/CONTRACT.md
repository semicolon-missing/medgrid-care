# SOS integration contract (Person 3 ↔ Person 6)

The app is already wired. Drop your code into this folder; no other file needs to change.

## Fixed points (do not rename)

| What | Where |
| --- | --- |
| Route | `src/routes/sos.tsx` renders `<SosFlow {...props} />` inside an error boundary |
| Entry | `src/features/sos/index.ts` must export `SosFlow` |
| Props | `SosFlowProps` in `types.ts` (hospitals, ambulances, emergency, patientLocation, patient, seed, demo, onCancel) |
| Shared types | `RedFlagResult`, `RoutingResult` (hospitalId, score, reason), `ErCard`, `AmbulanceState` in `types.ts` |
| Data | Hospitals and ambulance records come from `src/data/medgrid.json` via props. Do not import other data. |

## What the current stub does (replace freely)

- `redFlags.ts`: plain regex rules for chest pain, stroke signs, severe bleeding, breathing trouble. **No AI.**
- `routing.ts`: score = distance + simulated beds + matching specialty. ER required.
- `ambulance.ts`: seeded path (`mulberry32(seed)`), so `?demo=1` is repeatable.
- `SimMap.tsx`: offline SVG map, no tiles or network.
- `SosFlow.tsx`: ER card shows on arrival, no manual steps.

## Requirements the final flow must meet

1. Tap SOS → ER card with no manual steps.
2. Cancel bar (with confirm).
3. Emergency number button always visible (`emergency.number` from data).
4. Map with a moving ambulance.
5. Everything fake is labeled with `<SimulatedBadge />` from `@/components/medgrid/labels`.
6. The AI never diagnoses. Red flags are decided by code rules only.
7. No console errors. `npm run test:path` must pass; it looks for these test ids:
   `emergency-number`, `best-er`, `er-card`, `sos-map`, `ambulance-marker`, `cancel-bar`, `simulated-badge`.
8. Must work offline (no map tiles or external APIs).
