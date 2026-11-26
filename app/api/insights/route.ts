import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";
import {
  parseMetricReadings,
  isImagingDocument,
} from "@/lib/health-metrics";

type Severity = "info" | "attention" | "concern";

interface MetricItem {
  testName?: string;
  value?: string;
  status?: string;
  plainEnglishExplanation?: string;
}

interface SafetyAlertItem {
  alertType?: string;
  message?: string;
}

interface Reading {
  reportId: number;
  title: string;
  date: string;
  value: number;
  rawValue: string;
  status: string;
}

interface Insight {
  title: string;
  finding: string;
  recommendation: string;
  severity: Severity;
  relatedReports: number[];
}

function safeArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function safeDate(value: unknown): string {
  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toISOString().slice(0, 10);
}

function isNonLabDocument(title: string, mimeType: string): boolean {
  const combined = `${title} ${mimeType}`;

  return (
    isImagingDocument(combined) ||
    /prescription|medication|radiology/i.test(combined)
  );
}

function uniqueIds(ids: number[]): number[] {
  return [...new Set(ids)];
}

export async function GET() {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;

    const userId = auth.userId;

    const [allDocuments, allAnalyses] = await Promise.all([
      prisma.orm.Document.all(),
      prisma.orm.AnalysisResult.all(),
    ]);

    const documents = allDocuments.filter((doc) =>
      canAccessDocument(doc.userId, userId)
    );

    const documentMap = new Map(
      documents.map((doc) => [Number(doc.id), doc])
    );

    const sortedAnalyses = allAnalyses
      .filter((analysis) =>
        documentMap.has(Number(analysis.documentId))
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

    const latestByDocument = new Map<
      number,
      (typeof sortedAnalyses)[number]
    >();

    for (const analysis of sortedAnalyses) {
      const id = Number(analysis.documentId);

      if (!latestByDocument.has(id)) {
        latestByDocument.set(id, analysis);
      }
    }

    const analyses = [...latestByDocument.values()].slice(0, 30);
    const reportCount = analyses.length;

    if (reportCount < 2) {
      return NextResponse.json(
        {
          success: true,
          insights: [],
          reportCount,
          source: "rule-based",
          cached: false,
          message:
            "At least two analyzed reports are needed for cross-report insights.",
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const metricGroups = new Map<string, Reading[]>();

    const alertGroups = new Map<
      string,
      {
        message: string;
        alertType: string;
        reportIds: number[];
      }
    >();

    for (const analysis of analyses) {
      const reportId = Number(analysis.documentId);
      const doc = documentMap.get(reportId);

      if (!doc) continue;

      const title = String(doc.title || "Untitled report");
      const mimeType = String(doc.mimeType || "");
      const date = safeDate(doc.createdAt);

      if (!isNonLabDocument(title, mimeType)) {
        const metrics = safeArray(analysis.labMetrics) as MetricItem[];

        for (const metric of metrics) {
          if (
            typeof metric.testName !== "string" ||
            typeof metric.value !== "string"
          ) {
            continue;
          }

          const readings = parseMetricReadings(
            metric.testName,
            metric.value
          );

          for (const reading of readings) {
            // Do not compare uncertain or threshold-only measurements.
            if (/^[<>≤≥]/.test(reading.rawValue.trim())) {
              continue;
            }

            const key =
              `${reading.testName.trim().toLowerCase()}::${reading.unit}`;

            const group = metricGroups.get(key) || [];

            group.push({
              reportId,
              title,
              date,
              value: reading.numericValue,
              rawValue: reading.rawValue,
              status:
                typeof metric.status === "string"
                  ? metric.status.toLowerCase()
                  : "unknown",
            });

            metricGroups.set(key, group);
          }
        }
      }

      const alerts = safeArray(
        analysis.safetyAlerts
      ) as SafetyAlertItem[];

      for (const alert of alerts) {
        if (
          typeof alert.message !== "string" ||
          !alert.message.trim()
        ) {
          continue;
        }

        const message = alert.message.trim().replace(/\s+/g, " ");
        const key = message.toLowerCase();

        const existing = alertGroups.get(key);

        if (existing) {
          existing.reportIds.push(reportId);
        } else {
          alertGroups.set(key, {
            message,
            alertType:
              typeof alert.alertType === "string"
                ? alert.alertType
                : "general",
            reportIds: [reportId],
          });
        }
      }
    }

    const insights: Insight[] = [];

    // Compare matching measurements across separate reports.
    for (const [metricKey, readings] of metricGroups.entries()) {
      const distinctReadings = readings
        .sort(
          (a, b) =>
            new Date(a.date).getTime() -
            new Date(b.date).getTime()
        )
        .filter(
          (reading, index, array) =>
            array.findIndex(
              (other) => other.reportId === reading.reportId
            ) === index
        );

      if (distinctReadings.length < 2) continue;

      const first = distinctReadings[0];
      const latest = distinctReadings[distinctReadings.length - 1];

      if (first.reportId === latest.reportId) continue;

      // Do not create a change insight when the numeric value is identical.
      if (first.value === latest.value) continue;

      const metricName = metricKey.split("::")[0];

      const statuses = distinctReadings.map((item) => item.status);

      const severity: Severity = statuses.includes("critical")
        ? "concern"
        : statuses.includes("warning")
          ? "attention"
          : "info";

      insights.push({
        title: `Recorded change: ${metricName}`,
        finding:
          `The recorded measurement changed from ${first.rawValue} in "${first.title}" (${first.date}) to ${latest.rawValue} in "${latest.title}" (${latest.date}). This is a numerical comparison, not a conclusion about whether health has improved or worsened.`,
        recommendation:
          "Ask your healthcare professional whether this change is meaningful in your clinical context.",
        severity,
        relatedReports: uniqueIds(
          distinctReadings.map((item) => item.reportId)
        ),
      });
    }

    // Identify identical safety alert wording repeated across reports.
    for (const group of alertGroups.values()) {
      const reportIds = uniqueIds(group.reportIds);

      if (reportIds.length < 2) continue;

      insights.push({
        title: "Repeated report safety alert",
        finding:
          `The following alert appears in ${reportIds.length} separate reports: "${group.message}"`,
        recommendation:
          "Review the original reports and discuss the repeated alert with your healthcare professional.",
        severity:
          group.alertType === "conflict" ? "concern" : "attention",
        relatedReports: reportIds,
      });
    }

    const result = insights.slice(0, 4);

    return NextResponse.json(
      {
        success: true,
        insights: result,
        reportCount,
        source: "rule-based",
        cached: false,
        message:
          result.length === 0
            ? "No comparable cross-report changes or repeated safety alerts were identified in the available records."
            : undefined,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Rule-based Insights API error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to analyze your available reports right now.",
      },
      { status: 500 }
    );
  }
}
