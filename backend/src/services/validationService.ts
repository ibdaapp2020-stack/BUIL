import { eq, inArray } from 'drizzle-orm';
import { db } from '../db';
import { elements, corrections, rooms } from '../db/schema';
import { confidenceToStatus } from '../utils/helpers';

export async function listPlanElements(planId: string) {
  const rows = await db.select().from(elements).where(eq(elements.planId, planId));
  return rows.map((el) => ({
    ...el,
    validationStatus: el.status,
    highlightColor:
      el.confidenceScore >= 90 ? 'green' : el.confidenceScore >= 70 ? 'yellow' : 'red',
  }));
}

export async function listPlanRooms(planId: string) {
  return db.select().from(rooms).where(eq(rooms.planId, planId));
}

export async function updateRoomName(roomId: string, name: string) {
  const [room] = await db
    .update(rooms)
    .set({ name: name.trim().slice(0, 255) })
    .where(eq(rooms.id, roomId))
    .returning();
  return room;
}

export async function confirmElement(
  elementId: string,
  userId: string,
  action: 'accept' | 'edit',
  correctedDimensions?: Record<string, unknown>
) {
  const [el] = await db.select().from(elements).where(eq(elements.id, elementId)).limit(1);
  if (!el) throw new Error('Element not found');

  const newStatus = action === 'accept' ? 'auto' : 'auto';
  const dims = correctedDimensions ?? el.dimensions;

  await db
    .update(elements)
    .set({
      status: newStatus,
      dimensions: dims,
      correctedBy: userId,
    })
    .where(eq(elements.id, elementId));

  await db.insert(corrections).values({
    elementId,
    userId,
    originalDimensions: el.dimensions,
    correctedDimensions: dims ?? {},
    action,
  });

  return { id: elementId, status: newStatus };
}

export async function batchConfirmElements(elementIds: string[], userId: string) {
  const rows = await db.select().from(elements).where(inArray(elements.id, elementIds));
  const confirmable = rows.filter((r) => r.confidenceScore >= 70 && r.confidenceScore < 90);

  for (const el of confirmable) {
    await confirmElement(el.id, userId, 'accept');
  }

  return { confirmed: confirmable.length };
}

export function deriveStatusFromScore(score: number): 'auto' | 'confirm' | 'manual' {
  return confidenceToStatus(score);
}
