import { runRoute } from "@/lib/http/route";
import * as auth from "@/services/http/authController";
import type { NextRequest } from "next/server";


export async function POST(request: NextRequest) {
  return runRoute(request, auth.logout, { auth: true });
}
