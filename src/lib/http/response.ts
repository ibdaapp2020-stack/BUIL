import fs from "node:fs";
import { NextResponse } from "next/server";
import type { HttpResponse } from "@/lib/http/types";

export class RouteResponse implements HttpResponse {
  statusCode = 200;
  headers: Record<string, string> = {};
  body?: unknown;
  downloadPath?: string;
  downloadName?: string;

  status(code: number): HttpResponse {
    this.statusCode = code;
    return this;
  }

  json(payload: unknown): HttpResponse {
    this.body = payload;
    return this;
  }

  setHeader(name: string, value: string): void {
    this.headers[name] = value;
  }

  download(filePath: string, filename: string): HttpResponse {
    this.downloadPath = filePath;
    this.downloadName = filename;
    return this;
  }
}

export function toNextResponse(res: RouteResponse): NextResponse {
  const headers = new Headers(res.headers);
  headers.set("X-Content-Type-Options", headers.get("X-Content-Type-Options") ?? "nosniff");

  if (res.downloadPath) {
    const bytes = fs.readFileSync(res.downloadPath);
    const filename = res.downloadName ?? "download";
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/octet-stream");
    headers.set("Content-Disposition", `attachment; filename="${filename.replace(/"/g, "")}"`);
    return new NextResponse(bytes, { status: res.statusCode, headers });
  }

  return NextResponse.json(res.body ?? {}, { status: res.statusCode, headers });
}
