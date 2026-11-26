import { NextResponse } from "next/server";
import path from "path";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";
import { readPrivateFile } from "@/lib/storage";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const sessionRes = await requireSession();

    if (sessionRes.error) {
      return sessionRes.error;
    }

    const currentUserId = sessionRes.userId;
    const { filename } = await params;
    const safeFilename = path.basename(filename);

    if (
      !safeFilename ||
      safeFilename === "." ||
      safeFilename === ".." ||
      safeFilename !== filename
    ) {
      return NextResponse.json(
        { error: "File not found." },
        { status: 404 }
      );
    }

    // Find the document associated with this file.
    const documents = await prisma.orm.Document
      .select("id", "userId", "filePath", "extracted")
      .all();

    const document = documents.find((doc) => {
      if (path.basename(doc.filePath) === safeFilename) return true;
      if (
        doc.extracted &&
        typeof doc.extracted === "object" &&
        "reportFileName" in doc.extracted &&
        (doc.extracted as { reportFileName?: string }).reportFileName === safeFilename
      ) {
        return true;
      }
      return false;
    });

    // Do not reveal whether another user's file exists.
    if (
      !document ||
      !canAccessDocument(document.userId, currentUserId)
    ) {
      return NextResponse.json(
        { error: "File not found." },
        { status: 404 }
      );
    }

    const storedFile = await readPrivateFile(safeFilename);
    if (!storedFile) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const ext = path.extname(safeFilename).toLowerCase();
    let contentType = "application/octet-stream";

    if (ext === ".pdf") contentType = "application/pdf";
    else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
    else if (ext === ".png") contentType = "image/png";
    else if (ext === ".webp") contentType = "image/webp";

    return new NextResponse(new Uint8Array(storedFile.data), {
      status: 200,
      headers: {
        "Content-Type": storedFile.contentType || contentType,
        "Content-Disposition": `inline; filename="${safeFilename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error && error.name === "StorageConfigurationError" ? "Private file storage is not configured." : "Unable to load document." },
      { status: error instanceof Error && error.name === "StorageConfigurationError" ? 503 : 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
