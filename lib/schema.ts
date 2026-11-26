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
  unit: z.string().optional().default(""),
  referenceRange: z.string().optional().default(""),
  verificationStatus: z.enum(["verified", "manual_verification_needed"]).optional().default("manual_verification_needed"),
  status: z.enum(["normal", "warning", "critical"]),
  plainEnglishExplanation: z.string().describe(
    "Simple explanation of what this number means"
  ),
  sourceReference: SourceReferenceSchema,
});

export const ReportCompletenessSchema = z.object({
  totalPages: z.number().int().positive().nullable().default(null),
  pagesProcessed: z.array(z.number().int().positive()).default([]),
  unreadablePages: z.array(z.number().int().positive()).default([]),
  testsDetected: z.number().int().nonnegative().default(0),
  valuesExtracted: z.number().int().nonnegative().default(0),
  abnormalValues: z.number().int().nonnegative().default(0),
  findingsRequiringManualVerification: z.number().int().nonnegative().default(0),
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
  reportCompleteness: ReportCompletenessSchema.optional(),
});

export type SourceReference = z.infer<typeof SourceReferenceSchema>;
export type LabMetric = z.infer<typeof LabMetricSchema>;
export type PrescriptionItem = z.infer<typeof PrescriptionItemSchema>;
export type SafetyAlert = z.infer<typeof SafetyAlertSchema>;
export type MultilingualText = z.infer<typeof MultilingualTextSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResponseSchema>;
