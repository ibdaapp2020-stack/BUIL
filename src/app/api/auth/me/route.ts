import { runRoute } from "@/lib/http/route";
import * as auth from "@/services/http/authController";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest) {
  return runRoute(request, auth.me, { auth: true });
}
