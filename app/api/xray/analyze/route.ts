import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { XrayAnalysisResponseSchema } from "@/lib/xray-schema";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { readPrivateFile } from "@/lib/storage";
import { rateLimitResponse } from "@/lib/rate-limit";
import { aiErrorResponse, generateGeminiContent } from "@/lib/ai-provider";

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
    const { documentId } = body;

    if (!documentId) {
      return NextResponse.json(
        { success: false, error: "Document ID is required." },
        { status: 400 }
      );
    }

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
        { success: false, error: "X-ray document not found." },
        { status: 404 }
      );
    }

    if (!canAccessDocument(doc.userId, currentUserId)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access to X-ray document." },
        { status: 403 }
      );
    }

    const xrayFile = await readPrivateFile(doc.filePath);
    if (!xrayFile) {
      return NextResponse.json(
        { success: false, error: "X-ray image file could not be read on disk." },
        { status: 404 }
      );
    }

    const xrayBase64 = xrayFile.data.toString("base64");
    const extractedMeta = (doc.extracted && typeof doc.extracted === "object"
      ? (doc.extracted as Record<string, unknown>)
      : {}) as {
      examinationType?: string;
      reportFileName?: string;
      reportMimeType?: string;
      writtenText?: string;
    };

    let reportBase64: string | null = null;
    let reportMimeType: string | null = null;

    if (extractedMeta.reportFileName) {
      try {
        const reportFile = await readPrivateFile(extractedMeta.reportFileName);
        if (!reportFile) throw new Error("File unavailable");
        reportBase64 = reportFile.data.toString("base64");
        reportMimeType = extractedMeta.reportMimeType || "application/pdf";
      } catch {
        console.warn(`[${requestId}] Could not load attached report file.`);
      }
    }

    const writtenText = extractedMeta.writtenText || "";
    const allowedExaminations = [
      "Chest Radiograph",
      "Chest Radiograph - Posteroanterior (PA)",
      "Chest Radiograph - Anteroposterior (AP)",
      "Chest Radiograph - Lateral",
      "Hand X-ray",
      "Wrist X-ray",
      "Shoulder X-ray",
      "Elbow X-ray",
      "Knee X-ray",
      "Foot X-ray",
      "Ankle X-ray",
      "Hip X-ray",
      "Pelvis X-ray",
      "Cervical Spine X-ray",
      "Thoracic Spine X-ray",
      "Lumbar Spine X-ray",
    ];
    const requestedExam = extractedMeta.examinationType || "Chest Radiograph";
    if (!allowedExaminations.includes(requestedExam)) {
      return NextResponse.json(
        { success: false, error: "Unsupported X-ray examination type. Please select a supported body region." },
        { status: 400 }
      );
    }
    const examType = requestedExam;

    const anatomyProfiles: Record<string, { region: string; instructions: string }> = {
      "Chest Radiograph": {
        region: "lungs_and_airspaces",
        instructions: "Assess lungs, pleura, cardiomediastinal contours, visible ribs and clavicles, chest wall and visible upper abdomen. Consider PA/AP positioning and chest-specific limitations."
      },
      "Chest Radiograph - Posteroanterior (PA)": {
        region: "lungs_and_airspaces",
        instructions: "Assess lungs, pleura, cardiomediastinal contours, visible ribs and clavicles, chest wall and visible upper abdomen. This is a PA chest view if confirmed by the image."
      },
      "Chest Radiograph - Anteroposterior (AP)": {
        region: "lungs_and_airspaces",
        instructions: "Assess lungs, pleura, cardiomediastinal contours, visible ribs and clavicles, and chest wall. Note AP/portable projection limitations when relevant."
      },
      "Chest Radiograph - Lateral": {
        region: "lungs_and_airspaces",
        instructions: "Assess the lateral chest view, including retrosternal and retrocardiac spaces, lung fields, pleural spaces, thoracic spine and visible chest structures."
      },
      "Hand X-ray": {
        region: "upper_limb",
        instructions: "Assess visible phalanges, metacarpals, joint alignment, joint spaces, cortical contours and soft tissues. Do not infer findings outside the imaged hand."
      },
      "Wrist X-ray": {
        region: "upper_limb",
        instructions: "Assess distal radius and ulna, carpal bones, alignment, joint spaces and visible soft tissues. Describe the carpal alignment only where the projection permits."
      },
      "Shoulder X-ray": {
        region: "upper_limb",
        instructions: "Assess humeral head and proximal humerus, glenoid, scapula, clavicle, acromioclavicular and glenohumeral alignment, and visible soft tissues."
      },
      "Elbow X-ray": {
        region: "upper_limb",
        instructions: "Assess distal humerus, proximal radius and ulna, elbow alignment, joint spaces and visible soft tissues. Mention projection limitations for assessment of joint fluid."
      },
      "Knee X-ray": {
        region: "lower_limb",
        instructions: "Assess distal femur, proximal tibia and fibula, patella, tibiofemoral and patellofemoral alignment, joint spaces and visible soft tissues."
      },
      "Foot X-ray": {
        region: "lower_limb",
        instructions: "Assess tarsal bones, metatarsals, phalanges, joint alignment, joint spaces and visible soft tissues. Limit comments to the imaged field."
      },
      "Ankle X-ray": {
        region: "lower_limb",
        instructions: "Assess distal tibia and fibula, talus, ankle mortise, visible joint alignment, joint spaces and soft tissue contours."
      },
      "Hip X-ray": {
        region: "pelvis_and_hip",
        instructions: "Assess the femoral head, neck and proximal femur, acetabulum, hip joint space, alignment and visible surrounding soft tissues."
      },
      "Pelvis X-ray": {
        region: "pelvis_and_hip",
        instructions: "Assess the pelvic ring, iliac bones, sacrum as visible, sacroiliac joints, pubic symphysis, hip joints and visible proximal femora."
      },
      "Cervical Spine X-ray": {
        region: "spine",
        instructions: "Assess visible cervical vertebral bodies, alignment, vertebral heights, disc spaces, posterior elements and prevertebral soft tissue contours. State which levels are not adequately visualized."
      },
      "Thoracic Spine X-ray": {
        region: "spine",
        instructions: "Assess visible thoracic vertebral bodies, alignment, vertebral heights, disc spaces and visible posterior elements. Note obscured levels and projection limitations."
      },
      "Lumbar Spine X-ray": {
        region: "spine",
        instructions: "Assess visible lumbar vertebral bodies, alignment, vertebral heights, disc spaces, posterior elements and visible sacrum. Note obscured levels and projection limitations."
      },
    };
    const profile = anatomyProfiles[examType];

    const prompt = `
You are CareClarify X-Ray Understanding Companion, an educational health-literacy assistant.
The selected examination is: ${examType}.

ANATOMY-SPECIFIC INSTRUCTIONS:
${profile.instructions}
Use the anatomical region key "${profile.region}" for the main observations. You may use other existing schema region keys only when they accurately describe a separately visible region. Never apply chest anatomy instructions to a non-chest examination.

SAFETY:
- This is an educational prototype, NOT a diagnostic medical device.
- Do not claim to diagnose, rule out disease, or replace a radiologist.
- Describe only structures actually visible in this image.
- If image quality, positioning, or anatomy prevents assessment, say so clearly.
- Do not invent fractures, abnormalities, measurements, or report findings.
- Treat an attached official radiology report as the authoritative interpretation.
- Recommend review with a qualified radiologist or treating clinician.
- If urgent symptoms are described, advise appropriate urgent medical assessment without diagnosing.

EXAMINATION:
${examType}
${writtenText ? `User-provided report text:\n${writtenText}` : ""}
${reportBase64 ? "An official written radiology report file is also attached." : ""}

TASKS:
1. Describe the technical quality and visible projection/view. Do not use chest-only factors such as inspiration for non-chest studies; set inspiration, penetration and rotation to "unclear" when they are not meaningfully assessable.
2. Provide 3 to 6 concise observations relevant to the selected anatomy. Each observation must use a valid schema region key, an accurate label, objective wording, a status of normal, abnormal_finding, uncertain, or limited_view, and a plain-language explanation.
3. Do not call an image "normal" if the relevant anatomy is not adequately shown. Use limited_view or uncertain when appropriate.
4. If a written report is attached or pasted, extract its findings, impression, glossary terms and follow-up recommendations. Do not fabricate report text.
5. If image and report are both available, summarize their relationship cautiously. The radiologist's report takes precedence.
6. Provide 3 to 5 useful questions the patient can ask their clinician.

Return ONLY valid JSON matching this structure:
{
  "summary": "Brief educational overview of this examination.",
  "examinationType": "${examType}",
  "imageQuality": {
    "rating": "suboptimal",
    "view": "Unclear",
    "inspiration": "unclear",
    "penetration": "unclear",
    "rotation": "unclear",
    "technicalLimitations": []
  },
  "anatomicalObservations": [
    {
      "region": "${profile.region}",
      "label": "Relevant anatomical area",
      "observation": "Objective description limited to what is visible.",
      "status": "uncertain",
      "plainLanguageExplanation": "A simple explanation that does not overstate certainty."
    }
  ],
  "unreliableOrObscuredAreas": [],
  "uncertainties": [],
  "writtenReportAnalysis": {
    "hasWrittenReport": false,
    "examinationType": "${examType}",
    "radiologistFindings": [],
    "radiologistImpression": "",
    "terminologyGlossary": [],
    "followUpRecommendations": []
  },
  "correlation": {
    "comparisonAvailable": false,
    "correlationSummary": "An official radiologist report should be used for clinical interpretation.",
    "agreements": [],
    "potentialDifferencesOrNuances": [],
    "radiologistReviewNeeded": true
  },
  "doctorQuestions": [
    "Could you explain the main findings in relation to my symptoms?",
    "Is any follow-up imaging or assessment recommended?"
  ],
  "educationalDisclaimer": "CareClarify is an educational health-literacy assistant, NOT a medical diagnostic tool. These observations cannot substitute for an official reading by a qualified radiologist."
}
`;

    const contents: Array<{
      inlineData?: { data: string; mimeType: string };
      text?: string;
    }> = [
      {
        inlineData: {
          data: xrayBase64,
          mimeType: doc.mimeType,
        },
      },
    ];

    if (reportBase64 && reportMimeType) {
      contents.push({
        inlineData: {
          data: reportBase64,
          mimeType: reportMimeType,
        },
      });
    }

    contents.push({ text: prompt });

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
      const rawText = responseText.trim();
      const cleanedJson = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "");
      const json = JSON.parse(cleanedJson) as Record<string, unknown>;

      // Normalize AI-generated image-quality enums conservatively.
      const imageQuality = json.imageQuality;
      if (imageQuality && typeof imageQuality === "object" && !Array.isArray(imageQuality)) {
        const quality = imageQuality as Record<string, unknown>;

        const normalizeEnum = (
          field: string,
          allowed: string[],
          fallback: string
        ) => {
          const value = quality[field];
          const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
          if (!allowed.includes(normalized)) {
            console.warn(`[${requestId}] Normalizing unsupported imageQuality.${field} to ${fallback}.`);
            quality[field] = fallback;
          } else {
            quality[field] = normalized;
          }
        };

        normalizeEnum("rating", ["diagnostic", "suboptimal", "inadequate"], "suboptimal");
        normalizeEnum("inspiration", ["adequate", "poor", "unclear"], "unclear");
        normalizeEnum("penetration", ["adequate", "underexposed", "overexposed", "unclear"], "unclear");
        normalizeEnum("rotation", ["none", "mild", "significant", "unclear"], "unclear");
      }

      parsedData = XrayAnalysisResponseSchema.parse(json);
    } catch {
      // Do not log model output or validation details: it may contain medical data.
      console.error(`[${requestId}] X-ray analysis response failed schema validation.`);
      return NextResponse.json(
        {
          success: false,
          error: "The AI X-ray analysis could not be validated against medical standards. Please try again.",
        },
        { status: 502 }
      );
    }

    // Persist analysis inside Document.extracted
    const currentExtracted =
      doc.extracted && typeof doc.extracted === "object"
        ? (doc.extracted as Record<string, unknown>)
        : {};

    const updatedExtracted = {
      ...currentExtracted,
      documentType: "xray",
      xrayAnalysis: parsedData,
      analyzedAt: new Date().toISOString(),
    };

    await prisma.orm.Document
      .where({ id: numericDocumentId })
      .update({ extracted: updatedExtracted });

    // Also persist an AnalysisResult record for cross-compatibility with reports view & trends
    try {
      const mappedMetrics = parsedData.anatomicalObservations.map((obs) => ({
        testName: obs.label,
        value: obs.status === "normal" ? "Unremarkable" : "Finding Noted",
        status: obs.status === "normal" ? "normal" : "warning",
        plainEnglishExplanation: obs.plainLanguageExplanation,
        sourceReference: {
          pageNumber: 1,
          evidence: obs.observation,
        },
      }));

      const mappedAlerts = (parsedData.imageQuality.technicalLimitations || []).map(
        (lim) => ({
          alertType: "image_quality_limitation",
          message: lim,
        })
      );

      await prisma.orm.AnalysisResult.create({
        documentId: numericDocumentId,
        summary: parsedData.summary,
        labMetrics: mappedMetrics,
        prescriptions: [],
        safetyAlerts: mappedAlerts,
        doctorQuestions: parsedData.doctorQuestions,
        regionalAudioText: JSON.stringify({ en: parsedData.summary }),
      });
    } catch (saveErr) {
      console.warn(`[${requestId}] Non-critical: could not sync AnalysisResult:`, saveErr);
    }

    return NextResponse.json({
      success: true,
      analysis: parsedData,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Failed to analyze X-ray image. Please verify your connection and try again.",
      },
      { status: 500 }
    );
  }
}
