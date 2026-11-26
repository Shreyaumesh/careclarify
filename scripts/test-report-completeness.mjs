#!/usr/bin/env node
import assert from "node:assert/strict";
import { completeReportCompleteness } from "../lib/report-completeness.ts";

const result = completeReportCompleteness({
  summary: "Synthetic test report.",
  labMetrics: [
    { testName: "Hemoglobin", value: "7.1 g/dL", unit: "g/dL", referenceRange: "12–15", verificationStatus: "verified", status: "critical", plainEnglishExplanation: "Synthetic.", sourceReference: { pageNumber: 2, evidence: "Hemoglobin 7.1" } },
    { testName: "Vitamin D", value: "", unit: "ng/mL", referenceRange: "30–100", verificationStatus: "manual_verification_needed", status: "warning", plainEnglishExplanation: "Synthetic.", sourceReference: { pageNumber: null, evidence: "Vitamin D" } },
  ],
  prescriptions: [],
  safetyAlerts: [],
  doctorQuestions: [],
  regionalAudioText: { en: "Synthetic." },
  reportCompleteness: { totalPages: 14, pagesProcessed: [2, 1, 2, 0], unreadablePages: [14, 14, 1], testsDetected: 999, valuesExtracted: 999, abnormalValues: 999, findingsRequiringManualVerification: 999 },
});

assert.deepEqual(result, {
  totalPages: 14,
  pagesProcessed: [1, 2],
  unreadablePages: [14],
  testsDetected: 2,
  valuesExtracted: 1,
  abnormalValues: 2,
  findingsRequiringManualVerification: 1,
});
console.log("Report completeness derivation cases passed.");
