import { eq } from 'drizzle-orm';
import { db } from '../db';
import { jobs } from '../db/schema';
import { enqueueVisionJob, enqueueCalcJob, type VisionJobData, type CalcJobData } from './queueService';
import { runVisionJobById } from '../workers/visionWorker';
import { config } from '../config';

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
    console.warn(`[queue] Redis unavailable — calc job stays queued: ${data.jobId}`, err);
    throw err;
  }
}
