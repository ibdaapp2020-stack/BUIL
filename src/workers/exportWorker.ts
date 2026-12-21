import { eq } from 'drizzle-orm';
import { db } from "@/lib/db";
import { jobs } from "@/lib/db/schema";
import { generatePdf, generateExcel, generateCsv } from "@/services/reportingService";
import type { ExportJobData } from "@/services/queueService";
import type { Job } from 'bullmq';

export async function processExportJob(job: Job<ExportJobData>): Promise<void> {
  await runExportJobById(job.data);
  await job.updateProgress(100);
}

export async function runExportJobById(data: ExportJobData): Promise<void> {
  const { jobId, projectId, format, lang = 'he' } = data;

  await db.update(jobs).set({ status: 'processing', progress: 30 }).where(eq(jobs.id, jobId));

  let resultPath: string;
  if (format === 'pdf') {
    resultPath = await generatePdf(projectId, lang);
  } else if (format === 'excel') {
    resultPath = await generateExcel(projectId, lang);
  } else {
    resultPath = await generateCsv(projectId, lang);
  }

  await db.update(jobs).set({ status: 'done', progress: 100, resultPath }).where(eq(jobs.id, jobId));
}
