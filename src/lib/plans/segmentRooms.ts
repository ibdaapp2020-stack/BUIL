import sharp from "sharp";
import type { DetectedRoomBox } from "./types";

interface Raster {
  width: number;
  height: number;
  data: Uint8Array;
  channels: number;
}

async function loadRaster(png: Buffer): Promise<Raster> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data, channels: info.channels };
}

function isRedInk(r: number, g: number, b: number): boolean {
  return r > 120 && r > g + 30 && r > b + 30;
}

function isWall(raster: Raster, index: number): boolean {
  const r = raster.data[index * raster.channels] ?? 0;
  const g = raster.data[index * raster.channels + 1] ?? 0;
  const b = raster.data[index * raster.channels + 2] ?? 0;
  if (isRedInk(r, g, b)) return false;
  const avg = (r + g + b) / 3;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return avg < 95 || (sat > 35 && avg < 215);
}

function thickWalls(ink: Uint8Array, w: number, h: number): Uint8Array {
  const wall = new Uint8Array(w * h);
  for (let y = 2; y < h - 2; y += 1) {
    for (let x = 2; x < w - 2; x += 1) {
      if (!ink[y * w + x]) continue;
      let neighbors = 0;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) neighbors += ink[(y + dy) * w + (x + dx)] ?? 0;
      }
      if (neighbors >= 8) wall[y * w + x] = 1;
    }
  }
  return wall;
}

function bboxOf(mask: Uint8Array, w: number, h: number, inset = 0): DetectedRoomBox | null {
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let count = 0;
  const x0 = Math.floor(w * inset);
  const y0 = Math.floor(h * inset);
  const x1 = Math.ceil(w * (1 - inset));
  const y1 = Math.ceil(h * (1 - inset));
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (!mask[y * w + x]) continue;
      count += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return count > 0 ? { minX, minY, maxX, maxY, pixelCount: count } : null;
}

function closeDisk(src: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return new Uint8Array(src);
  const out = new Uint8Array(src);
  const r2 = radius * radius;
  for (let y = radius; y < h - radius; y += 1) {
    for (let x = radius; x < w - radius; x += 1) {
      if (!src[y * w + x]) continue;
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (dx * dx + dy * dy <= r2) out[(y + dy) * w + (x + dx)] = 1;
        }
      }
    }
  }
  return out;
}

function closeAxis(src: Uint8Array, w: number, h: number, radius: number, axis: "h" | "v"): Uint8Array {
  if (radius <= 0) return new Uint8Array(src);
  const out = new Uint8Array(src);
  if (axis === "h") {
    for (let y = 0; y < h; y += 1) {
      for (let x = radius; x < w - radius; x += 1) {
        if (!src[y * w + x]) continue;
        for (let dx = -radius; dx <= radius; dx += 1) out[y * w + (x + dx)] = 1;
      }
    }
  } else {
    for (let y = radius; y < h - radius; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!src[y * w + x]) continue;
        for (let dy = -radius; dy <= radius; dy += 1) out[(y + dy) * w + x] = 1;
      }
    }
  }
  return out;
}

function floodExterior(closed: Uint8Array, w: number, h: number): Uint8Array {
  const exterior = new Uint8Array(w * h);
  const qx = new Int32Array(w * h);
  const qy = new Int32Array(w * h);
  let qt = 0;
  const pushExterior = (x: number, y: number) => {
    const id = y * w + x;
    if (exterior[id] || closed[id]) return;
    exterior[id] = 1;
    qx[qt] = x;
    qy[qt] = y;
    qt += 1;
  };
  for (let x = 0; x < w; x += 1) {
    pushExterior(x, 0);
    pushExterior(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    pushExterior(0, y);
    pushExterior(w - 1, y);
  }
  for (let qh = 0; qh < qt; qh += 1) {
    const x = qx[qh] ?? 0;
    const y = qy[qh] ?? 0;
    if (x > 0) pushExterior(x - 1, y);
    if (x < w - 1) pushExterior(x + 1, y);
    if (y > 0) pushExterior(x, y - 1);
    if (y < h - 1) pushExterior(x, y + 1);
  }
  return exterior;
}

function collectRooms(closed: Uint8Array, exterior: Uint8Array, w: number, h: number): DetectedRoomBox[] {
  const seen = new Uint8Array(w * h);
  const qx = new Int32Array(w * h);
  const qy = new Int32Array(w * h);
  const rooms: DetectedRoomBox[] = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const start = y * w + x;
      if (seen[start] || closed[start] || exterior[start]) continue;
      let qh = 0;
      let qLen = 0;
      qx[qLen] = x;
      qy[qLen] = y;
      qLen += 1;
      seen[start] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;
      while (qh < qLen) {
        const cx = qx[qh] ?? 0;
        const cy = qy[qh] ?? 0;
        qh += 1;
        count += 1;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        const neighbors: Array<[number, number]> = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const id = ny * w + nx;
          if (seen[id] || closed[id] || exterior[id]) continue;
          seen[id] = 1;
          qx[qLen] = nx;
          qy[qLen] = ny;
          qLen += 1;
        }
      }
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (count > 500 && bw > 20 && bh > 20 && count < w * h * 0.35) {
        rooms.push({ minX, minY, maxX, maxY, pixelCount: count });
      }
    }
  }
  return rooms;
}

export async function segmentRooms(
  png: Buffer,
  options: { closeRadius?: number; doorPx?: number } = {},
): Promise<{ rooms: DetectedRoomBox[]; building: DetectedRoomBox | null }> {
  const raster = await loadRaster(png);
  const { width: w, height: h } = raster;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) ink[i] = isWall(raster, i) ? 1 : 0;

  const wall = thickWalls(ink, w, h);
  const building = bboxOf(wall, w, h, 0.14);
  const hairline = closeDisk(wall, w, h, options.closeRadius ?? 4);
  const doorPx = options.doorPx ?? 0;
  const closedH = closeAxis(hairline, w, h, Math.round(doorPx / 2), "h");
  const closed = closeAxis(closedH, w, h, Math.round(doorPx / 2), "v");
  const exterior = floodExterior(closed, w, h);
  const rawRooms = collectRooms(closed, exterior, w, h);
  const rooms = dropContained(rawRooms);
  rooms.sort((a, b) => a.minY - b.minY || a.minX - b.minX);
  return { rooms, building };
}

function dropContained(rooms: DetectedRoomBox[]): DetectedRoomBox[] {
  return rooms.filter((room, index) => {
    const area = (room.maxX - room.minX + 1) * (room.maxY - room.minY + 1);
    return !rooms.some((other, otherIndex) => {
      if (otherIndex === index) return false;
      const otherArea = (other.maxX - other.minX + 1) * (other.maxY - other.minY + 1);
      if (otherArea <= area) return false;
      const ix = Math.max(0, Math.min(room.maxX, other.maxX) - Math.max(room.minX, other.minX) + 1);
      const iy = Math.max(0, Math.min(room.maxY, other.maxY) - Math.max(room.minY, other.minY) + 1);
      return ix * iy > area * 0.62;
    });
  });
}
