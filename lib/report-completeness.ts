import type { AnalysisResult } from "@/lib/schema";

type Completeness = NonNullable<AnalysisResult["reportCompleteness"]>;

function uniquePositivePages(value: number[] | undefined) {
  return [...new Set((value || []).filter((page) => Number.isInteger(page) && page > 0))]
    .sort((left, right) => left - right);
}

/**
 * Keep page information only when the analysis supplied it, but derive all
 * metric counts from the validated metrics so summary badges cannot disagree
 * with the evidence that is actually rendered.
 */
export function completeReportCompleteness(
  analysis: AnalysisResult
): Completeness {
  const supplied = analysis.reportCompleteness;
  const metrics = analysis.labMetrics;
  const pagesProcessed = uniquePositivePages(supplied?.pagesProcessed);
  const unreadablePages = uniquePositivePages(supplied?.unreadablePages)
    .filter((page) => !pagesProcessed.includes(page));

  return {
    totalPages: supplied?.totalPages && supplied.totalPages > 0
      ? supplied.totalPages
      : null,
    pagesProcessed,
    unreadablePages,
    testsDetected: metrics.length,
    valuesExtracted: metrics.filter((metric) => Boolean(metric.value.trim())).length,
    abnormalValues: metrics.filter((metric) => metric.status !== "normal").length,
    findingsRequiringManualVerification: metrics.filter(
      (metric) => metric.verificationStatus !== "verified"
    ).length,
  };
}
