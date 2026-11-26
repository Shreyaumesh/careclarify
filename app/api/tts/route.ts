import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { rateLimitResponse } from "@/lib/rate-limit";

const voices = {
  en: { language: "en-IN", speaker: "priya" },
  kn: { language: "kn-IN", speaker: "priya" },
  hi: { language: "hi-IN", speaker: "priya" },
  ta: { language: "ta-IN", speaker: "priya" },
  te: { language: "te-IN", speaker: "priya" },
} as const;

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    if (session.error) return session.error;
    const limited = await rateLimitResponse("tts", `user:${session.userId}`);
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    const language = body && typeof body === "object"
      ? (body as { language?: unknown }).language
      : undefined;
    const text = body && typeof body === "object" && typeof (body as { text?: unknown }).text === "string"
      ? (body as { text: string }).text.trim()
      : "";

    if (typeof language !== "string" || !Object.hasOwn(voices, language)) {
      return NextResponse.json(
        { error: "Unsupported voice language." },
        { status: 400 }
      );
    }

    if (!text || text.length > 2500) {
      return NextResponse.json(
        { error: "Text must contain 1–2500 characters." },
        { status: 400 }
      );
    }

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Voice service is not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const voice = voices[language as keyof typeof voices];

    const response = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        language_code: voice.language,
        speaker: voice.speaker,
        model: "bulbul:v3",
        output_audio_codec: "mp3",
        pace: 0.95,
      }),
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const status = response.status === 429 ? 429 : response.status === 503 ? 503 : 502;
      return NextResponse.json(
        { error: status === 429 ? "Voice service capacity is temporarily exhausted. Please try again later." : "Voice service is temporarily unavailable. Please try again later." },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const audio = data && typeof data === "object" && Array.isArray((data as { audios?: unknown }).audios)
      ? (data as { audios: unknown[] }).audios[0]
      : null;

    if (typeof audio !== "string" || !audio.length) {
      return NextResponse.json(
        { error: "Voice service returned an invalid audio response." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { audio, contentType: "audio/mpeg" },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to generate voice audio right now." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
