import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AnalysisResponseSchema } from "@/lib/schema";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { readPrivateFile } from "@/lib/storage";
import { rateLimitResponse } from "@/lib/rate-limit";
import { aiErrorResponse, generateGeminiContent } from "@/lib/ai-provider";
import { completeReportCompleteness } from "@/lib/report-completeness";

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();

  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) {
      return sessionRes.error;
    }
    const currentUserId = sessionRes.userId;
    const limited = await rateLimitResponse("analysis", `user:${currentUserId}`);
    if (limited) return limited;

    const body = await request.json();
    const { imageBase64, mimeType, documentId } = body;

    if (!documentId && (!imageBase64 || typeof imageBase64 !== "string")) {
      return NextResponse.json(
        { success: false, error: "No valid document was provided." },
        { status: 400 }
      );
    }

    let finalMimeType = mimeType;
    let finalBase64 = imageBase64;
    let docType = "lab_report";

    // Retrieve uploaded document
    if (documentId) {
      const numericDocumentId = Number(documentId);

      if (!Number.isInteger(numericDocumentId) || numericDocumentId <= 0) {
        return NextResponse.json(
          { success: false, error: "Invalid document ID." },
          { status: 400 }
        );
      }

      const doc = await prisma.orm.Document
        .where({ id: numericDocumentId })
        .first();

      if (!doc) {
        return NextResponse.json(
          { success: false, error: "Document not found." },
          { status: 404 }
        );
      }

      if (!canAccessDocument(doc.userId, currentUserId)) {
        return NextResponse.json(
          { success: false, error: "Unauthorized access to document." },
          { status: 403 }
        );
      }

      if (doc.extracted && typeof doc.extracted === "object" && "documentType" in doc.extracted) {
        docType = (doc.extracted as { documentType: string }).documentType || "lab_report";
      }

      const storedFile = await readPrivateFile(doc.filePath);
      if (!storedFile) {
        return NextResponse.json(
          { success: false, error: "Document file could not be read on disk." },
          { status: 404 }
        );
      }

      finalBase64 = storedFile.data.toString("base64");
      finalMimeType = doc.mimeType;
    }

    if (!finalBase64 || typeof finalBase64 !== "string") {
      return NextResponse.json(
        { success: false, error: "Invalid document data." },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(finalMimeType)) {
      return NextResponse.json(
        { success: false, error: "Unsupported document format." },
        { status: 400 }
      );
    }

    if (finalBase64.length > 14_000_000) {
      return NextResponse.json(
        { success: false, error: "Document is too large." },
        { status: 413 }
      );
    }

    const radiologyInstructions = docType === "radiology" ? `
NOTE FOR RADIOLOGY / IMAGING REPORTS:
- This is a written radiology/imaging examination report (e.g., X-ray, Ultrasound, CT, MRI).
- Summarize the written findings and conclusion in simple, patient-friendly terms.
- Explicitly state that this explains written clinical findings and is NOT an interpretation of raw medical images.
- Put any measured dimensions or key observations into labMetrics if relevant, or explain them clearly in summary.
` : "";

    const prompt = `
You are CareClarify, an AI medical document explanation assistant.
Carefully analyze the uploaded medical document.
${radiologyInstructions}

IMPORTANT:
Return ONLY valid JSON.
Do not use Markdown code fences or extra text.
Follow the exact JSON structure and field names below.

REQUIRED RESPONSE STRUCTURE:
{
  "summary": "A simple explanation of the document in plain English.",
  "labMetrics": [
    {
      "testName": "Hemoglobin",
      "value": "13.8 g/dL",
      "unit": "g/dL",
      "referenceRange": "12–15 g/dL",
      "verificationStatus": "verified",
      "status": "normal",
      "plainEnglishExplanation": "A simple explanation of this test result.",
      "sourceReference": {
        "pageNumber": 1,
        "evidence": "Hemoglobin 13.8 g/dL"
      }
    }
  ],
  "prescriptions": [
    {
      "medicineName": "Medicine name exactly as printed",
      "dosage": "Dosage exactly as printed",
      "frequency": "Frequency exactly as printed",
      "timing": {
        "morning": false,
        "afternoon": false,
        "night": false
      }
    }
  ],
  "safetyAlerts": [
    {
      "alertType": "general",
      "message": "Relevant medical safety alert or medication timing warning."
    }
  ],
  "doctorQuestions": [
    "A concise, practical question the patient can ask their doctor."
  ],
  "regionalAudioText": {
    "en": "Concise conversational explanation in simple English.",
    "kn": "ಸರಳ ಕನ್ನಡದಲ್ಲಿ ವಿವರಣೆ (Simple explanation in Kannada).",
    "hi": "सरल हिंदी में मुख्य रिपोर्ट विवरण (Simple explanation in Hindi).",
    "ta": "எளிய தமிழில் அறிக்கை விளக்கம் (Simple explanation in Tamil).",
    "te": "సులభమైన తెలుగులో నివేదిక సారాంశం (Simple explanation in Telugu)."
  },
  "reportCompleteness": { "totalPages": null, "pagesProcessed": [1], "unreadablePages": [], "testsDetected": 0, "valuesExtracted": 0, "abnormalValues": 0, "findingsRequiringManualVerification": 0 }
}

STRICT FIELD RULES:
1. Every labMetrics item MUST contain: testName, value, status ("normal" | "warning" | "critical"), plainEnglishExplanation, and sourceReference.
2. Every sourceReference MUST contain:
   - pageNumber: positive integer or null (never guess).
   - evidence: exact short excerpt from the report.
3. Extract every visible laboratory test across every readable page. Preserve the exact printed numeric value, unit and reference range. Set verificationStatus to verified only when the exact evidence excerpt visibly supports the item; otherwise use manual_verification_needed.
4. reportCompleteness: count pages only when the PDF/page number is explicit or reliably available. Never invent totalPages. List every page you actually used and every unreadable/incomplete page. Counts must be calculated from your returned metrics.
5. Every prescription MUST contain: medicineName, dosage, frequency, timing ({ morning, afternoon, night }). Never guess dosages.
6. safetyAlerts: Include only genuine medical cautions, drug interactions, or timing conflicts. For markedly low hemoglobin, such as about 7 g/dL, include a prompt-clinical-assessment alert and emergency symptoms (chest pain, breathlessness at rest, fainting) without prescribing treatment.
7. Never diagnose iron deficiency from serum iron alone; say ferritin, transferrin saturation and clinical context may be needed. Do not diagnose thyroid disease from isolated T3/T4 findings, kidney health from creatinine alone, or liver health from AST/ALT alone. Clearly label abnormal results as laboratory findings, not confirmed diagnoses.
8. regionalAudioText: MUST be an object with keys "en", "kn", "hi", "ta", "te". Provide faithful, helpful, non-jargon summaries in each language.
9. If document is non-medical, return:
{
  "summary": "Non-medical document",
  "labMetrics": [],
  "prescriptions": [],
  "safetyAlerts": [],
  "doctorQuestions": [],
  "regionalAudioText": { "en": "This does not appear to be a medical report.", "kn": "", "hi": "", "ta": "", "te": "" }, "reportCompleteness": { "totalPages": null, "pagesProcessed": [], "unreadablePages": [], "testsDetected": 0, "valuesExtracted": 0, "abnormalValues": 0, "findingsRequiringManualVerification": 0 }
}
`;

    const contents = [
      {
        inlineData: {
          data: finalBase64,
          mimeType: finalMimeType,
        },
      },
      {
        text: prompt,
      },
    ];

    let responseText: string;
    try {
      responseText = await generateGeminiContent({
        contents,
        config: { responseMimeType: "application/json" },
        models: ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash"],
      });
    } catch (error) {
      const safe = aiErrorResponse(error);
      return NextResponse.json({ success: false, error: safe.message }, { status: safe.status, headers: { "Cache-Control": "no-store" } });
    }

    let parsedData;
    try {
      const json = JSON.parse(responseText);
      parsedData = AnalysisResponseSchema.parse(json);
      parsedData.reportCompleteness = completeReportCompleteness(parsedData);
    } catch (error) {
      if (error && typeof error === "object" && "issues" in error) {
        console.error(
          `[${requestId}] Medical analysis schema validation failed:`,
          JSON.stringify((error as { issues: unknown }).issues, null, 2)
        );
      } else {
        console.error(`[${requestId}] Medical analysis response parsing failed:`, error);
      }

      return NextResponse.json(
        { success: false, error: "The AI response could not be validated. Please try again." },
        { status: 502 }
      );
    }

    // Save analysis in database
    if (documentId) {
      const regionalStored = typeof parsedData.regionalAudioText === "string"
        ? parsedData.regionalAudioText
        : JSON.stringify(parsedData.regionalAudioText);

      await prisma.orm.AnalysisResult.create({
        documentId: Number(documentId),
        summary: parsedData.summary,
        labMetrics: parsedData.labMetrics,
        prescriptions: parsedData.prescriptions,
        safetyAlerts: parsedData.safetyAlerts,
        doctorQuestions: parsedData.doctorQuestions,
        regionalAudioText: regionalStored,
      });
      const doc = await prisma.orm.Document.where({ id: Number(documentId) }).first();
      if (doc) {
        const extracted = doc.extracted && typeof doc.extracted === "object" ? doc.extracted as Record<string, unknown> : {};
        await prisma.orm.Document.where({ id: Number(documentId) }).update({ extracted: { ...extracted, reportCompleteness: parsedData.reportCompleteness || null } });
      }
    }

    return NextResponse.json({
      success: true,
      analysis: parsedData,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Analysis failed. Please try again." },
      { status: 500 }
    );
  }
}
