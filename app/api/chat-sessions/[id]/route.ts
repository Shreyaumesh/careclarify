import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;

    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    const session = await prisma.orm.ChatSession
      .where({ id, userId: auth.userId })
      .first();

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Conversation not found." },
        { status: 404 }
      );
    }

    const messages = (await prisma.orm.ChatMessage.all())
      .filter((message) => Number(message.sessionId) === id)
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
      )
      .map((message) => ({
        id: Number(message.id),
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      }));

    return NextResponse.json(
      {
        success: true,
        session: { id: Number(session.id), title: session.title, createdAt: session.createdAt },
        messages,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Chat session detail error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load this conversation." },
      { status: 500 }
    );
  }
}
