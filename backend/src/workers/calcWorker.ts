import { eq } from 'drizzle-orm';
import { db } from '../db';
import { jobs, projects } from '../db/schema';
import { runProjectCalculations } from '../services/calculationService';
import type { CalcJobData } from '../services/queueService';
import type { Job } from 'bullmq';

export async function processCalcJob(job: Job<CalcJobData>): Promise<void> {
  const { jobId, projectId, engineeringCode } = job.data;

  await db.update(jobs).set({ status: 'processing', progress: 20 }).where(eq(jobs.id, jobId));

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const code = engineeringCode ?? project?.engineeringCode ?? 'SI';

  const result = await runProjectCalculations(projectId, code);

  await db
    .update(jobs)
    .set({
      status: 'done',
      progress: 100,
      resultPath: `/api/projects/${projectId}/boq`,
    })
    .where(eq(jobs.id, jobId));

  await job.updateProgress(100);
  return void result;
}
