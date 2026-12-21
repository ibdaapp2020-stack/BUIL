import { runRoute } from "@/lib/http/route";
import * as project from "@/services/http/projectController";
import type { NextRequest } from "next/server";


export async function POST(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, project.uploadBatch, { auth: true, project: true, upload: "batch", params: await ctx.params });
}
