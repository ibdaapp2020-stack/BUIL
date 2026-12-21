import { NextResponse } from "next/server";


export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "kammut-ai",
    noCaching: true,
    note: "Redis is used ONLY for BullMQ queue — no result caching",
  });
}
