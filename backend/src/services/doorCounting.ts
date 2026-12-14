/**
 * Door counting helpers — vision often double-counts swings / openings.
 */

export type DoorLike = {
  type: string;
  confidenceScore?: number;
  geometry?: unknown;
  dimensions?: unknown;
  roomName?: string | null;
  roomId?: string | null;
};

function bboxOf(el: DoorLike): number[] | null {
  const g = (el.geometry ?? {}) as Record<string, unknown>;
  const b = g.bbox;
  if (Array.isArray(b) && b.length >= 4) {
    return b.slice(0, 4).map((n) => Number(n));
  }
  return null;
}

function center(b: number[]): [number, number] {
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
}

function iou(a: number[], b: number[]): number {
  const x1 = Math.max(a[0], b[0]);
  const y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[2], b[2]);
  const y2 = Math.min(a[3], b[3]);
  const w = Math.max(0, x2 - x1);
  const h = Math.max(0, y2 - y1);
  const inter = w * h;
  if (inter <= 0) return 0;
  const areaA = Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
  const areaB = Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const union = areaA + areaB - inter;
  return union > 0 ? inter / union : 0;
}

function dist(a: [number, number], b: [number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Drop near-duplicate door detections (same swing drawn twice, overlapping symbols).
 * Keeps the higher-confidence instance.
 */
export function dedupeDoors<T extends DoorLike>(doors: T[]): T[] {
  if (doors.length <= 1) return doors;

  const sorted = [...doors].sort(
    (a, b) => (b.confidenceScore ?? 0) - (a.confidenceScore ?? 0)
  );
  const kept: T[] = [];

  for (const door of sorted) {
    const box = bboxOf(door);
    const c = box ? center(box) : null;
    const duplicate = kept.some((k) => {
      const kb = bboxOf(k);
      if (box && kb) {
        if (iou(box, kb) >= 0.35) return true;
        if (dist(center(box), center(kb)) < 3.5) return true; // ~3.5% of plan
      }
      // Same room + nearly identical size with no geometry → likely dup
      if (!box && !kb) {
        const sameRoom =
          (door.roomId && door.roomId === k.roomId) ||
          (door.roomName && door.roomName === k.roomName);
        return Boolean(sameRoom);
      }
      return false;
    });
    if (!duplicate) kept.push(door);
  }

  return kept;
}

/** How many interior doors we typically expect from room list. */
export function expectedDoorCount(rooms: Array<{ name: string; isHall?: boolean; isExternal?: boolean; isStorage?: boolean }>): number {
  let n = 0;
  for (const r of rooms) {
    if (r.isExternal || r.isStorage) continue;
    if (r.isHall) {
      // halls may have 0–2 doors; don't invent
      continue;
    }
    n += 1; // one door into each livable / wet room
  }
  return n;
}

export type DoorCountDecision = {
  count: number;
  source: 'vision' | 'estimated' | 'reconciled';
  rawVisionCount: number;
  dedupedVisionCount: number;
  expectedCount: number;
  notes: string[];
};

/**
 * Reconcile vision door count with room-based expectation.
 * Avoids wild over/under-counts from AI while preferring real detections when plausible.
 */
export function reconcileDoorCount(
  visionDoors: DoorLike[],
  rooms: Array<{ name: string; isHall?: boolean; isExternal?: boolean; isStorage?: boolean }>
): DoorCountDecision {
  const rawVisionCount = visionDoors.filter((d) => d.type === 'door').length;
  const deduped = dedupeDoors(visionDoors.filter((d) => d.type === 'door'));
  const dedupedVisionCount = deduped.length;
  const expectedCount = expectedDoorCount(rooms);
  const notes: string[] = [];

  if (dedupedVisionCount < rawVisionCount) {
    notes.push(`deduped_${rawVisionCount - dedupedVisionCount}`);
  }

  // No detections → estimate from rooms (not halls)
  if (dedupedVisionCount === 0) {
    return {
      count: expectedCount,
      source: 'estimated',
      rawVisionCount,
      dedupedVisionCount,
      expectedCount,
      notes: [...notes, 'no_vision_doors'],
    };
  }

  // Vision plausible vs expected (±50% or within 2)
  if (expectedCount === 0) {
    return {
      count: dedupedVisionCount,
      source: 'vision',
      rawVisionCount,
      dedupedVisionCount,
      expectedCount,
      notes,
    };
  }

  const ratio = dedupedVisionCount / expectedCount;
  if (ratio >= 0.55 && ratio <= 1.6) {
    return {
      count: dedupedVisionCount,
      source: 'vision',
      rawVisionCount,
      dedupedVisionCount,
      expectedCount,
      notes,
    };
  }

  // Wild over-count (AI counting openings / double swings) → pull down toward expected
  if (ratio > 1.6) {
    const capped = Math.min(
      dedupedVisionCount,
      Math.max(expectedCount, Math.round(expectedCount * 1.2))
    );
    notes.push('overcount_reconciled');
    return {
      count: capped,
      source: 'reconciled',
      rawVisionCount,
      dedupedVisionCount,
      expectedCount,
      notes,
    };
  }

  // Under-count → keep vision; slightly bump only if far below (~half expected)
  notes.push('undercount');
  const bumped =
    ratio < 0.45
      ? Math.max(dedupedVisionCount, Math.round(expectedCount * 0.7))
      : dedupedVisionCount;
  return {
    count: bumped,
    source: 'reconciled',
    rawVisionCount,
    dedupedVisionCount,
    expectedCount,
    notes,
  };
}

/** Cap absurd per-room door counts (AI sometimes dumps many on one room). */
export function clampRoomDoorCount(count: number, roomAreaM2: number, isHall: boolean): number {
  if (count <= 0) return 0;
  if (isHall) return Math.min(count, 4);
  if (roomAreaM2 < 4) return Math.min(count, 1);
  if (roomAreaM2 < 12) return Math.min(count, 2);
  return Math.min(count, 3);
}
