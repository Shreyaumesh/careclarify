import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { aiErrorResponse, generateAIReply } from "@/lib/ai-provider";
import { rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) {
      return sessionRes.error;
    }
    const currentUserId = sessionRes.userId;
    const limited = await rateLimitResponse("chat", `user:${currentUserId}`);
    if (limited) return limited;

    const body = await request.json();
    const { documentId, message, history } = body;

    if (!documentId || !message || typeof message !== "string") {
      return NextResponse.json(
        { success: false, error: "Document ID and user message are required." },
        { status: 400 }
      );
    }

    const doc = await prisma.orm.Document.where({ id: Number(documentId) }).first();
    if (!doc) {
      return NextResponse.json({ success: false, error: "Document not found." }, { status: 404 });
    }

    if (!canAccessDocument(doc.userId, currentUserId)) {
      return NextResponse.json({ success: false, error: "Access denied." }, { status: 403 });
    }

    const allAnalyses = await prisma.orm.AnalysisResult.all();
    const analysis = allAnalyses
      .filter((a) => Number(a.documentId) === Number(documentId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    if (!analysis) {
      return NextResponse.json(
        { success: false, error: "No analysis available for this report yet." },
        { status: 404 }
      );
    }

    // Format analysis context for grounded answers
    const contextPrompt = `
You are the CareClarify AI Health Companion. The patient is asking questions about their uploaded medical document: "${doc.title}".

DOCUMENT RECORD AND LAB SUMMARY:
Summary: ${analysis.summary}
Lab Metrics: ${JSON.stringify(analysis.labMetrics)}
Prescriptions: ${JSON.stringify(analysis.prescriptions)}
Safety Alerts: ${JSON.stringify(analysis.safetyAlerts)}
Suggested Doctor Questions: ${JSON.stringify(analysis.doctorQuestions)}

STRICT RULES FOR YOUR ANSWER:
1. Answer using ONLY information found in this report's data above.
2. If the user asks something that is NOT mentioned in the report, explicitly state: "This information is not provided in your uploaded report."
3. Never invent, hallucinate, or assume medical values or diagnoses.
4. Do NOT recommend changing, starting, or stopping any medications.
5. Provide clear, empathetic, easy-to-understand explanations in plain English.
6. When citing numbers, reference the exact test name, measured value, and units.
7. Always advise the patient to confirm key questions with their doctor.
`;

    // Construct message thread
    let conversationText = `${contextPrompt}\n\n`;
    if (Array.isArray(history)) {
      for (const h of history.slice(-6)) {
        conversationText += `${h.role === "user" ? "Patient" : "CareClarify"}: ${h.content}\n`;
      }
    }
    conversationText += `Patient: ${message}\nCareClarify:`;

    let reply: string;
    try {
      reply = (await generateAIReply(conversationText)).reply;
    } catch (error) {
      const safe = aiErrorResponse(error);
      return NextResponse.json({ success: false, error: safe.message }, { status: safe.status, headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json(
      { success: true, reply },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to process question." },
      { status: 500 }
    );
  }
}
