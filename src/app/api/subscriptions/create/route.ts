import { runRoute } from "@/lib/http/route";
import * as subscription from "@/services/http/subscriptionController";
import type { NextRequest } from "next/server";


export async function POST(request: NextRequest) {
  return runRoute(request, subscription.createSubscription, { auth: true });
}
