import { NextResponse, type NextRequest } from "next/server";

const hits = new Map<string, { count: number; resetAt: number }>();

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/health" || path === "/api/health" || path.startsWith("/api/jobs")) {
    return NextResponse.next();
  }
  if (!path.startsWith("/api/")) return NextResponse.next();

  const key = request.headers.get("x-forwarded-for") ?? "local";
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return NextResponse.next();
  }
  current.count += 1;
  if (current.count > 5000) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
