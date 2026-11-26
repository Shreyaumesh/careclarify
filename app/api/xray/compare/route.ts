import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { generateAIReply } from "@/lib/ai-provider";
import prisma from "@/lib/prisma";
import { rateLimitResponse } from "@/lib/rate-limit";
import { XrayAnalysisResponseSchema } from "@/lib/xray-schema";
import { areCompatibleXrayExaminations, compareXrayObservations } from "@/lib/xray-comparison";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

const EducationalSummarySchema = z.object({
  summary: z.string().trim().min(20).max(1100),
}).strict();

function parseSafeEducationalSummary(value: string) {
  const cleaned = value.trim().replace(/^```json\s*/i, "").replace(/\s*```$/i, "");
  let summary: string;
  try {
    summary = EducationalSummarySchema.parse(JSON.parse(cleaned)).summary;
  } catch {
    return null;
  }
  // Never pass hidden reasoning, analysis tags, or prompt/meta commentary to users.
  if (/(<\/?think\b|chain[- ]of[- ]thought|\bhmm\b|\bi need to\b|\bthe user wants\b|\binternal reasoning\b)/i.test(summary)) return null;
  return summary;
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const limited = await rateLimitResponse("analysis", `user:${auth.userId}`);
    if (limited) return limited;
    const body = await request.json().catch(() => null) as { earlierId?: unknown; laterId?: unknown } | null;
    const earlierId = Number(body?.earlierId);
    const laterId = Number(body?.laterId);
    if (!Number.isSafeInteger(earlierId) || !Number.isSafeInteger(laterId) || earlierId <= 0 || laterId <= 0 || earlierId === laterId) {
      return NextResponse.json({ success: false, error: "Choose two different saved X-ray examinations." }, { status: 400 });
    }
    const [earlier, later] = await Promise.all([
      prisma.orm.Document.where({ id: earlierId }).first(),
      prisma.orm.Document.where({ id: laterId }).first(),
    ]);
    if (!earlier || !later || !canAccessDocument(earlier.userId, auth.userId) || !canAccessDocument(later.userId, auth.userId)) {
      return NextResponse.json({ success: false, error: "One or both X-ray examinations were not found." }, { status: 404 });
    }
    const earlierExtracted = asRecord(earlier.extracted);
    const laterExtracted = asRecord(later.extracted);
    const earlierType = typeof earlierExtracted.examinationType === "string" ? earlierExtracted.examinationType : "";
    const laterType = typeof laterExtracted.examinationType === "string" ? laterExtracted.examinationType : "";
    if (earlierExtracted.documentType !== "xray" || laterExtracted.documentType !== "xray") {
      return NextResponse.json({ success: false, error: "Both selected records must be saved X-ray examinations." }, { status: 400 });
    }
    if (!areCompatibleXrayExaminations(earlierType, laterType)) {
      return NextResponse.json({ success: false, error: "These examinations use different study types and cannot be compared safely.", incompatible: true }, { status: 400 });
    }
    const earlierAnalysis = XrayAnalysisResponseSchema.safeParse(earlierExtracted.xrayAnalysis);
    const laterAnalysis = XrayAnalysisResponseSchema.safeParse(laterExtracted.xrayAnalysis);
    if (!earlierAnalysis.success || !laterAnalysis.success) {
      return NextResponse.json({ success: false, error: "Both examinations need a saved X-ray understanding before comparison." }, { status: 400 });
    }
    const comparisons = compareXrayObservations(earlierAnalysis.data, laterAnalysis.data);
    const sources = [
      {
        id: Number(earlier.id),
        title: earlier.title,
        uploadedAt: new Date(earlier.createdAt).toISOString(),
        examinationType: earlierType,
      },
      {
        id: Number(later.id),
        title: later.title,
        uploadedAt: new Date(later.createdAt).toISOString(),
        examinationType: laterType,
      },
    ];
    let educationalSummary: string | null = null;
    let summaryUnavailable = false;
    try {
      const compactRows = comparisons.map((row) => `${row.label}: earlier=${row.earlier?.observation || "not recorded"}; later=${row.later?.observation || "not recorded"}; comparison=${row.state}`).join("\n").slice(0, 10000);
      const generated = await generateAIReply(`Return ONLY a JSON object matching {"summary":"..."}. Do not include analysis, reasoning, <think> tags, markdown, or any other fields. Write one concise, patient-facing educational summary of the saved observations from two ${earlierType} X-rays. Use only the supplied rows. Do not diagnose, claim disease progression, or say one study is better or worse. Explain that wording differences can reflect view, image quality, and context. Recommend a clinician or radiologist for interpretation.\n\n${compactRows}`);
      educationalSummary = parseSafeEducationalSummary(generated.reply);
      summaryUnavailable = educationalSummary === null;
    } catch {
      summaryUnavailable = true;
    }
    return NextResponse.json({ success: true, sources, comparisons, educationalSummary, summaryUnavailable, disclaimer: "This is an educational comparison of saved AI observations, not a radiology interpretation or diagnosis." }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Unable to compare these X-ray examinations right now." }, { status: 500 });
  }
}
