import { eq, inArray } from 'drizzle-orm';
import { db } from "@/lib/db";
import { elements, corrections, rooms } from "@/lib/db/schema";
import { confidenceToStatus } from "@/utils/helpers";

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
  return updateRoomRecord(roomId, { name });
}

export async function updateRoomRecord(
  roomId: string,
  input: {
    name?: string;
    areaM2?: number;
    wallAreaM2?: number;
    ceilingAreaM2?: number;
    openingsAreaM2?: number;
    doorCount?: number;
    windowCount?: number;
    floorNo?: number;
    isBathroom?: boolean;
    isExternal?: boolean;
    isMamad?: boolean;
    isKitchen?: boolean;
    isStorage?: boolean;
    isHall?: boolean;
  },
) {
  const [current] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
  if (!current) return undefined;
  const dimensions = {
    ...((current.dimensions ?? {}) as Record<string, unknown>),
  };
  if (input.wallAreaM2 !== undefined) dimensions.wall_area_m2 = input.wallAreaM2;
  if (input.ceilingAreaM2 !== undefined) dimensions.ceiling_area_m2 = input.ceilingAreaM2;
  if (input.openingsAreaM2 !== undefined) dimensions.openings_area_m2 = input.openingsAreaM2;
  if (input.doorCount !== undefined) dimensions.door_count = input.doorCount;
  if (input.windowCount !== undefined) dimensions.window_count = input.windowCount;
  if (input.isBathroom !== undefined) dimensions.is_bathroom = input.isBathroom;
  if (input.isExternal !== undefined) dimensions.is_external = input.isExternal;
  if (input.isMamad !== undefined) dimensions.is_mamad = input.isMamad;
  if (input.isKitchen !== undefined) dimensions.is_kitchen = input.isKitchen;
  if (input.isStorage !== undefined) dimensions.is_storage = input.isStorage;
  if (input.isHall !== undefined) dimensions.is_hall = input.isHall;
  const [room] = await db
    .update(rooms)
    .set({
      name: input.name !== undefined ? input.name.trim().slice(0, 255) : current.name,
      areaM2: input.areaM2 !== undefined ? String(input.areaM2) : current.areaM2,
      floorNo: input.floorNo ?? current.floorNo,
      dimensions,
    })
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

  const newStatus = 'confirm';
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
