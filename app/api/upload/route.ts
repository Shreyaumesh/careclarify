import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import {
  detectMedicalFileMime,
  extensionForMime,
  isSupportedExtension,
  sanitizeDisplayName,
} from "@/lib/file-validation";
import { removePrivateFile, storePrivateFile } from "@/lib/storage";
import { rateLimitResponse } from "@/lib/rate-limit";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const documentTypes = new Set(["lab_report", "prescription", "radiology", "medical_document"]);

export async function POST(request: Request) {
  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) return sessionRes.error;

    const limited = await rateLimitResponse("upload", `user:${sessionRes.userId}`);
    if (limited) return limited;

    const formData = await request.formData();
    const file = formData.get("file");
    const requestedDocumentType = String(formData.get("documentType") || "lab_report");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ success: false, error: "File not provided." }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: "File must be between 1 byte and 10 MB." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = detectMedicalFileMime(buffer);
    const originalName = sanitizeDisplayName((file as File).name || "medical-report", "medical-report");

    if (!mimeType || !isSupportedExtension(originalName, mimeType)) {
      return NextResponse.json(
        { success: false, error: "The file type or signature is not supported." },
        { status: 400 }
      );
    }

    if (!documentTypes.has(requestedDocumentType)) {
      return NextResponse.json({ success: false, error: "Unsupported document category." }, { status: 400 });
    }

    const fileName = `${crypto.randomUUID()}${extensionForMime(mimeType)}`;
    let stored = false;

    try {
      await storePrivateFile({ key: fileName, data: buffer, contentType: mimeType });
      stored = true;

      const doc = await prisma.orm.Document.create({
        userId: sessionRes.userId,
        title: originalName,
        filePath: fileName,
        mimeType,
        extracted: { documentType: requestedDocumentType },
      });

      return NextResponse.json(
        { success: true, documentId: doc.id, fileUrl: `/api/files/${fileName}` },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    } catch {
      if (stored) {
        try {
          await removePrivateFile(fileName);
        } catch {
          // The random key can be identified by future cleanup tooling.
        }
      }
      throw new Error("Unable to store document.");
    }
  } catch (error) {
    const status = error instanceof Error && error.name === "StorageConfigurationError" ? 503 : 500;
    return NextResponse.json(
      { success: false, error: status === 503 ? "Private file storage is not configured." : "Unable to upload document." },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
