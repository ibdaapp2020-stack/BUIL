import type { Room } from "@/types/domain";

export const CANVAS_SIZE = 1000;

export interface NormRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface RoomLayout {
  room: Room;
  rect: NormRect;
}

export function normalizeBbox(raw: number[]): number[] | null {
  if (raw.length < 4) return null;
  let x1 = raw[0] ?? 0;
  let y1 = raw[1] ?? 0;
  let x2 = raw[2] ?? 0;
  let y2 = raw[3] ?? 0;
  if ([x1, y1, x2, y2].every((value) => value >= 0 && value <= 1.5)) {
    x1 *= 100;
    y1 *= 100;
    x2 *= 100;
    y2 *= 100;
  }
  if (x1 > x2) [x1, x2] = [x2, x1];
  if (y1 > y2) [y1, y2] = [y2, y1];
  const clamp = (value: number) => Math.min(100, Math.max(0, value));
  return [clamp(x1), clamp(y1), clamp(x2), clamp(y2)];
}

export function extractBbox(room: Room): number[] | null {
  let raw: unknown = room.bbox;
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "bbox" in raw) {
    raw = (raw as { bbox?: unknown }).bbox;
  }
  if (!Array.isArray(raw) || raw.length < 4) {
    const dims = room.dimensions;
    const geometry = dims?.geometry;
    if (geometry && typeof geometry === "object" && "bbox" in geometry) {
      raw = (geometry as { bbox?: unknown }).bbox;
    }
  }
  if (!Array.isArray(raw) || raw.length < 4) return null;
  return normalizeBbox(raw.map((value) => Number(value)));
}

export function roomTypeOf(room: Room): string | null {
  const fromDims = room.dimensions?.room_type;
  if (typeof fromDims === "string" && fromDims.length > 0) return fromDims;
  return null;
}

export function isHallway(room: Room): boolean {
  if (room.isHall || roomTypeOf(room) === "hall") return true;
  const name = room.name;
  return name.includes("מעבר") || name.includes("מסדרון") || name.toLowerCase().includes("hall");
}

function areaOf(rect: NormRect): number {
  return Math.max(0, rect.right - rect.left) * Math.max(0, rect.bottom - rect.top);
}

export function layoutRooms(rooms: Room[]): RoomLayout[] {
  const layouts: RoomLayout[] = [];
  for (const room of rooms) {
    const bbox = extractBbox(room);
    if (!bbox) continue;
    layouts.push({
      room,
      rect: { left: bbox[0] ?? 0, top: bbox[1] ?? 0, right: bbox[2] ?? 0, bottom: bbox[3] ?? 0 },
    });
  }
  return [...layouts].sort((a, b) => areaOf(a.rect) - areaOf(b.rect));
}

export function sceneRect(rect: NormRect): NormRect {
  return {
    left: (rect.left / 100) * CANVAS_SIZE,
    top: (rect.top / 100) * CANVAS_SIZE,
    right: (rect.right / 100) * CANVAS_SIZE,
    bottom: (rect.bottom / 100) * CANVAS_SIZE,
  };
}

export function contentBounds(layouts: RoomLayout[], pad = 32): NormRect | null {
  if (layouts.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const layout of layouts) {
    const rect = sceneRect(layout.rect);
    minX = Math.min(minX, rect.left);
    minY = Math.min(minY, rect.top);
    maxX = Math.max(maxX, rect.right);
    maxY = Math.max(maxY, rect.bottom);
  }
  return { left: minX - pad, top: minY - pad, right: maxX + pad, bottom: maxY + pad };
}
