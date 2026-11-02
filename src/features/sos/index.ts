/**
 * Public entry for the SOS feature. The /sos route imports ONLY from here.
 * Person 3: replace the implementation files freely; keep these exports.
 */
export { SosFlow } from "./SosFlow";
export { evaluateRedFlags, RED_FLAG_RULES } from "./redFlags";
export { rankHospitals } from "./routing";
export type { RedFlagResult, RoutingResult, ErCard, AmbulanceState, SosFlowProps, RedFlagId } from "./types";
