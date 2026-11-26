import { XrayAnalysisResponseSchema } from "./lib/xray-schema.ts";

console.log("Testing X-ray Zod Schema validation...");

const sampleAnalysis = {
  summary: "This is a frontal chest radiograph showing clear lungs and normal cardiac size.",
  examinationType: "Chest Radiograph - Posteroanterior (PA)",
  imageQuality: {
    rating: "diagnostic",
    view: "PA",
    inspiration: "adequate",
    penetration: "adequate",
    rotation: "none",
    technicalLimitations: [],
  },
  anatomicalObservations: [
    {
      region: "lungs_and_airspaces",
      label: "Lungs & Airspaces",
      observation: "Lungs are clear bilaterally. No focal airspace consolidation.",
      status: "normal",
      plainLanguageExplanation: "Both lungs appear clear with no signs of pneumonia or fluid buildup.",
    },
    {
      region: "pleura",
      label: "Pleura & Costophrenic Angles",
      observation: "Costophrenic sulci are sharp. No pleural effusion or pneumothorax.",
      status: "normal",
      plainLanguageExplanation: "The outer edges of your lungs where they meet the chest wall are sharp and clear, with no fluid collected.",
    },
    {
      region: "cardiomediastinum",
      label: "Heart & Mediastinum",
      observation: "Cardiothoracic ratio is normal (<0.5). Normal mediastinal contours.",
      status: "normal",
      plainLanguageExplanation: "Your heart size is within normal limits and the major vessels appear standard.",
    },
    {
      region: "bones_and_chest_wall",
      label: "Bones & Thoracic Skeleton",
      observation: "Thoracic spine and ribs are intact with no acute fracture.",
      status: "normal",
      plainLanguageExplanation: "Your ribs, collarbones, and upper spine show no fractures or acute structural issues.",
    },
    {
      region: "soft_tissues",
      label: "Soft Tissues & External Lines",
      observation: "Chest wall soft tissues are unremarkable.",
      status: "normal",
      plainLanguageExplanation: "Surrounding muscles and skin show no unusual swelling or foreign objects.",
    },
  ],
  unreliableOrObscuredAreas: [],
  uncertainties: [],
  writtenReportAnalysis: {
    hasWrittenReport: true,
    examinationType: "Chest Radiograph 2 Views",
    radiologistFindings: [
      "The cardiac silhouette is within normal limits for size.",
      "Lungs are clear without focal infiltrate or effusion.",
    ],
    radiologistImpression: "No acute cardiopulmonary disease.",
    terminologyGlossary: [
      {
        term: "Infiltrate",
        definition: "An accumulation of fluid, pus, or cellular material in lung airspaces.",
        contextInReport: "Lungs are clear without focal infiltrate",
      },
      {
        term: "Effusion",
        definition: "Excess fluid trapped in the pleural cavity surrounding the lung.",
        contextInReport: "or effusion",
      },
    ],
    followUpRecommendations: [],
  },
  correlation: {
    comparisonAvailable: true,
    correlationSummary: "Both the raw visual observations and the official written report agree that lungs are clear with normal cardiac dimensions.",
    agreements: [
      "Normal cardiothoracic ratio confirmed in both image and radiologist report.",
      "Absence of pulmonary consolidation or pleural effusion confirmed.",
    ],
    potentialDifferencesOrNuances: [],
    radiologistReviewNeeded: true,
  },
  doctorQuestions: [
    "Are these normal findings consistent with the chest symptoms I have been feeling?",
    "Do you recommend any further tests such as spirometry or blood work?",
  ],
  educationalDisclaimer: "CareClarify X-Ray Understanding is an educational and health-literacy assistant, NOT a medical diagnostic tool. These observations cannot substitute for an official reading by a qualified radiologist.",
};

try {
  const parsed = XrayAnalysisResponseSchema.parse(sampleAnalysis);
  console.log("✅ X-ray Zod Schema parsed successfully!");
  console.log(`- Anatomical regions: ${parsed.anatomicalObservations.length}`);
  console.log(`- Glossary terms: ${parsed.writtenReportAnalysis.terminologyGlossary.length}`);
  console.log(`- Doctor questions: ${parsed.doctorQuestions.length}`);
} catch (err) {
  console.error("❌ Schema parsing failed:", err);
  process.exit(1);
}
