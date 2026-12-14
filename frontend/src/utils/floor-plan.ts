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

function fitLayouts(layouts: RoomLayout[]): void {
  if (layouts.length === 0) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const layout of layouts) {
    minX = Math.min(minX, layout.rect.left);
    minY = Math.min(minY, layout.rect.top);
    maxX = Math.max(maxX, layout.rect.right);
    maxY = Math.max(maxY, layout.rect.bottom);
  }
  const margin = 4;
  const contentW = maxX - minX;
  const contentH = maxY - minY;
  if (contentW <= 0 || contentH <= 0) return;
  const avail = 100 - margin * 2;
  const scale = Math.min(Math.max(Math.min(avail / contentW, avail / contentH), 0.35), 1);
  const offsetX = margin + (avail - contentW * scale) / 2 - minX * scale;
  const offsetY = margin + (avail - contentH * scale) / 2 - minY * scale;
  for (const layout of layouts) {
    layout.rect = {
      left: layout.rect.left * scale + offsetX,
      top: layout.rect.top * scale + offsetY,
      right: layout.rect.right * scale + offsetX,
      bottom: layout.rect.bottom * scale + offsetY,
    };
  }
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
  if (layouts.length < 2) return layouts;
  layouts.sort((a, b) => areaOf(b.rect) - areaOf(a.rect));
  const gap = 0.6;
  for (let pass = 0; pass < 120; pass += 1) {
    let moved = false;
    for (let i = 0; i < layouts.length; i += 1) {
      for (let j = i + 1; j < layouts.length; j += 1) {
        const anchor = layouts[i];
        const mover = layouts[j];
        if (!anchor || !mover) continue;
        if (isHallway(anchor.room) || isHallway(mover.room)) continue;
        const overlapW =
          Math.min(anchor.rect.right, mover.rect.right) - Math.max(anchor.rect.left, mover.rect.left);
        const overlapH =
          Math.min(anchor.rect.bottom, mover.rect.bottom) - Math.max(anchor.rect.top, mover.rect.top);
        if (overlapW <= 0 || overlapH <= 0) continue;
        moved = true;
        const anchorCx = (anchor.rect.left + anchor.rect.right) / 2;
        const anchorCy = (anchor.rect.top + anchor.rect.bottom) / 2;
        const moverCx = (mover.rect.left + mover.rect.right) / 2;
        const moverCy = (mover.rect.top + mover.rect.bottom) / 2;
        if (overlapW < overlapH) {
          const push = overlapW + gap;
          const dx = moverCx >= anchorCx ? push : -push;
          mover.rect = {
            ...mover.rect,
            left: mover.rect.left + dx,
            right: mover.rect.right + dx,
          };
        } else {
          const push = overlapH + gap;
          const dy = moverCy >= anchorCy ? push : -push;
          mover.rect = {
            ...mover.rect,
            top: mover.rect.top + dy,
            bottom: mover.rect.bottom + dy,
          };
        }
      }
    }
    if (!moved) break;
  }
  fitLayouts(layouts);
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
