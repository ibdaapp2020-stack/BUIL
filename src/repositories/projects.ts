import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { files, plans, projects } from "@/lib/db/schema";

export async function insertProject(values: {
  userId: string;
  title: string;
  address?: string;
  language: string;
}) {
  const [project] = await db.insert(projects).values(values).returning();
  return project;
}

export async function listActiveProjects(userId: string) {
  return db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, userId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt));
}

export async function listProjectFiles(projectId: string) {
  return db.select().from(files).where(eq(files.projectId, projectId));
}

export async function listProjectPlans(projectId: string) {
  return db.select().from(plans).where(eq(plans.projectId, projectId));
}

export async function updateActiveProject(
  id: string,
  values: { title: string; address?: string | null; updatedAt: Date },
) {
  const [project] = await db
    .update(projects)
    .set(values)
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .returning();
  return project ?? null;
}

export async function findProjectFile(projectId: string, fileId: string) {
  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.projectId, projectId)))
    .limit(1);
  return file ?? null;
}

export async function insertProjectFile(values: typeof files.$inferInsert) {
  const [file] = await db.insert(files).values(values).returning();
  return file;
}
