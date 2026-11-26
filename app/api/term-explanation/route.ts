import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { generateAIReply } from "@/lib/ai-provider";
import { asArray, getAccessibleRecords, type AnalysisMetric, recordDate } from "@/lib/health-records";
import { rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const limited = await rateLimitResponse("chat", `user:${auth.userId}`);
    if (limited) return limited;
    const body = await request.json().catch(() => ({}));
    const documentId = Number(body.documentId);
    const term = typeof body.term === "string" ? body.term.trim().slice(0, 100) : "";
    if (!Number.isSafeInteger(documentId) || documentId <= 0 || !term) {
      return NextResponse.json({ success: false, error: "Choose a report and a medical term to explain." }, { status: 400 });
    }
    const [record] = await getAccessibleRecords(auth.userId, [documentId]);
    if (!record) return NextResponse.json({ success: false, error: "Report not found." }, { status: 404 });
    const metrics = record.analysis ? asArray<AnalysisMetric>(record.analysis.labMetrics) : [];
    const matchingMetric = metrics.find((metric) => metric.testName?.toLowerCase().includes(term.toLowerCase()));
    const appearsInSummary = record.analysis?.summary?.toLowerCase().includes(term.toLowerCase()) || false;
    if (!matchingMetric && !appearsInSummary) {
      return NextResponse.json({ success: false, error: "That term was not found in this report's saved analysis." }, { status: 400 });
    }
    const source = { documentId: record.id, title: record.title, date: recordDate(record), relatedMeasurement: matchingMetric ? { name: matchingMetric.testName, value: matchingMetric.value, evidence: matchingMetric.sourceReference?.evidence || null } : null };
    const prompt = `You provide educational medical-term explanations. Use only the supplied report context and general, cautious medical education. Do not diagnose, infer a condition, prescribe, or state that the term proves a disease. Return concise plain text with exactly these headings: Simple meaning, Why it appears here, Important context, Suggested question. Say when the report context does not establish something.\n\nTERM: ${term}\nREPORT: ${record.title}, uploaded ${source.date}\nSUMMARY: ${record.analysis?.summary?.slice(0, 1400) || "No summary available."}\nRELATED MEASUREMENT: ${matchingMetric ? `${matchingMetric.testName}: ${matchingMetric.value}` : "None available."}`;
    try {
      const generated = await generateAIReply(prompt);
      return NextResponse.json({ success: true, term, explanation: generated.reply, source, provider: generated.provider }, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return NextResponse.json({ success: false, error: "AI is temporarily unavailable. Please try again later." }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ success: false, error: "Unable to explain this term right now." }, { status: 500 });
  }
}
