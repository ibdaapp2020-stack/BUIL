import { eq } from 'drizzle-orm';
import { db } from "@/lib/db";
import { jobs } from "@/lib/db/schema";
import {
  enqueueVisionJob,
  enqueueCalcJob,
  enqueueExportJob,
  type VisionJobData,
  type CalcJobData,
  type ExportJobData,
} from "./queueService";
import { runVisionJobById } from "@/workers/visionWorker";
import { runCalcJobById } from "@/workers/calcWorker";
import { runExportJobById } from "@/workers/exportWorker";

export async function setJobProgress(
  jobId: string,
  progress: number,
  status?: 'queued' | 'processing' | 'done' | 'failed'
): Promise<void> {
  await db
    .update(jobs)
    .set({
      progress,
      ...(status ? { status, updatedAt: new Date() } : { updatedAt: new Date() }),
    })
    .where(eq(jobs.id, jobId));
}

export async function dispatchVisionJob(data: VisionJobData): Promise<void> {
  try {
    await enqueueVisionJob(data);
    console.log(`[queue] Vision job enqueued ${data.jobId}`);
  } catch (err) {
    console.warn(`[queue] Redis unavailable — processing vision job inline: ${data.jobId}`, err);
    await runVisionJobById(data.jobId);
  }
}

export async function dispatchCalcJob(data: CalcJobData): Promise<void> {
  try {
    await enqueueCalcJob(data);
    console.log(`[queue] Calc job enqueued ${data.jobId}`);
  } catch (err) {
    console.warn(`[queue] Redis unavailable — processing calc job inline: ${data.jobId}`, err);
    await runCalcJobById(data.jobId, data.projectId, data.engineeringCode);
  }
}

export async function dispatchExportJob(data: ExportJobData): Promise<void> {
  try {
    await enqueueExportJob(data);
    console.log(`[queue] Export job enqueued ${data.jobId}`);
  } catch (err) {
    console.warn(`[queue] Redis unavailable — processing export job inline: ${data.jobId}`, err);
    await runExportJobById(data);
  }
}
