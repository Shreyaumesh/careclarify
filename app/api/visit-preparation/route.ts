import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { asArray, getAccessibleRecords, getMetrics, recordDate, recordType } from "@/lib/health-records";

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const body = await request.json().catch(() => ({}));
    const rawIds: unknown[] = Array.isArray(body.documentIds) ? body.documentIds : [];
    const ids = rawIds.reduce<number[]>((validIds, value) => {
      const id = Number(value);
      if (Number.isSafeInteger(id) && id > 0 && !validIds.includes(id)) validIds.push(id);
      return validIds;
    }, []).slice(0, 20);
    const specialty = typeof body.specialty === "string" ? body.specialty.trim().slice(0, 100) : "";
    const concern = typeof body.concern === "string" ? body.concern.trim().slice(0, 500) : "";
    const records = await getAccessibleRecords(auth.userId, ids.length ? ids : undefined);
    if (ids.length && records.length !== ids.length) {
      return NextResponse.json({ success: false, error: "One or more selected reports are unavailable." }, { status: 404 });
    }
    if (!records.length) return NextResponse.json({ success: false, error: "Select at least one accessible report." }, { status: 400 });
    const metrics = records.flatMap((record) => getMetrics(record).map((item) => ({ name: item.testName, value: item.rawValue, unit: item.unit, date: recordDate(record), documentId: record.id, documentTitle: record.title, sourceReference: item.metric.sourceReference || null })));
    const alerts = records.flatMap((record) => record.analysis ? asArray<{ message?: string; alertType?: string }>(record.analysis.safetyAlerts).filter((alert) => alert.message).map((alert) => ({ ...alert, documentId: record.id, documentTitle: record.title })) : []);
    const questions = [...new Set(records.flatMap((record) => record.analysis ? asArray<string>(record.analysis.doctorQuestions).filter((question) => typeof question === "string" && question.trim()) : []))].slice(0, 8);
    const comparisonGroups = new Map<string, typeof metrics>();
    for (const metric of metrics) comparisonGroups.set(`${metric.name.toLowerCase()}::${metric.unit}`, [...(comparisonGroups.get(`${metric.name.toLowerCase()}::${metric.unit}`) || []), metric]);
    const changes = [...comparisonGroups.values()]
      .map((group) => group.filter((item, index, values) => values.findIndex((other) => other.documentId === item.documentId) === index))
      .filter((group) => group.length >= 2)
      .map((group) => ({ measurement: group[0].name, unit: group[0].unit, earlier: group[group.length - 1], later: group[0], note: "Recorded values are shown for discussion; their clinical meaning depends on context and laboratory ranges." }))
      .slice(0, 8);
    return NextResponse.json({ success: true, generatedAt: new Date().toISOString(), specialty: specialty || null, concern: concern || null, overview: { reportCount: records.length, reports: records.map((record) => ({ id: record.id, title: record.title, date: recordDate(record), type: recordType(record), analyzed: Boolean(record.analysis) })), measurementCount: metrics.length }, measurements: metrics.slice(0, 30), changes, alerts: alerts.slice(0, 10), questions, missingInformation: ["A complete allergy list is not available in the uploaded report extracts.", "Medication decisions, symptoms, and clinical examination findings should be confirmed with the healthcare professional."], limitations: "This preparation summary organises recorded information. It is not a diagnosis or treatment plan." }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Visit preparation error:", error);
    return NextResponse.json({ success: false, error: "Unable to prepare this visit summary." }, { status: 500 });
  }
}
