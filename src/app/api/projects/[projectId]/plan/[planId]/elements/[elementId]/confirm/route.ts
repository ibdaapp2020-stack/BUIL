import { runRoute } from "@/lib/http/route";
import * as project from "@/services/http/projectController";
import type { NextRequest } from "next/server";


export async function POST(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, project.confirmElementHandler, { auth: true, project: true, params: await ctx.params });
}
