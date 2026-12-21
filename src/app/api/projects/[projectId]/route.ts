import { runRoute } from "@/lib/http/route";
import * as project from "@/services/http/projectController";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, project.getProject, { auth: true, project: true, params: await ctx.params });
}

export async function PUT(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, project.updateProject, { auth: true, project: true, params: await ctx.params });
}

export async function DELETE(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, project.deleteProject, { auth: true, project: true, params: await ctx.params });
}
