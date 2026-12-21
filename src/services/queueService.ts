import { Queue, Worker, Job, type WorkerOptions } from 'bullmq';
import { config } from "@/lib/config";

/**
 * Redis is used ONLY for BullMQ job queue — NO caching.
 * Results are recomputed on-demand or persisted per-job in PostgreSQL/filesystem.
 */
const connection = { url: config.redisUrl, maxRetriesPerRequest: null as null };

export const visionQueue = new Queue('vision', { connection });
export const calcQueue = new Queue('calc', { connection });
export const exportQueue = new Queue('export', { connection });

export type VisionJobData = { jobId: string; fileId: string; projectId: string };
export type CalcJobData = { jobId: string; projectId: string; engineeringCode?: string };
export type ExportJobData = {
  jobId: string;
  projectId: string;
  format: 'pdf' | 'excel' | 'csv';
  lang?: 'he' | 'en';
};

const visionJobOpts = {
  // Claude JSON repair is handled inside analyzePlan; keep 2 for transient API blips
  attempts: 2,
  backoff: { type: 'exponential' as const, delay: 8_000 },
  removeOnComplete: 200,
  removeOnFail: 100,
};

const fastJobOpts = {
  attempts: 2,
  backoff: { type: 'exponential' as const, delay: 500 },
  removeOnComplete: 200,
  removeOnFail: 100,
};

export async function enqueueVisionJob(data: VisionJobData, priority = 1) {
  return visionQueue.add('process', data, { ...visionJobOpts, priority });
}

export async function enqueueCalcJob(data: CalcJobData) {
  return calcQueue.add('process', data, fastJobOpts);
}

export async function enqueueExportJob(data: ExportJobData) {
  return exportQueue.add('process', data, fastJobOpts);
}

const workerConcurrency: Record<string, number> = {
  // Slightly lower default so 10 Opus jobs don't thrash Claude rate limits
  vision: parseInt(process.env.VISION_WORKER_CONCURRENCY ?? '3', 10),
  calc: parseInt(process.env.CALC_WORKER_CONCURRENCY ?? '2', 10),
  export: parseInt(process.env.EXPORT_WORKER_CONCURRENCY ?? '2', 10),
};

export function createWorker<T>(
  queueName: string,
  processor: (job: Job<T>) => Promise<void>,
  extra?: Partial<WorkerOptions>
): Worker<T> {
  return new Worker<T>(queueName, processor, {
    connection,
    concurrency: workerConcurrency[queueName] ?? 2,
    // Vision/calc can run several minutes per file — keep lock alive
    lockDuration: queueName === 'vision' ? 600_000 : 180_000,
    stalledInterval: 30_000,
    maxStalledCount: 1,
    ...extra,
  });
}

export { connection as redisConnection };
