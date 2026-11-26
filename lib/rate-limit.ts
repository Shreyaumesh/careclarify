import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

type RateLimitPolicy = "auth" | "upload" | "analysis" | "chat" | "tts" | "read";

const policies: Record<RateLimitPolicy, { limit: number; window: Parameters<typeof Ratelimit.slidingWindow>[1] }> = {
  auth: { limit: 10, window: "10 m" },
  upload: { limit: 12, window: "1 h" },
  analysis: { limit: 8, window: "1 h" },
  chat: { limit: 30, window: "10 m" },
  tts: { limit: 20, window: "10 m" },
  read: { limit: 120, window: "1 m" },
};

const configured = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);

const redis = configured ? Redis.fromEnv() : null;
const limiters = new Map<RateLimitPolicy, Ratelimit>();

function limiterFor(policy: RateLimitPolicy) {
  if (!redis) return null;
  const existing = limiters.get(policy);
  if (existing) return existing;

  const settings = policies[policy];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(settings.limit, settings.window),
    prefix: `careclarify:${policy}`,
    analytics: false,
    timeout: 1000,
  });
  limiters.set(policy, limiter);
  return limiter;
}

export function requestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function rateLimitResponse(
  policy: RateLimitPolicy,
  identifier: string
): Promise<NextResponse | null> {
  const limiter = limiterFor(policy);
  if (!limiter) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { success: false, error: "Rate limiting is not configured for this deployment." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    return null;
  }

  try {
    const result = await limiter.limit(identifier);
    if (result.success) return null;

    const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(result.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Rate limiting service is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
