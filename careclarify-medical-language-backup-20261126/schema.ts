import { z } from "zod";

export const SourceReferenceSchema = z.object({
  pageNumber: z.number().int().positive().nullable(),
  evidence: z.string().describe(
    "A short exact excerpt from the report supporting this result"
  ),
});

export const LabMetricSchema = z.object({
  testName: z.string().describe("Name of the test, e.g., Hemoglobin"),
  value: z.string().describe("Measured value with units, e.g., 11.2 g/dL"),
  status: z.enum(["normal", "warning", "critical"]),
  plainEnglishExplanation: z.string().describe(
    "Simple explanation of what this number means"
  ),
  sourceReference: SourceReferenceSchema,
});

export const PrescriptionItemSchema = z.object({
  medicineName: z.string(),
  dosage: z.string(),
  frequency: z.string(),
  timing: z.object({
    morning: z.boolean(),
    afternoon: z.boolean(),
    night: z.boolean(),
  }),
});

export const SafetyAlertSchema = z.object({
  alertType: z.enum(["conflict", "timing", "general"]),
  message: z.string(),
});

export const MultilingualTextSchema = z.object({
  en: z.string().optional().default(""),
  kn: z.string().optional().default(""),
  hi: z.string().optional().default(""),
  ta: z.string().optional().default(""),
  te: z.string().optional().default(""),
});

export const AnalysisResponseSchema = z.object({
  summary: z.string(),
  labMetrics: z.array(LabMetricSchema),
  prescriptions: z.array(PrescriptionItemSchema),
  safetyAlerts: z.array(SafetyAlertSchema),
  doctorQuestions: z.array(z.string()),
  // Supports both backward compatible string and new structured multilingual object
  regionalAudioText: z.union([z.string(), MultilingualTextSchema]),
});

export type SourceReference = z.infer<typeof SourceReferenceSchema>;
export type LabMetric = z.infer<typeof LabMetricSchema>;
export type PrescriptionItem = z.infer<typeof PrescriptionItemSchema>;
export type SafetyAlert = z.infer<typeof SafetyAlertSchema>;
export type MultilingualText = z.infer<typeof MultilingualTextSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResponseSchema>;
