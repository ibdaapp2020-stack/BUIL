import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { authenticate, requireAdmin } from "@/lib/auth/session";
import { requireProjectAccess } from "@/lib/auth/project-access";
import { RouteResponse, toNextResponse } from "@/lib/http/response";
import type { HttpRequest } from "@/lib/http/types";
import { saveFormFile } from "@/lib/http/uploads";

export const routeRuntime = {
  runtime: "nodejs" as const,
  dynamic: "force-dynamic" as const,
  maxDuration: 300,
};

type Handler = (req: HttpRequest, res: RouteResponse) => Promise<unknown> | unknown;

interface RouteOptions {
  auth?: boolean;
  admin?: boolean;
  project?: boolean;
  params?: Record<string, string>;
  upload?: "single" | "batch" | "rules";
  rawBody?: boolean;
}

function queryOf(request: NextRequest): Record<string, string> {
  const query: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return query;
}

function headersOf(request: NextRequest): Record<string, string | undefined> {
  const headers: Record<string, string | undefined> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  return headers;
}

async function parseBody(request: NextRequest, options: RouteOptions, req: HttpRequest): Promise<void> {
  if (options.rawBody) {
    req.body = Buffer.from(await request.arrayBuffer());
    return;
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const body: Record<string, unknown> = {};
    const files: File[] = [];
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") body[key] = value;
      else files.push(value);
    }
    req.body = body;
    if (options.upload === "single" || options.upload === "rules") {
      const file = files[0];
      if (file) req.file = await saveFormFile(file, options.upload === "rules" ? "file" : "file", options.upload === "rules");
    }
    if (options.upload === "batch") {
      req.files = [];
      for (const file of files) {
        req.files.push(await saveFormFile(file, "files"));
      }
    }
    return;
  }

  if (request.method === "GET" || request.method === "HEAD") {
    req.body = {};
    return;
  }

  const text = await request.text();
  req.body = text ? JSON.parse(text) : {};
}

export async function runRoute(
  request: NextRequest,
  handler: Handler,
  options: RouteOptions = {},
): Promise<NextResponse> {
  const res = new RouteResponse();
  const params = { ...(options.params ?? {}) };
  if (params.projectId && !params.id) params.id = params.projectId;
  if (params.id && !params.projectId) params.projectId = params.id;

  const req: HttpRequest = {
    body: {},
    query: queryOf(request),
    params,
    headers: headersOf(request),
    header(name: string) {
      return this.headers[name.toLowerCase()];
    },
  };

  try {
    await parseBody(request, options, req);
    if (options.auth || options.admin || options.project) {
      const ok = await authenticate(req, res);
      if (!ok) return toNextResponse(res);
    }
    if (options.admin && !requireAdmin(req, res)) return toNextResponse(res);
    if (options.project) {
      const ok = await requireProjectAccess(req, res);
      if (!ok) return toNextResponse(res);
    }
    await handler(req, res);
    return toNextResponse(res);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message === "Invalid file type" || message === "File too large" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
