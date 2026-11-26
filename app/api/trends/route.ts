import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { parseMetricReadings, isImagingDocument } from "@/lib/health-metrics";

interface MetricItem {
  testName?: string;
  value?: string;
  status?: string;
  plainEnglishExplanation?: string;
}

export async function GET() {
  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) {
      return sessionRes.error;
    }
    const currentUserId = sessionRes.userId;

    const allDocuments = await prisma.orm.Document.all();
    const accessibleDocs = allDocuments.filter((d) =>
      canAccessDocument(d.userId, currentUserId)
    );
    const accessibleDocIds = new Set(accessibleDocs.map((d) => d.id));
    const docMap = new Map(accessibleDocs.map((d) => [d.id, d]));

    const allAnalyses = await prisma.orm.AnalysisResult.all();
    const newestAnalysisByDocument = new Map<number, (typeof allAnalyses)[number]>();
    for (const analysis of allAnalyses
      .filter((item) => accessibleDocIds.has(Number(item.documentId)))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())) {
      const documentId = Number(analysis.documentId);
      if (!newestAnalysisByDocument.has(documentId)) newestAnalysisByDocument.set(documentId, analysis);
    }
    const matchingAnalyses = [...newestAnalysisByDocument.values()];

    // Group lab metrics by normalized testName
    const trendsMap = new Map<
      string,
      {
        testName: string;
        unit: string;
        dataPoints: Array<{
          date: string;
          value: number;
          rawValue: string;
          status: string;
          documentId: number;
          documentTitle: string;
        }>;
      }
    >();

    for (const analysis of matchingAnalyses) {
      const doc = docMap.get(Number(analysis.documentId));
      if (!doc) continue;

      const dateStr = new Date(doc.createdAt).toISOString();
      let metrics: MetricItem[] = [];

      try {
        if (Array.isArray(analysis.labMetrics)) {
          metrics = analysis.labMetrics as MetricItem[];
        } else if (typeof analysis.labMetrics === "string") {
          metrics = JSON.parse(analysis.labMetrics) as MetricItem[];
        }
      } catch {
        continue;
      }

      const extracted =
        doc.extracted && typeof doc.extracted === "object"
          ? doc.extracted as Record<string, unknown>
          : {};

      const documentType =
        typeof extracted.documentType === "string"
          ? extracted.documentType
          : "medical_document";

      const isNonLabDocument =
        isImagingDocument(documentType) ||
        /prescription|medication|radiology|xray/i.test(documentType) ||
        /prescription|medication/i.test(doc.title);

      if (isNonLabDocument) continue;

      const seenMetricKeys = new Set<string>();
      for (const m of metrics) {
        if (!m.testName || !m.value) continue;

        const parsedReadings = parseMetricReadings(m.testName, m.value);

        for (const parsed of parsedReadings) {
          const normalizedName = parsed.testName.trim();
          const key = `${normalizedName.toLowerCase()}::${parsed.unit}`;
          // A repeated extraction inside one upload is not longitudinal history.
          if (seenMetricKeys.has(key)) continue;
          seenMetricKeys.add(key);

          if (!trendsMap.has(key)) {
            trendsMap.set(key, {
              testName: normalizedName,
              unit: parsed.unit,
              dataPoints: [],
            });
          }

          const entry = trendsMap.get(key)!;
          entry.dataPoints.push({
            date: dateStr,
            value: parsed.numericValue,
            rawValue: parsed.rawValue,
            status: m.status || "unverified",
            documentId: doc.id,
            documentTitle: doc.title,
          });
        }
      }
    }

    // Sort data points chronologically for each test
    const tests = Array.from(trendsMap.values())
      .map((t) => ({
        ...t,
        dataPoints: t.dataPoints.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        ),
      }))
      .sort((a, b) => b.dataPoints.length - a.dataPoints.length);

    return NextResponse.json(
      { success: true, tests, totalAnalyses: matchingAnalyses.length },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Trends API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate health trends." },
      { status: 500 }
    );
  }
}
