import { runRoute } from "@/lib/http/route";
import * as admin from "@/services/http/adminController";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest) {
  return runRoute(request, admin.listUsers, { auth: true, admin: true });
}
