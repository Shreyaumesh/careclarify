import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const sessionRes = await requireSession();
    if (sessionRes.error) {
      return sessionRes.error;
    }
    const currentUserId = sessionRes.userId;

    // Retrieve saved documents from SQLite
    const documents = await prisma.orm.Document
      .select(
        "id",
        "userId",
        "title",
        "filePath",
        "mimeType",
        "createdAt",
        "extracted"
      )
      .all();

    // Only return documents explicitly owned by the signed-in user.
    const accessibleDocuments = documents.filter(
      (doc) => doc.userId === currentUserId
    );

    // Show newest uploads first
    const sortedDocuments = [...accessibleDocuments].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );

    return NextResponse.json(
      { success: true, documents: sortedDocuments },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Documents API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve your reports.",
      },
      { status: 500 }
    );
  }
}
