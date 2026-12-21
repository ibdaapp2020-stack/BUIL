import { Worker } from 'bullmq';
import { config } from "@/lib/config";
import { createWorker } from './queueService';
import { processVisionJob } from "@/workers/visionWorker";
import { processCalcJob } from "@/workers/calcWorker";
import { processExportJob } from "@/workers/exportWorker";

let started = false;
const workers: Worker[] = [];

/** Start BullMQ workers in-process (dev default — queue only, NO caching). */
export function startWorkers(): void {
  if (started) return;
  started = true;

  workers.push(createWorker('vision', processVisionJob));
  workers.push(createWorker('calc', processCalcJob));
  workers.push(createWorker('export', processExportJob));

  const visionConcurrency = parseInt(process.env.VISION_WORKER_CONCURRENCY ?? '4', 10);

  for (const w of workers) {
    w.on('failed', (job, err) => {
      console.error(`[worker] Job ${job?.id} failed:`, err.message);
    });
    w.on('completed', (job) => {
      console.log(`[worker] Job ${job?.id} completed (${job?.queueName})`);
    });
  }

  console.log(`[worker] Listening on Redis ${config.redisUrl} (vision×${visionConcurrency})`);
}

export async function stopWorkers(): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
  started = false;
}
