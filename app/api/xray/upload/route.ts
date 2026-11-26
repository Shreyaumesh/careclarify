import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import {
  detectMedicalFileMime,
  extensionForMime,
  isSupportedExtension,
  sanitizeDisplayName,
  type SupportedMedicalMime,
} from "@/lib/file-validation";
import { removePrivateFile, storePrivateFile } from "@/lib/storage";
import { rateLimitResponse } from "@/lib/rate-limit";

const MAX_XRAY_BYTES = 15 * 1024 * 1024;
const imageMimes = new Set<SupportedMedicalMime>(["image/jpeg", "image/png", "image/webp"]);

async function validateFile(
  file: Blob,
  originalName: string,
  allowedMimes: ReadonlySet<SupportedMedicalMime>
) {
  if (!file.size || file.size > MAX_XRAY_BYTES) return null;
  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = detectMedicalFileMime(buffer);
  if (!mimeType || !allowedMimes.has(mimeType) || !isSupportedExtension(originalName, mimeType)) return null;
  return { buffer, mimeType };
}

export async function POST(request: Request) {
  const storedKeys: string[] = [];

  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) return sessionRes.error;

    const limited = await rateLimitResponse("upload", `user:${sessionRes.userId}`);
    if (limited) return limited;

    const formData = await request.formData();
    const xrayFile = formData.get("xrayFile");
    const reportFile = formData.get("reportFile");
    const writtenText = String(formData.get("writtenText") || "").trim();
    const rawExaminationType = String(formData.get("examinationType") || "").trim();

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

    if (!allowedExaminations.includes(rawExaminationType)) {
      return NextResponse.json(
        { success: false, error: `Invalid or missing examination type: ${rawExaminationType || "(empty)"}. Please select the examination again.` },
        { status: 400 }
      );
    }

    const examinationType = rawExaminationType;

    if (!xrayFile || !(xrayFile instanceof Blob)) {
      return NextResponse.json({ success: false, error: "Please provide an X-ray image." }, { status: 400 });
    }
    if (writtenText.length > 20_000) {
      return NextResponse.json({ success: false, error: "Written report text must be 20,000 characters or fewer." }, { status: 413 });
    }

    const xrayName = sanitizeDisplayName((xrayFile as File).name || "xray-scan.png", "xray-scan.png");
    const validatedXray = await validateFile(xrayFile, xrayName, imageMimes);
    if (!validatedXray) {
      return NextResponse.json({ success: false, error: "Upload a valid JPEG, PNG, or WebP X-ray image smaller than 15 MB." }, { status: 400 });
    }

    let validatedReport: { buffer: Buffer; mimeType: SupportedMedicalMime } | null = null;
    if (reportFile && reportFile instanceof Blob && reportFile.size > 0) {
      const reportName = sanitizeDisplayName((reportFile as File).name || "radiology-report.pdf", "radiology-report.pdf");
      validatedReport = await validateFile(
        reportFile,
        reportName,
        new Set<SupportedMedicalMime>(["application/pdf", ...imageMimes])
      );
      if (!validatedReport) {
        return NextResponse.json({ success: false, error: "Upload a valid PDF, JPEG, PNG, or WebP written report smaller than 15 MB." }, { status: 400 });
      }
    }

    const xrayKey = `${crypto.randomUUID()}${extensionForMime(validatedXray.mimeType)}`;
    await storePrivateFile({ key: xrayKey, data: validatedXray.buffer, contentType: validatedXray.mimeType });
    storedKeys.push(xrayKey);

    let reportFileName: string | null = null;
    if (validatedReport) {
      reportFileName = `${crypto.randomUUID()}${extensionForMime(validatedReport.mimeType)}`;
      await storePrivateFile({ key: reportFileName, data: validatedReport.buffer, contentType: validatedReport.mimeType });
      storedKeys.push(reportFileName);
    }

    const doc = await prisma.orm.Document.create({
      userId: sessionRes.userId,
      title: `${xrayName.replace(/\.[^/.]+$/, "")} (X-ray Scan)`,
      filePath: xrayKey,
      mimeType: validatedXray.mimeType,
      extracted: {
        documentType: "xray",
        examinationType,
        hasWrittenReport: Boolean(reportFileName || writtenText),
        reportFileName,
        reportMimeType: validatedReport?.mimeType || null,
        writtenText: writtenText || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        documentId: doc.id,
        fileUrl: `/api/files/${xrayKey}`,
        examinationType,
        hasWrittenReport: Boolean(reportFileName || writtenText),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    await Promise.allSettled(storedKeys.map((key) => removePrivateFile(key)));
    const status = error instanceof Error && error.name === "StorageConfigurationError" ? 503 : 500;
    return NextResponse.json(
      { success: false, error: status === 503 ? "Private file storage is not configured." : "Failed to upload and store X-ray document." },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
