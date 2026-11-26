import { z } from "zod";

export const AnatomicalRegionEnum = z.enum([
  "lungs_and_airspaces",
  "pleura",
  "cardiomediastinum",
  "bones_and_chest_wall",
  "soft_tissues",
  "subdiaphragmatic",
  "upper_limb",
  "lower_limb",
  "pelvis_and_hip",
  "spine",
  "joints",
  "bones",
  "other",
]);

export const FindingStatusEnum = z.enum([
  "normal",
  "abnormal_finding",
  "uncertain",
  "limited_view",
]);

export const ImageQualityRatingEnum = z.enum([
  "diagnostic",
  "suboptimal",
  "inadequate",
]);

export const AnatomicalObservationSchema = z.object({
  region: AnatomicalRegionEnum,
  label: z.string().describe("Human-readable label for the anatomical region"),
  observation: z
    .string()
    .describe("Clinical descriptive observation of this anatomical area"),
  status: FindingStatusEnum,
  plainLanguageExplanation: z
    .string()
    .describe("Simple, patient-friendly explanation in plain English"),
});

export const ImageQualitySchema = z.object({
  rating: ImageQualityRatingEnum,
  view: z.string().describe("Identified radiographic view, e.g., PA, AP, Lateral, or Unclear"),
  inspiration: z.enum(["adequate", "poor", "unclear"]),
  penetration: z.enum(["adequate", "underexposed", "overexposed", "unclear"]),
  rotation: z.enum(["none", "mild", "significant", "unclear"]),
  technicalLimitations: z.array(z.string()).default([]),
});

export const TerminologyItemSchema = z.object({
  term: z.string(),
  definition: z.string(),
  contextInReport: z.string(),
});

export const WrittenReportAnalysisSchema = z.object({
  hasWrittenReport: z.boolean(),
  examinationType: z.string().optional().default(""),
  radiologistFindings: z.array(z.string()).default([]),
  radiologistImpression: z.string().optional().default(""),
  terminologyGlossary: z.array(TerminologyItemSchema).default([]),
  followUpRecommendations: z.array(z.string()).default([]),
});

export const CorrelationAndSynthesisSchema = z.object({
  comparisonAvailable: z.boolean(),
  correlationSummary: z.string().default(""),
  agreements: z.array(z.string()).default([]),
  potentialDifferencesOrNuances: z.array(z.string()).default([]),
  radiologistReviewNeeded: z.boolean().default(true),
});

export const XrayAnalysisResponseSchema = z.object({
  summary: z.string().describe("High-level educational summary of the X-ray examination"),
  examinationType: z.string().default("Chest Radiograph"),
  imageQuality: ImageQualitySchema,
  anatomicalObservations: z.array(AnatomicalObservationSchema),
  unreliableOrObscuredAreas: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
  writtenReportAnalysis: WrittenReportAnalysisSchema,
  correlation: CorrelationAndSynthesisSchema,
  doctorQuestions: z.array(z.string()).default([]),
  educationalDisclaimer: z
    .string()
    .default(
      "CareClarify X-Ray Understanding is an educational and health-literacy assistant, NOT a medical diagnostic tool. These observations cannot substitute for an official reading by a qualified radiologist."
    ),
});

export type AnatomicalObservation = z.infer<typeof AnatomicalObservationSchema>;
export type ImageQuality = z.infer<typeof ImageQualitySchema>;
export type TerminologyItem = z.infer<typeof TerminologyItemSchema>;
export type WrittenReportAnalysis = z.infer<typeof WrittenReportAnalysisSchema>;
export type CorrelationAndSynthesis = z.infer<typeof CorrelationAndSynthesisSchema>;
export type XrayAnalysisResult = z.infer<typeof XrayAnalysisResponseSchema>;
