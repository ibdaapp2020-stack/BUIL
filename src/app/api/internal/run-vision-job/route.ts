import { runRoute } from "@/lib/http/route";
import * as project from "@/services/http/projectController";
import type { NextRequest } from "next/server";


export async function POST(request: NextRequest) {
  return runRoute(request, project.runVisionInternal, { auth: true, admin: true });
}
