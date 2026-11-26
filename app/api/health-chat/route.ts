import { NextResponse } from "next/server";
import { generateAIReply } from "@/lib/ai-provider";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { asArray, getAccessibleRecords, getMetrics, recordDate } from "@/lib/health-records";
import { rateLimitResponse } from "@/lib/rate-limit";

async function saveAssistantMessage(sessionId: number, content: string) {
  await prisma.orm.ChatMessage.create({
    sessionId,
    role: "assistant",
    content,
  });
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const limited = await rateLimitResponse("chat", `user:${auth.userId}`);
    if (limited) return limited;

    let body: {
      message?: unknown;
      sessionId?: unknown;
      documentId?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Please send a valid message." },
        { status: 400 }
      );
    }

    const message =
      typeof body.message === "string"
        ? body.message.trim().slice(0, 2000)
        : "";

    const sessionId = Number(body.sessionId);
    const requestedDocumentId = body.documentId === undefined || body.documentId === null || body.documentId === ""
      ? null
      : Number(body.documentId);

    if (!message) {
      return NextResponse.json(
        { success: false, error: "Please enter a question." },
        { status: 400 }
      );
    }

    if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
      return NextResponse.json(
        { success: false, error: "Please start a valid conversation." },
        { status: 400 }
      );
    }
    if (requestedDocumentId !== null && (!Number.isSafeInteger(requestedDocumentId) || requestedDocumentId <= 0)) {
      return NextResponse.json(
        { success: false, error: "Please select a valid saved report." },
        { status: 400 }
      );
    }

    const chatSession = await prisma.orm.ChatSession
      .where({ id: sessionId, userId: auth.userId })
      .first();

    if (!chatSession) {
      return NextResponse.json(
        { success: false, error: "Conversation not found." },
        { status: 404 }
      );
    }

    // Load conversation history from the database, not from the browser.
    const previousMessages = (await prisma.orm.ChatMessage.all())
      .filter((item) => Number(item.sessionId) === sessionId)
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
      )
      .slice(-8);

    // Save the user's message before generating the answer.
    await prisma.orm.ChatMessage.create({
      sessionId,
      role: "user",
      content: message,
    });

    const documents = await getAccessibleRecords(
      auth.userId,
      requestedDocumentId === null ? undefined : [requestedDocumentId]
    );

    const sources: Array<{
      documentId: number;
      title: string;
      uploadedAt: string;
      analyzed: boolean;
      evidence?: string;
    }> = [];

    if (documents.length === 0) {
      const reply = requestedDocumentId === null
        ? "I couldn't find any medical documents in this account yet. Upload and analyze a report first, then I can help explain its information."
        : "That selected report is not available in this account. Choose another saved report and try again.";

      await saveAssistantMessage(sessionId, reply);

      return NextResponse.json({
        success: true,
        reply,
        sources,
      });
    }

    const keywords = message.toLowerCase().match(/[a-z]{3,}/g) || [];
    const selectedDocuments = documents
      .map((doc) => {
        const searchable = `${doc.title} ${doc.analysis?.summary || ""} ${getMetrics(doc).map((metric) => `${metric.testName} ${metric.rawValue}`).join(" ")}`.toLowerCase();
        const score = keywords.reduce((total, keyword) => total + (searchable.includes(keyword) ? 1 : 0), 0);
        return { doc, score };
      })
      .sort((a, b) => b.score - a.score || b.doc.createdAt.getTime() - a.doc.createdAt.getTime())
      .slice(0, keywords.length ? 8 : 6)
      .map((item) => item.doc);

    const records = selectedDocuments.map((doc) => {
      const analysis = doc.analysis;
      const uploadedAt = recordDate(doc);

      sources.push({
        documentId: doc.id,
        title: doc.title,
        uploadedAt,
        analyzed: Boolean(analysis),
        evidence: getMetrics(doc).slice(0, 3).map((metric) => `${metric.testName}: ${metric.rawValue}`).join("; ") || undefined,
      });

      if (!analysis) {
        return [
          `DOCUMENT: ${doc.title}`,
          `Upload date: ${uploadedAt}`,
          "Analysis: Not available yet.",
        ].join("\n");
      }

      return [
        `DOCUMENT: ${doc.title} (ID: ${doc.id})`,
        `Upload date: ${uploadedAt}`,
        `Summary: ${String(analysis.summary || "").slice(0, 2500)}`,
        `Lab metrics: ${JSON.stringify(asArray(analysis.labMetrics)).slice(0, 2400)}`,
        `Prescriptions: ${JSON.stringify(asArray(analysis.prescriptions)).slice(0, 1000)}`,
        `Safety alerts: ${JSON.stringify(asArray(analysis.safetyAlerts)).slice(0, 900)}`,
        `Doctor questions: ${JSON.stringify(asArray(analysis.doctorQuestions)).slice(0, 700)}`,
      ].join("\n");
    });


    const instructions = `
You are Ask CareClarify, an educational health-information assistant.

Use ONLY the account records provided below.

STRICT RULES:
1. Never diagnose or rule out a disease.
2. Never invent medical values, dates, symptoms, medicines or history.
3. If information is missing, say it is not available in the uploaded records.
4. Distinguish document statements from your own plain-language explanations.
5. Cite relevant facts using the exact report title and upload date.
6. Do not compare conflicting values or different units as though they are equivalent.
7. Never recommend starting, stopping or changing medication.
8. Encourage users to discuss medical decisions with a qualified clinician.
9. Do not claim AI-generated X-ray observations are a verified radiologist interpretation.
10. Upload dates are not necessarily examination dates.
11. Records may contain synthetic test data; do not assume they describe a real patient.
12. For possible emergencies, advise urgent local medical care.
13. The source list contains only the ${selectedDocuments.length} records selected as relevant context. Cite only those records; do not claim every account document was reviewed.

ACCOUNT RECORDS:
${records.join("\n\n---\n\n").slice(0, 18000)}
`;

    const conversation = [
      instructions,
      ...previousMessages.map(
        (turn) =>
          `${turn.role === "user" ? "User" : "CareClarify"}: ${turn.content.slice(0, 1500)}`
      ),
      `User: ${message}`,
      "CareClarify:",
    ].join("\n\n");

    let generated: Awaited<ReturnType<typeof generateAIReply>>;

    try {
      generated = await generateAIReply(conversation);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error:
            "AI is temporarily unavailable. Your question has been saved; please try again later.",
        },
        { status: 503 }
      );
    }

    const reply = generated.reply;
    const provider = generated.provider;

    await saveAssistantMessage(sessionId, reply);

    return NextResponse.json(
      { success: true, reply, sources, provider },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Unable to answer right now. Your message may have been saved.",
      },
      { status: 500 }
    );
  }
}
