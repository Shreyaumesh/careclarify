import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;

    const [allSessions, allMessages] = await Promise.all([
      prisma.orm.ChatSession.all(),
      prisma.orm.ChatMessage.all(),
    ]);

    const sessions = allSessions
      .filter((item) => Number(item.userId) === auth.userId)
      .map((item) => {
        const messages = allMessages
          .filter((message) => Number(message.sessionId) === Number(item.id))
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() -
              new Date(a.createdAt).getTime()
          );

        return {
          id: Number(item.id),
          title: item.title,
          createdAt: item.createdAt,
          updatedAt: messages[0]?.createdAt ?? item.updatedAt,
          messageCount: messages.length,
          lastMessage: messages[0]?.content ?? "",
        };
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime()
      );

    return NextResponse.json(
      { success: true, sessions },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Chat sessions GET error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load conversation history." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;

    let body: { title?: unknown } = {};

    try {
      body = await request.json();
    } catch {
      // An empty request creates a conversation with the default title.
    }

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 80)
        : "New conversation";

    const created = await prisma.orm.ChatSession.create({
      userId: auth.userId,
      title,
    });

    return NextResponse.json(
      {
        success: true,
        session: {
          id: Number(created.id),
          title: created.title,
          createdAt: created.createdAt,
        },
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Chat session creation error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create a conversation." },
      { status: 500 }
    );
  }
}
