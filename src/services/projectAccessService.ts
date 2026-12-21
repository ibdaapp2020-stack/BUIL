import { and, eq, isNull } from 'drizzle-orm';
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";

export type OwnedProject = typeof projects.$inferSelect;

/** Active (non-deleted) project owned by the user. */
export async function getOwnedActiveProject(
  userId: string,
  projectId: string
): Promise<OwnedProject | null> {
  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt))
    )
    .limit(1);
  return project ?? null;
}

/** Soft-delete a project — only the owner can delete their own project. */
export async function softDeleteOwnedProject(
  userId: string,
  projectId: string
): Promise<OwnedProject | null> {
  const existing = await getOwnedActiveProject(userId, projectId);
  if (!existing) return null;

  const now = new Date();
  const [updated] = await db
    .update(projects)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId), isNull(projects.deletedAt)))
    .returning();

  return updated ?? null;
}
