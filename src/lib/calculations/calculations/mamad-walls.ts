export type PlanBox = [number, number, number, number];

const EDGE_GAP = 2.5;

export function bboxFromUnknown(value: unknown): PlanBox | null {
  if (!Array.isArray(value) || value.length < 4) return null;
  const box = value.slice(0, 4).map((item) => Number(item));
  if (box.some((item) => !Number.isFinite(item))) return null;
  const [x0, y0, x1, y1] = box as PlanBox;
  if (x1 - x0 < 0.4 || y1 - y0 < 0.4) return null;
  return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
}

export function roomPlanBox(room: { bbox?: unknown; dimensions?: unknown }): PlanBox | null {
  const direct = bboxFromUnknown(room.bbox);
  if (direct) return direct;
  if (!room.dimensions || typeof room.dimensions !== "object") return null;
  const dims = room.dimensions as Record<string, unknown>;
  const fromDims = bboxFromUnknown(dims.bbox);
  if (fromDims) return fromDims;
  const geometry = dims.geometry;
  if (geometry && typeof geometry === "object" && "bbox" in geometry) {
    return bboxFromUnknown((geometry as { bbox?: unknown }).bbox);
  }
  return null;
}

export function sharedEdgeLength(a: PlanBox, b: PlanBox, gap = EDGE_GAP): number {
  const vertical =
    Math.abs(a[2] - b[0]) <= gap || Math.abs(b[2] - a[0]) <= gap
      ? Math.min(a[3], b[3]) - Math.max(a[1], b[1])
      : 0;
  const horizontal =
    Math.abs(a[3] - b[1]) <= gap || Math.abs(b[3] - a[1]) <= gap
      ? Math.min(a[2], b[2]) - Math.max(a[0], b[0])
      : 0;
  return Math.max(0, vertical, horizontal);
}

export function boxPerimeter(box: PlanBox): number {
  return 2 * (box[2] - box[0] + (box[3] - box[1]));
}

/** Wall area of a neighboring room that belongs to a mamad concrete wall. */
export function mamadSharedWallAreaM2(
  wallAreaM2: number,
  roomBox: PlanBox | null,
  mamadBoxes: PlanBox[],
): number {
  if (!roomBox || wallAreaM2 <= 0 || mamadBoxes.length === 0) return 0;
  const perimeter = boxPerimeter(roomBox);
  if (perimeter <= 0) return 0;
  const shared = mamadBoxes.reduce((sum, mamad) => sum + sharedEdgeLength(roomBox, mamad), 0);
  if (shared <= 0) return 0;
  return Math.round(wallAreaM2 * Math.min(1, shared / perimeter) * 100) / 100;
}
