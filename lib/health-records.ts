import prisma from "@/lib/prisma";
import { canAccessDocument } from "@/lib/auth";
import { parseMetricReadings } from "@/lib/health-metrics";

export interface AnalysisMetric {
  testName?: string;
  value?: string;
  unit?: string;
  referenceRange?: string;
  status?: string;
  plainEnglishExplanation?: string;
  sourceReference?: { pageNumber?: number | null; evidence?: string };
}

export interface AccessibleRecord {
  id: number;
  title: string;
  mimeType: string;
  createdAt: Date;
  extracted: unknown;
  analysis: {
    summary: string;
    labMetrics: unknown;
    prescriptions: unknown;
    safetyAlerts: unknown;
    doctorQuestions: unknown;
  } | null;
}

export function asArray<T = unknown>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed as T[] : [];
    } catch { return []; }
  }
  return [];
}

export async function getAccessibleRecords(userId: number, ids?: number[]) {
  const [allDocuments, allAnalyses] = await Promise.all([
    prisma.orm.Document.all(),
    prisma.orm.AnalysisResult.all(),
  ]);
  const allowedIds = ids ? new Set(ids) : null;
  const documents = allDocuments
    .filter((document) => canAccessDocument(document.userId, userId))
    .filter((document) => !allowedIds || allowedIds.has(Number(document.id)));
  const documentIds = new Set(documents.map((document) => Number(document.id)));
  const newestAnalyses = allAnalyses
    .filter((analysis) => documentIds.has(Number(analysis.documentId)))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const analysisByDocument = new Map<number, (typeof newestAnalyses)[number]>();
  for (const analysis of newestAnalyses) {
    const documentId = Number(analysis.documentId);
    if (!analysisByDocument.has(documentId)) analysisByDocument.set(documentId, analysis);
  }
  return documents
    .map((document): AccessibleRecord => ({
      id: Number(document.id), title: document.title, mimeType: document.mimeType,
      createdAt: new Date(document.createdAt), extracted: document.extracted,
      analysis: analysisByDocument.get(Number(document.id)) || null,
    }))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function getMetrics(record: AccessibleRecord) {
  if (!record.analysis) return [];
  return asArray<AnalysisMetric>(record.analysis.labMetrics)
    .flatMap((metric) => {
      if (!metric.testName || !metric.value) return [];
      return parseMetricReadings(metric.testName, metric.value).map((parsed) => ({ ...parsed, metric }));
    });
}

export function recordDate(record: AccessibleRecord) {
  return record.createdAt.toISOString().slice(0, 10);
}

export function recordType(record: AccessibleRecord) {
  const extracted = record.extracted && typeof record.extracted === "object"
    ? record.extracted as Record<string, unknown> : {};
  return typeof extracted.documentType === "string" ? extracted.documentType : "medical document";
}
