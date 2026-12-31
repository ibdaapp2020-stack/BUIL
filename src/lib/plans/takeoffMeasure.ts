import type { Room } from "@/types/domain";
import { extractBbox, sceneRect } from "@/utils/floor-plan";

export function metersPerCanvasUnit(rooms: Room[]): number {
  const scales: number[] = [];
  for (const room of rooms) {
    const bbox = extractBbox(room);
    if (!bbox) continue;
    const scene = sceneRect({ left: bbox[0] ?? 0, top: bbox[1] ?? 0, right: bbox[2] ?? 0, bottom: bbox[3] ?? 0 });
    const widthPx = Math.max(scene.right - scene.left, 1);
    const heightPx = Math.max(scene.bottom - scene.top, 1);
    const lengthM = Number(room.dimensions?.length_m);
    const widthM = Number(room.dimensions?.width_m);
    if (Number.isFinite(lengthM) && lengthM > 0) {
      scales.push(Math.max(lengthM, widthM || 0) / Math.max(widthPx, heightPx));
    } else if (room.areaM2 > 0) {
      scales.push(Math.sqrt(room.areaM2 / (widthPx * heightPx)));
    }
  }
  if (scales.length === 0) return 0.02;
  const sorted = [...scales].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0.02;
}

export function canvasDistanceM(
  a: { x: number; y: number },
  b: { x: number; y: number },
  metersPerUnit: number,
): number {
  return Math.hypot(b.x - a.x, b.y - a.y) * metersPerUnit;
}

export function calibratedScale(pixelDistance: number, realMeters: number, fallback: number): number {
  if (!(pixelDistance > 0) || !(realMeters > 0)) return fallback;
  return realMeters / pixelDistance;
}

export function withWaste(areaM2: number, wastePct: number): number {
  return Math.round(areaM2 * (1 + wastePct / 100) * 100) / 100;
}
