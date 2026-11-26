import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { rateLimitResponse } from "@/lib/rate-limit";

const voices = {
  kn: { language: "kn-IN", speaker: "neha" },
  te: { language: "te-IN", speaker: "neha" },
} as const;

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    if (session.error) return session.error;
    const limited = await rateLimitResponse("tts", `user:${session.userId}`);
    if (limited) return limited;

    const body = await request.json();
    const language = body.language as keyof typeof voices;
    const text = typeof body.text === "string" ? body.text.trim() : "";

    if (!Object.hasOwn(voices, language)) {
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
        { status: 500 }
      );
    }

    const voice = voices[language];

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

    const data = await response.json();

    if (!response.ok) {
      console.error("Sarvam TTS provider error:", response.status);
      return NextResponse.json(
        { error: "Sarvam could not generate the requested voice. Check server logs." },
        { status: 502 }
      );
    }

    const audio = data.audios?.[0];

    if (typeof audio !== "string" || !audio.length) {
      console.error("Sarvam returned no audio.");
      return NextResponse.json(
        { error: "No audio was returned." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { audio, contentType: "audio/mpeg" },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("TTS route error:", error);
    return NextResponse.json(
      { error: "Unable to generate voice audio." },
      { status: 500 }
    );
  }
}
