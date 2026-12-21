import { eq } from 'drizzle-orm';
import { db } from "@/lib/db";
import { jobs, projects } from "@/lib/db/schema";
import { runProjectCalculations } from "@/services/calculationService";
import type { CalcJobData } from "@/services/queueService";
import type { Job } from 'bullmq';

export async function processCalcJob(job: Job<CalcJobData>): Promise<void> {
  await runCalcJobById(job.data.jobId, job.data.projectId, job.data.engineeringCode);
  await job.updateProgress(100);
}

export async function runCalcJobById(jobId: string, projectId: string, engineeringCode?: string): Promise<void> {
  await db.update(jobs).set({ status: 'processing', progress: 20 }).where(eq(jobs.id, jobId));

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const code = engineeringCode ?? project?.engineeringCode ?? 'SI';

  await runProjectCalculations(projectId, code);

  await db
    .update(jobs)
    .set({
      status: 'done',
      progress: 100,
      resultPath: `/api/projects/${projectId}/boq`,
    })
    .where(eq(jobs.id, jobId));
}
