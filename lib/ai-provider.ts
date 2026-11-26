import { GoogleGenAI } from "@google/genai";

const OLLAMA_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:4b";
const AI_TIMEOUT_MS = 90_000;

export class AIProviderError extends Error {
  readonly kind: "configuration" | "quota" | "unavailable" | "timeout" | "invalid-response";

  constructor(kind: "configuration" | "quota" | "unavailable" | "timeout" | "invalid-response", message: string) {
    super(message);
    this.name = "AIProviderError";
    this.kind = kind;
  }
}

function preferredProvider() {
  return (process.env.AI_PROVIDER || (process.env.NODE_ENV === "production" ? "" : "ollama")).toLowerCase();
}

function errorStatus(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error
    ? Number((error as { status?: unknown }).status)
    : undefined;
}

async function withTimeout<T>(work: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new AIProviderError("timeout", "AI request timed out.")), AI_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function assertGeminiConfiguration() {
  if (process.env.NODE_ENV === "production" && preferredProvider() !== "gemini") {
    throw new AIProviderError("configuration", "Production requires AI_PROVIDER=gemini.");
  }
  if (!process.env.GEMINI_API_KEY) {
    throw new AIProviderError("configuration", "Gemini is not configured.");
  }
}

function mapProviderError(error: unknown): AIProviderError {
  if (error instanceof AIProviderError) return error;
  const status = errorStatus(error);
  if (status === 429) return new AIProviderError("quota", "AI capacity is temporarily exhausted.");
  if (status === 503 || status === 502) return new AIProviderError("unavailable", "AI service is temporarily unavailable.");
  return new AIProviderError("unavailable", "AI service could not complete the request.");
}

export function aiErrorResponse(error: unknown) {
  const mapped = mapProviderError(error);
  const status = mapped.kind === "configuration" ? 503 : mapped.kind === "quota" ? 429 : mapped.kind === "timeout" ? 504 : 502;
  const message = mapped.kind === "quota"
    ? "AI capacity is temporarily exhausted. Please try again later."
    : mapped.kind === "timeout"
      ? "AI did not respond in time. Please try again."
      : mapped.kind === "configuration"
        ? "AI service is not configured for this deployment."
        : "AI is temporarily unavailable. Please try again later.";
  return { status, message };
}

export async function generateGeminiContent(input: { contents: unknown; config?: unknown; models: readonly string[] }): Promise<string> {
  assertGeminiConfiguration();
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  let lastError: unknown;

  for (const model of input.models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await withTimeout(ai.models.generateContent({ model, contents: input.contents as never, config: input.config as never }));
        const text = response.text?.trim();
        if (text) return text;
        lastError = new AIProviderError("invalid-response", "AI returned an empty response.");
        break;
      } catch (error) {
        lastError = error;
        const status = errorStatus(error);
        if ((status !== 429 && status !== 503) || attempt === 1) break;
      }
    }
  }

  throw mapProviderError(lastError);
}

async function askOllama(prompt: string): Promise<string> {
  if (process.env.NODE_ENV === "production") throw new AIProviderError("configuration", "Ollama cannot be used in production.");
  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: OLLAMA_MODEL, messages: [{ role: "user", content: prompt }], think: false, stream: false, options: { temperature: 0.2 } }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });
  if (!response.ok) throw new AIProviderError("unavailable", "Local AI provider is unavailable.");
  const data = await response.json();
  const reply = data?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) throw new AIProviderError("invalid-response", "Local AI returned an empty response.");
  return reply.trim();
}

export async function generateAIReply(prompt: string): Promise<{ reply: string; provider: "ollama" | "gemini" }> {
  if (preferredProvider() === "gemini") {
    return { reply: await generateGeminiContent({ contents: prompt, models: ["gemini-3.8-flash", "gemini-3.5-flash-lite"] }), provider: "gemini" };
  }
  if (process.env.NODE_ENV === "production") throw new AIProviderError("configuration", "Production requires AI_PROVIDER=gemini.");
  return { reply: await askOllama(prompt), provider: "ollama" };
}
