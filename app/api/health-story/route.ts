import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { parseMetricReadings, isImagingDocument } from "@/lib/health-metrics";

interface Metric {
  testName?: string;
  value?: string;
  status?: string;
  plainEnglishExplanation?: string;
  sourceReference?: {
    pageNumber?: number | null;
    evidence?: string;
  };
}

function asArray(value: unknown): Metric[] {
  if (Array.isArray(value)) return value as Metric[];

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed as Metric[] : [];
    } catch {
      return [];
    }
  }

  return [];
}

function getDocumentType(extracted: unknown): string {
  if (!extracted || typeof extracted !== "object") {
    return "medical_document";
  }

  const data = extracted as Record<string, unknown>;

  return typeof data.documentType === "string"
    ? data.documentType.toLowerCase()
    : "medical_document";
}

function isXrayDocument(type: string): boolean {
  return type.includes("xray") || type.includes("x-ray");
}

/**
 * Accepts scalar numerical measurements such as:
 * 13.5 g/dL, 120 mg/dL, <5, 4.2 mmol/L.
 * Rejects qualitative findings such as "Unremarkable" or "Normal".
 */
function normalizeTestName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function GET() {
  try {
    const session = await requireSession();
    if (session.error) return session.error;

    const currentUserId = session.userId;

    const allDocuments = await prisma.orm.Document.all();

    const documents = allDocuments
      .filter((doc) => canAccessDocument(doc.userId, currentUserId))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

    const documentIds = new Set(documents.map((doc) => doc.id));

    const allAnalyses = await prisma.orm.AnalysisResult.all();

    const analyses = allAnalyses.filter((item) =>
      documentIds.has(Number(item.documentId))
    );

    const analysisMap = new Map(
      analyses.map((item) => [Number(item.documentId), item])
    );

    const timeline = documents.map((doc) => {
      const analysis = analysisMap.get(doc.id);

      const extracted =
        doc.extracted && typeof doc.extracted === "object"
          ? doc.extracted as Record<string, unknown>
          : {};

      const metrics = analysis ? asArray(analysis.labMetrics) : [];

      return {
        id: doc.id,
        title: doc.title,
        date: doc.createdAt,
        documentType: getDocumentType(doc.extracted),
        mimeType: doc.mimeType,
        hasAnalysis: Boolean(analysis),
        summary: analysis?.summary || null,
        metrics: metrics
          .filter((metric) =>
            typeof metric.testName === "string" &&
            typeof metric.value === "string"
          )
          .map((metric) => ({
            testName: metric.testName,
            value: metric.value,
            status: metric.status || "unverified",
            explanation: metric.plainEnglishExplanation || null,
            sourceReference: metric.sourceReference || null,
          })),
        prescriptions: analysis ? analysis.prescriptions : [],
        safetyAlerts: analysis ? analysis.safetyAlerts : [],
        metadata: {
          examinationType: extracted.examinationType || null,
          hasWrittenReport: extracted.hasWrittenReport === true,
        },
      };
    });

    // Imaging findings are kept separate from numerical lab measurements.
    const imagingHistory = timeline
      .filter((entry) => isXrayDocument(entry.documentType))
      .map((entry) => ({
        documentId: entry.id,
        title: entry.title,
        date: entry.date,
        examinationType: entry.metadata.examinationType,
        summary: entry.summary,
        observations: entry.metrics.map((metric) => ({
          name: metric.testName,
          finding: metric.value,
          status: metric.status,
          explanation: metric.explanation,
          sourceReference: metric.sourceReference,
        })),
      }));

    // Only numerical measurements from non-imaging documents
    // are eligible for Health Metric History.
    const metricGroups = new Map<string, {
      testName: string;
      unit: string;
      readings: Array<{
        documentId: number;
        documentTitle: string;
        date: Date;
        value: string;
        numericValue: number;
        unit: string;
        status: string;
      }>;
    }>();

    for (const entry of timeline) {
      if (isImagingDocument(entry.documentType)) continue;

      for (const metric of entry.metrics) {
        if (
          typeof metric.testName !== "string" ||
          typeof metric.value !== "string"
        ) continue;

        const parsedReadings = parseMetricReadings(
          metric.testName,
          metric.value
        );

        for (const parsed of parsedReadings) {
          const testName = parsed.testName;
          const normalizedName = normalizeTestName(testName);

          // Keep different units in separate groups.
          const key = `${normalizedName}::${parsed.unit}`;

          if (!metricGroups.has(key)) {
            metricGroups.set(key, {
              testName,
              unit: parsed.unit,
              readings: [],
            });
          }

          metricGroups.get(key)!.readings.push({
            documentId: entry.id,
            documentTitle: entry.title,
            date: new Date(entry.date),
            value: parsed.rawValue,
            numericValue: parsed.numericValue,
            unit: parsed.unit,
            status: metric.status,
          });
        }
      }
    }

    const comparisons = Array.from(metricGroups.values())
      .map((group) => ({
        ...group,
        readings: group.readings.sort(
          (a, b) => a.date.getTime() - b.date.getTime()
        ),
      }))
      .map((group) => ({
        ...group,
        readingCount: group.readings.length,
        comparisonAvailable: group.readings.length >= 2,
      }));

    return NextResponse.json(
      {
        success: true,
        timeline,
        imagingHistory,
        comparisons,
        totals: {
          documents: timeline.length,
          analyzedDocuments: analyses.length,
          metricTypes: comparisons.length,
          xrayDocuments: imagingHistory.length,
          imagingObservations: imagingHistory.reduce(
            (total, item) => total + item.observations.length,
            0
          ),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Health Story API error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load your Health Story." },
      { status: 500 }
    );
  }
}
