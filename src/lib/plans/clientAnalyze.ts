import type { PlanAnalysisOutput } from "./types";

export async function analyzePlanInBrowser(file: { bytes: Uint8Array; mime: string; filename: string }): Promise<PlanAnalysisOutput> {
  const copy = new Uint8Array(file.bytes.byteLength);
  copy.set(file.bytes);
  const form = new FormData();
  form.append("file", new Blob([copy], { type: file.mime || "application/octet-stream" }), file.filename);
  const response = await fetch("/api/analyze-plan", { method: "POST", body: form });
  const payload = (await response.json()) as PlanAnalysisOutput & { error?: string };
  if (!response.ok || (payload.rooms?.length === 0 && payload.geometry !== false)) {
    throw new Error(payload.error || "VISION_EMPTY");
  }
  return payload;
}
