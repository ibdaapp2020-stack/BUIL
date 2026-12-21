import { runRoute } from "@/lib/http/route";
import * as admin from "@/services/http/adminController";
import type { NextRequest } from "next/server";


export async function PUT(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {
  return runRoute(request, admin.updateUser, { auth: true, admin: true, params: await ctx.params });
}
