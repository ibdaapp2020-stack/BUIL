import { runRoute } from "@/lib/http/route";
import * as subscription from "@/services/http/subscriptionController";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest) {
  return runRoute(request, subscription.mySubscription, { auth: true });
}
