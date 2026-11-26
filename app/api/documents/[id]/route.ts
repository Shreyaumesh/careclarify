import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession, canAccessDocument } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) {
      return sessionRes.error;
    }
    const currentUserId = sessionRes.userId;

    const { id } = await params;
    const documentId = Number(id);

    if (!Number.isSafeInteger(documentId) || documentId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid document ID." },
        { status: 400 }
      );
    }

    const document = await prisma.orm.Document
      .where({ id: documentId })
      .first();

    if (!document) {
      return NextResponse.json(
        { success: false, error: "Report not found." },
        { status: 404 }
      );
    }

    if (!canAccessDocument(document.userId, currentUserId)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access to report." },
        { status: 403 }
      );
    }

    const allAnalyses = await prisma.orm.AnalysisResult.all();

    const matchingAnalyses = allAnalyses
      .filter((item) => Number(item.documentId) === documentId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

    const analysis = matchingAnalyses[0] ?? null;

    return NextResponse.json(
      { success: true, document, analysis },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Document details API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve report details.",
      },
      { status: 500 }
    );
  }
}
