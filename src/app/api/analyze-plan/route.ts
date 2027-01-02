import { analyzeUploadedPlan } from "@/lib/plans/analyzeUploadedPlan";

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "FILE_REQUIRED" }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const analysis = await analyzeUploadedPlan(bytes, file.type || "application/octet-stream", file.name);
    if (analysis.rooms.length === 0 && analysis.geometry !== false) {
      return Response.json({ error: "VISION_EMPTY", analysis }, { status: 422 });
    }
    return Response.json(analysis);
  } catch (error) {
    const message = error instanceof Error ? error.message : "VISION_FAILED";
    return Response.json({ error: "VISION_FAILED", message }, { status: 500 });
  }
}
