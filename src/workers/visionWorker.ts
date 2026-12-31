import { eq } from 'drizzle-orm';
import path from 'path';
import { db } from "@/lib/db";
import { jobs, files, plans, rooms, elements } from "@/lib/db/schema";
import {
  confidenceToStatus,
  collectRoomsFromAnalysis,
  VisionAnalysisError,
  type PlanAnalysisResult,
} from "@/lib/ai/visionService";
import { analyzePlanForProject } from "@/services/projectNamingService";
import { convertDwgToPdf, DwgConversionError } from "@/services/dwgConverter";
import { setJobProgress } from "@/services/jobDispatcher";
import { config } from "@/lib/config";
import { detectPlanTrade } from "@/lib/trades/work-trades";
import type { VisionJobData } from "@/services/queueService";
import type { Job } from 'bullmq';

/** Persist a stable error code the Flutter app can localize. */
function toJobErrorCode(err: unknown): string {
  if (err instanceof VisionAnalysisError) return err.code;
  if (err instanceof DwgConversionError) return 'DWG_CONVERSION';
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('file not found')) return 'FILE_NOT_FOUND';
  if (lower.includes('request_too_large') || lower.includes('413')) return 'VISION_REQUEST_TOO_LARGE';
  if (lower.includes('rate_limit') || lower.includes('429')) return 'VISION_RATE_LIMIT';
  if (/json|parse|position \d+/i.test(msg)) return 'VISION_JSON_PARSE';
  return msg.slice(0, 400) || 'VISION_FAILED';
}

export async function processVisionJob(job: Job<VisionJobData>): Promise<void> {
  try {
    await processVisionJobData(job.data, async (p) => job.updateProgress(p));
  } catch (err) {
    const maxAttempts = job.opts.attempts ?? 1;
    // attemptsMade is not incremented until after the processor throws
    const isFinal = job.attemptsMade + 1 >= maxAttempts;
    if (isFinal) {
      const code = toJobErrorCode(err);
      await db
        .update(jobs)
        .set({ status: 'failed', error: code, updatedAt: new Date() })
        .where(eq(jobs.id, job.data.jobId));
    }
    throw err;
  }
}

async function persistVisionResults(planId: string, analysis: PlanAnalysisResult): Promise<Map<string, string>> {
  const roomMap = new Map<string, string>();
  const detectedRooms = collectRoomsFromAnalysis(analysis);

  for (const r of detectedRooms) {
    const key = `${r.floor ?? 1}:${r.name}`;
    if (roomMap.has(key)) continue;

    const doorCount =
      r.door_count ??
      analysis.elements.filter((el) => el.type === "door" && el.roomName === r.name && (el.floor ?? 1) === (r.floor ?? 1)).length;
    const windowCount =
      r.window_count ??
      analysis.elements.filter((el) => el.type === "window" && el.roomName === r.name && (el.floor ?? 1) === (r.floor ?? 1)).length;

    const [room] = await db
      .insert(rooms)
      .values({
        planId,
        floorNo: r.floor ?? 1,
        name: r.name,
        areaM2: String(r.area_m2 ?? 0),
        bbox: r.bbox ? { bbox: r.bbox } : {},
        dimensions: {
          area_m2: r.area_m2 ?? 0,
          room_type: r.roomType,
          length_m: r.length_m,
          width_m: r.width_m,
          wall_area_m2: r.wall_area_m2,
          ceiling_area_m2: r.ceiling_area_m2,
          ceiling_height_m: r.ceiling_height_m,
          door_count: doorCount,
          window_count: windowCount,
        },
      })
      .returning();

    roomMap.set(key, room.id);

    // Room element for validation UI
    await db.insert(elements).values({
      planId,
      roomId: room.id,
      type: 'room',
      geometry: r.bbox ? { bbox: r.bbox } : {},
      dimensions: { area_m2: r.area_m2 ?? 0, name: r.name },
      confidenceScore: r.confidenceScore ?? 85,
      status: confidenceToStatus(r.confidenceScore ?? 85),
    });
  }

  const elementRows: (typeof elements.$inferInsert)[] = [];

  for (const el of analysis.elements) {
    if (el.type === 'room') continue; // already persisted above

    let roomId: string | null = null;
    if (el.roomName) {
      const key = `${el.floor ?? 1}:${el.roomName}`;
      roomId = roomMap.get(key) ?? null;
    }

    elementRows.push({
      planId,
      roomId,
      type: el.type,
      geometry: el.geometry ?? {},
      dimensions: el.dimensions ?? {},
      confidenceScore: el.confidenceScore,
      status: confidenceToStatus(el.confidenceScore),
    });
  }

  if (elementRows.length > 0) {
    await db.insert(elements).values(elementRows);
  }

  return roomMap;
}

export async function processVisionJobData(
  data: VisionJobData,
  onProgress?: (n: number) => Promise<void>
): Promise<void> {
  const { jobId, fileId, projectId } = data;

  const progress = async (n: number, status?: 'processing' | 'done' | 'failed') => {
    await setJobProgress(jobId, n, status);
    await onProgress?.(n);
  };

  await progress(5, 'processing');

  const [file] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  if (!file) throw new Error('File not found');

  let filePath = file.path;
  let mime = file.mime;

  if (file.fileType === 'dwg') {
    try {
      const outDir = path.join(config.uploadsDir, 'converted');
      filePath = await convertDwgToPdf(file.path, outDir);
      mime = 'application/pdf';
      await progress(20);
    } catch (err) {
      // Persist immediately — DWG conversion won't succeed on BullMQ retry without a new file
      const code = err instanceof DwgConversionError ? 'DWG_CONVERSION' : toJobErrorCode(err);
      await db
        .update(jobs)
        .set({ status: 'failed', error: code, updatedAt: new Date() })
        .where(eq(jobs.id, jobId));
      throw err;
    }
  }

  await progress(30);

  // Heartbeat while Claude runs (can take several minutes on large PDFs).
  // Keeps the UI from treating the job as stuck at a frozen progress %.
  let heartbeatPct = 30;
  const heartbeat = setInterval(() => {
    heartbeatPct = Math.min(68, heartbeatPct + 2);
    void progress(heartbeatPct).catch(() => undefined);
  }, 15_000);

  let analysis;
  try {
    analysis = await analyzePlanForProject(filePath, mime, projectId, file.originalName);
  } finally {
    clearInterval(heartbeat);
  }

  await progress(75);

  const floorNums = collectRoomsFromAnalysis(analysis).map((r) => r.floor ?? 1);
  const uniqueFloors = new Set(floorNums);
  const [plan] = await db
    .insert(plans)
    .values({
      projectId,
      fileId,
      floorsCount: Math.max(1, uniqueFloors.size),
      scale: '1:100',
      rawMeta: {
        source: config.visionTestMode ? 'test_mode' : 'claude_vision',
        detectedTitle: analysis.metadata.projectTitle,
        kind: detectPlanTrade(analysis.metadata.projectTitle ?? "", file.originalName),
        roomCount: collectRoomsFromAnalysis(analysis).length,
      },
    })
    .returning();

  const roomMap = await persistVisionResults(plan.id, analysis);

  // Only add placeholder if vision found absolutely nothing
  if (roomMap.size === 0 && analysis.elements.length === 0) {
    await db.insert(rooms).values({
      planId: plan.id,
      floorNo: 1,
      name: 'חדר ראשי',
      areaM2: '12.5',
      dimensions: { wall_area_m2: 30 },
    });
  }

  await db
    .update(jobs)
    .set({
      status: 'done',
      progress: 100,
      resultPath: `/api/projects/${projectId}/plan/${plan.id}/elements`,
      updatedAt: new Date(),
    })
    .where(eq(jobs.id, jobId));

  await progress(100, 'done');
}

export async function runVisionJobById(jobId: string): Promise<void> {
  const [jobRow] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  if (!jobRow?.fileId) throw new Error('Job not found');
  try {
    await processVisionJobData({
      jobId,
      fileId: jobRow.fileId,
      projectId: jobRow.projectId,
    });
  } catch (err) {
    await db
      .update(jobs)
      .set({ status: 'failed', error: toJobErrorCode(err), updatedAt: new Date() })
      .where(eq(jobs.id, jobId));
    throw err;
  }
}
