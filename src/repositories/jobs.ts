import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { jobs } from "@/lib/db/schema";

export async function findJob(jobId: string) {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  return job ?? null;
}

export async function findJobs(ids: string[]) {
  return db.select().from(jobs).where(inArray(jobs.id, ids));
}

export async function insertJob(values: typeof jobs.$inferInsert) {
  const [job] = await db.insert(jobs).values(values).returning();
  return job;
}

export async function updateJob(jobId: string, values: Partial<typeof jobs.$inferInsert>) {
  await db.update(jobs).set(values).where(eq(jobs.id, jobId));
}
