import { withAuth } from "next-auth/middleware";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { rateLimitResponse, requestIp } from "@/lib/rate-limit";

const dashboardProxy = withAuth({
  pages: { signIn: "/login" },
});

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  if (request.nextUrl.pathname.startsWith("/api/auth")) {
    const limited = await rateLimitResponse("auth", requestIp(request));
    return limited ?? NextResponse.next();
  }

  return dashboardProxy(request as never, event);
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/auth/:path*"],
};
