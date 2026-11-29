import { z } from "zod";

/**
 * MedGrid data schema — the single contract for src/data/medgrid.json.
 * Every page renders from this data. Never hardcode prices or names in components.
 */

export const systemSchema = z.enum(["allopathy", "ayurveda", "homeopathy", "yoga", "unani", "siddha", "naturopathy"]);
export const ayushSystemSchema = z.enum(["ayurveda", "homeopathy", "yoga", "unani", "siddha", "naturopathy"]);

const id = z.string().min(1);
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

export const hospitalSchema = z.object({
  id,
  name: z.string().min(1),
  city: z.string().min(1),
  accreditation: z.string().min(1),
  verified: z.boolean(),
  verificationSource: z.string().min(1),
  bedsTotal: z.number().int().nonnegative(),
  /** Simulated: not a live feed. */
  bedsAvailable: z.number().int().nonnegative(),
  specialties: z.array(z.string().min(1)).min(1),
  languages: z.array(z.string().min(1)).min(1),
  erAvailable: z.boolean(),
  lat,
  lng,
});

export const doctorSchema = z.object({
  id,
  name: z.string().min(1),
  specialty: z.string().min(1),
  hospitalId: id,
  languages: z.array(z.string().min(1)).min(1),
  experienceYears: z.number().int().nonnegative(),
  verified: z.boolean(),
  registryName: z.string().min(1),
  verificationLevel: z.string().optional(),
});

export const treatmentSchema = z.object({
  id,
  name: z.string().min(1),
  system: systemSchema,
  description: z.string().min(1),
  typicalDays: z.number().int().positive(),
  /** Optional search synonyms, e.g. "TKR" for knee replacement. */
  keywords: z.array(z.string()).optional(),
});

export const packageSchema = z.object({
  id,
  treatmentId: id,
  hospitalId: id,
  priceUSD: z.number().positive(),
  /** Every price is an assumption. Must always be true. */
  isAssumption: z.literal(true),
  inclusions: z.array(z.string().min(1)).min(1),
  exclusions: z.array(z.string().min(1)).min(1),
  stayDays: z.number().int().positive(),
});

export const ayushProgramSchema = z.object({
  id,
  treatmentId: id,
  name: z.string().min(1),
  system: ayushSystemSchema,
  days: z.number().int().positive(),
  inclusions: z.array(z.string().min(1)).min(1),
  evidenceLabel: z.string().min(1),
  practitionerIds: z.array(id).min(1),
  safetyNote: z.string().min(1),
});

export const ayushPractitionerSchema = z.object({
  id,
  name: z.string().min(1),
  system: ayushSystemSchema,
  registry: z.enum(["NCISM", "NCH", "CCRYN", "CCRH", "CCRUM", "CCRS", "Ministry of AYUSH"]),
  verified: z.boolean(),
  centre: z.string().min(1),
});

export const ambulanceRecordSchema = z.object({
  id,
  hospitalId: id,
  vehicleId: z.string().min(1),
  status: z.enum(["available", "en_route", "at_hospital", "off_duty"]),
  lat,
  lng,
  simulated: z.literal(true),
});

export const quoteRequestSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  country: z.string().trim().min(1, "Please choose a country").max(80),
  language: z.string().trim().min(1, "Please choose a language").max(40),
  treatmentId: z.string().min(1, "Please choose a treatment"),
  packageId: z.string().optional(),
  message: z.string().trim().max(1000).optional(),
  consentGiven: z.boolean().default(true),
  recordsStatus: z.enum(["complete", "incomplete"]).default("complete"),
  simulated: z.literal(true),
});

export const travelItemSchema = z.object({
  id,
  title: z.string().min(1),
  summary: z.string().min(1),
  points: z.array(z.string().min(1)).min(1),
  isAyush: z.boolean().optional(),
});

export const travelHelpSchema = z.object({
  disclaimer: z.string().min(1),
  visa: z.array(travelItemSchema).min(1),
  stay: z.array(travelItemSchema).min(1),
  transfer: z.array(travelItemSchema).min(1),
});

export const metaSchema = z.object({
  version: z.string(),
  placeholder: z.boolean(),
  owners: z.record(z.string()),
  emergency: z.object({
    number: z.string().min(1),
    label: z.string().min(1),
    ambulanceNumber: z.string().min(1),
  }),
  languages: z.array(z.string().min(1)).min(1),
  countries: z.array(z.string().min(1)).min(1),
  demo: z.object({
    ambulanceSeed: z.number().int(),
    patientLocation: z.object({ lat, lng, label: z.string() }),
    quotePrefill: z.object({
      name: z.string(),
      country: z.string(),
      language: z.string(),
      treatmentId: z.string(),
      packageId: z.string().optional(),
      message: z.string().optional(),
    }),
    comparePackageIds: z.tuple([z.string(), z.string()]),
  }),
});

export const medGridSchema = z.object({
  meta: metaSchema,
  hospitals: z.array(hospitalSchema),
  doctors: z.array(doctorSchema),
  treatments: z.array(treatmentSchema),
  packages: z.array(packageSchema),
  ayushPrograms: z.array(ayushProgramSchema),
  ayushPractitioners: z.array(ayushPractitionerSchema),
  ambulances: z.array(ambulanceRecordSchema),
  travelHelp: travelHelpSchema,
});

export type System = z.infer<typeof systemSchema>;
export type Hospital = z.infer<typeof hospitalSchema>;
export type Doctor = z.infer<typeof doctorSchema>;
export type Treatment = z.infer<typeof treatmentSchema>;
export type Package = z.infer<typeof packageSchema>;
export type AyushProgram = z.infer<typeof ayushProgramSchema>;
export type AyushPractitioner = z.infer<typeof ayushPractitionerSchema>;
export type AmbulanceRecord = z.infer<typeof ambulanceRecordSchema>;
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
export type TravelItem = z.infer<typeof travelItemSchema>;
export type TravelHelp = z.infer<typeof travelHelpSchema>;
export type MedGridMeta = z.infer<typeof metaSchema>;
export type MedGridData = z.infer<typeof medGridSchema>;
