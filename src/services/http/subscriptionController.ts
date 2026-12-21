import "server-only";
import path from "path";
import { config } from "@/lib/config";
import type { HttpRequest, HttpResponse } from "@/lib/http/types";
import { createCheckoutSession, getUserSubscription, handleStripeWebhook } from "@/services/stripeService";
import { convertDwgToPdf } from "@/services/dwgConverter";

export async function createSubscription(req: HttpRequest, res: HttpResponse) {
  try {
    const session = await createCheckoutSession(req.user!.sub, req.body.tier ?? "basic");
    return res.json(session);
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
}

export async function mySubscription(req: HttpRequest, res: HttpResponse) {
  const sub = await getUserSubscription(req.user!.sub);
  return res.json({ subscription: sub });
}

export async function stripeWebhook(req: HttpRequest, res: HttpResponse) {
  try {
    const sig = req.headers["stripe-signature"] as string;
    await handleStripeWebhook(req.body as Buffer, sig);
    return res.json({ received: true });
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
}

export async function convertDwg(req: HttpRequest, res: HttpResponse) {
  const { inputPath } = req.body;
  if (!inputPath) return res.status(400).json({ error: "inputPath required" });
  try {
    const out = await convertDwgToPdf(inputPath, path.join(config.uploadsDir, "converted"));
    return res.json({ pdfPath: out });
  } catch (e) {
    return res.status(422).json({ error: (e as Error).message });
  }
}
