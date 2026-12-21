import { runRoute } from "@/lib/http/route";
import * as admin from "@/services/http/adminController";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest) {
  return runRoute(request, admin.listEngineeringRules, { auth: true, admin: true });
}

export async function POST(request: NextRequest) {
  return runRoute(request, admin.uploadEngineeringRules, { auth: true, admin: true, upload: "rules" });
}
