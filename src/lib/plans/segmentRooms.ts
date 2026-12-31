import sharp from "sharp";
import type { DetectedRoomBox } from "./types";

interface Raster {
  width: number;
  height: number;
  data: Uint8Array;
  channels: number;
}

export interface RoomSeed {
  x: number;
  y: number;
  key: string;
}

interface RoomRegion extends DetectedRoomBox {
  pixels: number[];
}

async function loadRaster(png: Buffer): Promise<Raster> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data, channels: info.channels };
}

function isRedInk(r: number, g: number, b: number): boolean {
  return r > 120 && r > g + 30 && r > b + 30;
}

function isBlueWindow(r: number, g: number, b: number): boolean {
  return b > 140 && b > r + 40 && b > g + 20;
}

function isWall(raster: Raster, index: number): boolean {
  const r = raster.data[index * raster.channels] ?? 0;
  const g = raster.data[index * raster.channels + 1] ?? 0;
  const b = raster.data[index * raster.channels + 2] ?? 0;
  if (isRedInk(r, g, b)) return false;
  if (isBlueWindow(r, g, b)) return true;
  const avg = (r + g + b) / 3;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return avg < 95 || (sat > 35 && avg < 215);
}

function keepRuns(ink: Uint8Array, w: number, h: number, minRun: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    let x = 0;
    while (x < w) {
      if (!ink[y * w + x]) {
        x += 1;
        continue;
      }
      let x2 = x;
      while (x2 < w && ink[y * w + x2]) x2 += 1;
      if (x2 - x >= minRun) {
        for (let i = x; i < x2; i += 1) out[y * w + i] = 1;
      }
      x = x2;
    }
  }
  for (let x = 0; x < w; x += 1) {
    let y = 0;
    while (y < h) {
      if (!ink[y * w + x]) {
        y += 1;
        continue;
      }
      let y2 = y;
      while (y2 < h && ink[y2 * w + x]) y2 += 1;
      if (y2 - y >= minRun) {
        for (let i = y; i < y2; i += 1) out[i * w + x] = 1;
      }
      y = y2;
    }
  }
  return out;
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

function dilateBox(src: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return new Uint8Array(src);
  const out = new Uint8Array(src);
  for (let y = radius; y < h - radius; y += 1) {
    for (let x = radius; x < w - radius; x += 1) {
      if (!src[y * w + x]) continue;
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) out[(y + dy) * w + (x + dx)] = 1;
      }
    }
  }
  return out;
}

function closeLine(src: Uint8Array, w: number, h: number, radius: number, axis: "h" | "v"): Uint8Array {
  if (radius <= 0) return new Uint8Array(src);
  const dil = new Uint8Array(src);
  if (axis === "h") {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!src[y * w + x]) continue;
        for (let dx = -radius; dx <= radius; dx += 1) {
          const nx = x + dx;
          if (nx >= 0 && nx < w) dil[y * w + nx] = 1;
        }
      }
    }
    const ero = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = radius; x < w - radius; x += 1) {
        let ok = 1;
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (!dil[y * w + (x + dx)]) {
            ok = 0;
            break;
          }
        }
        ero[y * w + x] = ok;
      }
    }
    return ero;
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!src[y * w + x]) continue;
      for (let dy = -radius; dy <= radius; dy += 1) {
        const ny = y + dy;
        if (ny >= 0 && ny < h) dil[ny * w + x] = 1;
      }
    }
  }
  const ero = new Uint8Array(w * h);
  for (let y = radius; y < h - radius; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let ok = 1;
      for (let dy = -radius; dy <= radius; dy += 1) {
        if (!dil[(y + dy) * w + x]) {
          ok = 0;
          break;
        }
      }
      ero[y * w + x] = ok;
    }
  }
  return ero;
}

function envelopeOf(wall: Uint8Array, w: number, h: number): { mask: Uint8Array; box: DetectedRoomBox | null } {
  const box = bboxOf(wall, w, h, 0.1);
  const mask = new Uint8Array(w * h);
  if (!box) return { mask, box };
  const pad = 14;
  const minX = Math.max(0, box.minX - pad);
  const minY = Math.max(0, box.minY - pad);
  const maxX = Math.min(w - 1, box.maxX + pad);
  const maxY = Math.min(h - 1, box.maxY + pad);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) mask[y * w + x] = 1;
  }
  return { mask, box: { minX, minY, maxX, maxY, pixelCount: (maxX - minX + 1) * (maxY - minY + 1) } };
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

function regionFromPixels(pixels: number[], w: number): DetectedRoomBox {
  let minX = w;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = 0;
  let maxY = 0;
  for (const id of pixels) {
    const x = id % w;
    const y = Math.floor(id / w);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, pixelCount: pixels.length };
}

function collectRooms(closed: Uint8Array, exterior: Uint8Array, envelope: Uint8Array, w: number, h: number): RoomRegion[] {
  const seen = new Uint8Array(w * h);
  const qx = new Int32Array(w * h);
  const qy = new Int32Array(w * h);
  const rooms: RoomRegion[] = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const start = y * w + x;
      if (seen[start] || closed[start] || exterior[start] || !envelope[start]) continue;
      let qh = 0;
      let qLen = 0;
      qx[qLen] = x;
      qy[qLen] = y;
      qLen += 1;
      seen[start] = 1;
      const pixels: number[] = [];
      while (qh < qLen) {
        const cx = qx[qh] ?? 0;
        const cy = qy[qh] ?? 0;
        qh += 1;
        pixels.push(cy * w + cx);
        const neighbors: Array<[number, number]> = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const id = ny * w + nx;
          if (seen[id] || closed[id] || exterior[id] || !envelope[id]) continue;
          seen[id] = 1;
          qx[qLen] = nx;
          qy[qLen] = ny;
          qLen += 1;
        }
      }
      const box = regionFromPixels(pixels, w);
      const bw = box.maxX - box.minX + 1;
      const bh = box.maxY - box.minY + 1;
      if (box.pixelCount > 700 && bw > 22 && bh > 22 && box.pixelCount < w * h * 0.28) {
        rooms.push({ ...box, pixels });
      }
    }
  }
  return rooms;
}

function seedKeyDistance(a: RoomSeed, b: RoomSeed): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function splitBySeeds(rooms: RoomRegion[], seeds: RoomSeed[], w: number, minSep: number): RoomRegion[] {
  if (seeds.length === 0) return rooms;
  const next: RoomRegion[] = [];
  for (const room of rooms) {
    const inside = seeds.filter((seed) => seed.x >= room.minX && seed.x <= room.maxX && seed.y >= room.minY && seed.y <= room.maxY);
    const unique: RoomSeed[] = [];
    for (const seed of inside) {
      if (unique.some((other) => seedKeyDistance(other, seed) < minSep)) continue;
      unique.push(seed);
    }
    if (unique.length < 2) {
      next.push(room);
      continue;
    }
    const farEnough = unique.some((seed, index) => unique.slice(index + 1).some((other) => seedKeyDistance(seed, other) >= minSep));
    if (!farEnough) {
      next.push(room);
      continue;
    }
    const buckets = unique.map(() => [] as number[]);
    for (const id of room.pixels) {
      const x = id % w;
      const y = Math.floor(id / w);
      let best = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < unique.length; i += 1) {
        const seed = unique[i]!;
        const dist = Math.hypot(seed.x - x, seed.y - y);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      buckets[best]!.push(id);
    }
    for (const pixels of buckets) {
      if (pixels.length < 700) continue;
      next.push({ ...regionFromPixels(pixels, w), pixels });
    }
  }
  return next;
}

function growNearSeed(
  seed: RoomSeed,
  closed: Uint8Array,
  envelope: Uint8Array,
  claimed: Uint8Array,
  w: number,
  h: number,
  radius: number,
): RoomRegion | null {
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 1 || sy < 1 || sx >= w - 1 || sy >= h - 1) return null;
  const start = sy * w + sx;
  if (closed[start] || !envelope[start] || claimed[start]) return null;
  const seen = new Uint8Array(w * h);
  const qx = new Int32Array(w * h);
  const qy = new Int32Array(w * h);
  let qh = 0;
  let qLen = 0;
  qx[qLen] = sx;
  qy[qLen] = sy;
  qLen += 1;
  seen[start] = 1;
  const pixels: number[] = [];
  while (qh < qLen) {
    const cx = qx[qh] ?? 0;
    const cy = qy[qh] ?? 0;
    qh += 1;
    pixels.push(cy * w + cx);
    for (const [nx, ny] of [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ] as Array<[number, number]>) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (Math.hypot(nx - sx, ny - sy) > radius) continue;
      const id = ny * w + nx;
      if (seen[id] || closed[id] || !envelope[id] || claimed[id]) continue;
      seen[id] = 1;
      qx[qLen] = nx;
      qy[qLen] = ny;
      qLen += 1;
    }
  }
  if (pixels.length < 700) return null;
  return { ...regionFromPixels(pixels, w), pixels };
}

function growFromSeed(
  seed: RoomSeed,
  closed: Uint8Array,
  envelope: Uint8Array,
  claimed: Uint8Array,
  w: number,
  h: number,
): RoomRegion | null {
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 1 || sy < 1 || sx >= w - 1 || sy >= h - 1) return null;
  const start = sy * w + sx;
  if (closed[start] || !envelope[start] || claimed[start]) return null;
  const seen = new Uint8Array(w * h);
  const qx = new Int32Array(w * h);
  const qy = new Int32Array(w * h);
  let qh = 0;
  let qLen = 0;
  qx[qLen] = sx;
  qy[qLen] = sy;
  qLen += 1;
  seen[start] = 1;
  const pixels: number[] = [];
  while (qh < qLen) {
    const cx = qx[qh] ?? 0;
    const cy = qy[qh] ?? 0;
    qh += 1;
    pixels.push(cy * w + cx);
    for (const [nx, ny] of [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ] as Array<[number, number]>) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const id = ny * w + nx;
      if (seen[id] || closed[id] || !envelope[id] || claimed[id]) continue;
      seen[id] = 1;
      qx[qLen] = nx;
      qy[qLen] = ny;
      qLen += 1;
    }
  }
  if (pixels.length < 700 || pixels.length > w * h * 0.2) return null;
  return { ...regionFromPixels(pixels, w), pixels };
}

function wallCoverage(
  wall: Uint8Array,
  w: number,
  room: RoomRegion,
  axis: "v" | "h",
  at: number,
): number {
  let hits = 0;
  let total = 0;
  if (axis === "v") {
    for (let y = room.minY; y <= room.maxY; y += 1) {
      total += 1;
      if (wall[y * w + at] || wall[y * w + Math.max(room.minX, at - 1)] || wall[y * w + Math.min(room.maxX, at + 1)]) hits += 1;
    }
  } else {
    for (let x = room.minX; x <= room.maxX; x += 1) {
      total += 1;
      if (wall[at * w + x] || wall[Math.max(room.minY, at - 1) * w + x] || wall[Math.min(room.maxY, at + 1) * w + x]) hits += 1;
    }
  }
  return total > 0 ? hits / total : 0;
}

function lineThickness(wall: Uint8Array, w: number, h: number, room: RoomRegion, axis: "v" | "h", at: number): number {
  const samples: number[] = [];
  if (axis === "v") {
    for (let y = room.minY; y <= room.maxY; y += 3) {
      if (!wall[y * w + at] && !wall[y * w + Math.max(room.minX, at - 1)] && !wall[y * w + Math.min(room.maxX, at + 1)]) continue;
      let x0 = at;
      let x1 = at;
      while (x0 > room.minX && wall[y * w + (x0 - 1)]) x0 -= 1;
      while (x1 < room.maxX && wall[y * w + (x1 + 1)]) x1 += 1;
      samples.push(x1 - x0 + 1);
    }
  } else {
    for (let x = room.minX; x <= room.maxX; x += 3) {
      if (!wall[at * w + x] && !wall[Math.max(room.minY, at - 1) * w + x] && !wall[Math.min(room.maxY, at + 1) * w + x]) continue;
      let y0 = at;
      let y1 = at;
      while (y0 > room.minY && wall[(y0 - 1) * w + x]) y0 -= 1;
      while (y1 < room.maxY && wall[(y1 + 1) * w + x]) y1 += 1;
      samples.push(y1 - y0 + 1);
    }
  }
  if (samples.length === 0) return 0;
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)] ?? 0;
}

function splitByInternalWalls(rooms: RoomRegion[], wall: Uint8Array, w: number, h: number, minPixels: number): RoomRegion[] {
  const next: RoomRegion[] = [];
  for (const room of rooms) {
    const bw = room.maxX - room.minX + 1;
    const bh = room.maxY - room.minY + 1;
    if (room.pixelCount < minPixels * 8 || bw < 80 || bh < 80) {
      next.push(room);
      continue;
    }
    let bestV = { at: -1, cover: 0 };
    for (let x = room.minX + Math.round(bw * 0.22); x <= room.maxX - Math.round(bw * 0.22); x += 2) {
      const cover = wallCoverage(wall, w, room, "v", x);
      if (cover < 0.4 || lineThickness(wall, w, h, room, "v", x) < 2.4) continue;
      if (cover > bestV.cover) bestV = { at: x, cover };
    }
    let bestH = { at: -1, cover: 0 };
    for (let y = room.minY + Math.round(bh * 0.22); y <= room.maxY - Math.round(bh * 0.22); y += 2) {
      const cover = wallCoverage(wall, w, room, "h", y);
      if (cover < 0.62 || lineThickness(wall, w, h, room, "h", y) < 2.4) continue;
      if (cover > bestH.cover) bestH = { at: y, cover };
    }
    const useV = bestV.cover >= 0.4 && bestV.cover >= bestH.cover;
    const useH = !useV && bestH.cover >= 0.62;
    if (!useV && !useH) {
      next.push(room);
      continue;
    }
    const left: number[] = [];
    const right: number[] = [];
    for (const id of room.pixels) {
      const x = id % w;
      const y = Math.floor(id / w);
      if (useV ? x < bestV.at : y < bestH.at) left.push(id);
      else right.push(id);
    }
    if (left.length < minPixels || right.length < minPixels) {
      next.push(room);
      continue;
    }
    next.push({ ...regionFromPixels(left, w), pixels: left });
    next.push({ ...regionFromPixels(right, w), pixels: right });
  }
  return next;
}

function roomsTouch(a: RoomRegion, b: RoomRegion): boolean {
  const gapX = Math.max(0, Math.max(a.minX, b.minX) - Math.min(a.maxX, b.maxX));
  const gapY = Math.max(0, Math.max(a.minY, b.minY) - Math.min(a.maxY, b.maxY));
  return gapX <= 6 && gapY <= 6;
}

function sharedThickness(a: RoomRegion, b: RoomRegion, wall: Uint8Array, w: number, h: number): number {
  const vertical = Math.min(a.maxX, b.maxX) < Math.max(a.minX, b.minX) || Math.abs(a.maxX - b.minX) <= 6 || Math.abs(b.maxX - a.minX) <= 6;
  const samples: number[] = [];
  if (vertical && Math.abs((a.minX + a.maxX) / 2 - (b.minX + b.maxX) / 2) > Math.abs((a.minY + a.maxY) / 2 - (b.minY + b.maxY) / 2)) {
    const at = Math.round((Math.min(a.maxX, b.maxX) + Math.max(a.minX, b.minX)) / 2);
    const y0 = Math.max(a.minY, b.minY);
    const y1 = Math.min(a.maxY, b.maxY);
    for (let y = y0; y <= y1; y += 3) {
      let x0 = at;
      let x1 = at;
      while (x0 > 1 && wall[y * w + (x0 - 1)]) x0 -= 1;
      while (x1 < w - 2 && wall[y * w + (x1 + 1)]) x1 += 1;
      if (wall[y * w + at] || wall[y * w + Math.max(0, at - 1)] || wall[y * w + Math.min(w - 1, at + 1)]) samples.push(x1 - x0 + 1);
    }
  } else {
    const at = Math.round((Math.min(a.maxY, b.maxY) + Math.max(a.minY, b.minY)) / 2);
    const x0 = Math.max(a.minX, b.minX);
    const x1 = Math.min(a.maxX, b.maxX);
    for (let x = x0; x <= x1; x += 3) {
      let y0 = at;
      let y1 = at;
      while (y0 > 1 && wall[(y0 - 1) * w + x]) y0 -= 1;
      while (y1 < h - 2 && wall[(y1 + 1) * w + x]) y1 += 1;
      if (wall[at * w + x] || wall[Math.max(0, at - 1) * w + x] || wall[Math.min(h - 1, at + 1) * w + x]) samples.push(y1 - y0 + 1);
    }
  }
  if (samples.length === 0) return 99;
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)] ?? 99;
}

function seedNamesIn(room: RoomRegion, seeds: RoomSeed[]): string[] {
  return seeds
    .filter((seed) => seed.x >= room.minX && seed.x <= room.maxX && seed.y >= room.minY && seed.y <= room.maxY)
    .map((seed) => seed.key.replace(/ \d+$/, ""));
}

function mamadScore(raster: Raster, box: DetectedRoomBox): number {
  const w = raster.width;
  const h = raster.height;
  const samples: Array<[number, number]> = [];
  for (let x = box.minX; x <= box.maxX; x += 6) samples.push([x, box.minY], [x, box.maxY]);
  for (let y = box.minY; y <= box.maxY; y += 6) samples.push([box.minX, y], [box.maxX, y]);
  let thick = 0;
  for (const [sx, sy] of samples) {
    let dark = 0;
    for (let dy = -5; dy <= 5; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        const x = sx + dx;
        const y = sy + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = (y * w + x) * raster.channels;
        const avg = ((raster.data[i] ?? 0) + (raster.data[i + 1] ?? 0) + (raster.data[i + 2] ?? 0)) / 3;
        if (avg < 80) dark += 1;
      }
    }
    if (dark >= 28) thick += 1;
  }
  return samples.length > 0 ? thick / samples.length : 0;
}

function carveMamadByScore(rooms: RoomRegion[], raster: Raster, cmPerPx: number, minPixels: number): RoomRegion[] {
  const w = raster.width;
  const next: RoomRegion[] = [];
  for (const room of rooms) {
    const area = room.pixelCount * (cmPerPx / 100) ** 2;
    if (area < 7.2 || mamadScore(raster, room) >= 0.22) {
      next.push(room);
      continue;
    }
    let best: { left: RoomRegion; right: RoomRegion; score: number } | null = null;
    for (const axis of ["h", "v"] as const) {
      const start = axis === "h" ? room.minY + 24 : room.minX + 24;
      const end = axis === "h" ? room.maxY - 24 : room.maxX - 24;
      for (let at = start; at <= end; at += 3) {
        const a: number[] = [];
        const b: number[] = [];
        for (const id of room.pixels) {
          const x = id % w;
          const y = Math.floor(id / w);
          if (axis === "h" ? y < at : x < at) a.push(id);
          else b.push(id);
        }
        if (a.length < minPixels || b.length < minPixels) continue;
        const left = { ...regionFromPixels(a, w), pixels: a };
        const right = { ...regionFromPixels(b, w), pixels: b };
        const leftArea = left.pixelCount * (cmPerPx / 100) ** 2;
        const rightArea = right.pixelCount * (cmPerPx / 100) ** 2;
        const leftScore = leftArea >= 4.5 && leftArea <= 14 ? mamadScore(raster, left) : 0;
        const rightScore = rightArea >= 4.5 && rightArea <= 14 ? mamadScore(raster, right) : 0;
        const score = Math.max(leftScore, rightScore);
        if (score < 0.2) continue;
        if (!best || score > best.score) best = { left, right, score };
      }
    }
    if (!best) next.push(room);
    else next.push(best.left, best.right);
  }
  return next;
}

function splitClosetFromMamad(rooms: RoomRegion[], seeds: RoomSeed[], wall: Uint8Array, w: number, minPixels: number): RoomRegion[] {
  const closetSeeds = seeds.filter((seed) => /ארונות|ארון/.test(seed.key));
  if (closetSeeds.length === 0) return rooms;
  const next: RoomRegion[] = [];
  for (const room of rooms) {
    const closet = closetSeeds.find((seed) => seed.x >= room.minX && seed.x <= room.maxX && seed.y >= room.minY && seed.y <= room.maxY);
    const bw = room.maxX - room.minX + 1;
    if (!closet || bw < 90) {
      next.push(room);
      continue;
    }
    let best = { at: -1, cover: 0, thick: 0 };
    for (let x = Math.round(closet.x + 18); x <= room.maxX - 24; x += 2) {
      const cover = wallCoverage(wall, w, room, "v", x);
      const thick = lineThickness(wall, w, Math.max(room.maxY + 2, 3), room, "v", x);
      if (cover < 0.45 || thick < 3) continue;
      if (cover > best.cover || (cover === best.cover && thick > best.thick)) best = { at: x, cover, thick };
    }
    if (best.at < 0) {
      next.push(room);
      continue;
    }
    const left: number[] = [];
    const right: number[] = [];
    for (const id of room.pixels) {
      if (id % w < best.at) left.push(id);
      else right.push(id);
    }
    if (left.length < minPixels || right.length < minPixels) {
      next.push(room);
      continue;
    }
    next.push({ ...regionFromPixels(left, w), pixels: left });
    next.push({ ...regionFromPixels(right, w), pixels: right });
  }
  return next;
}

function mergeThinSplits(rooms: RoomRegion[], seeds: RoomSeed[], wall: Uint8Array, w: number, h: number, cmPerPx: number): RoomRegion[] {
  const next = rooms.map((room) => ({ ...room, pixels: [...room.pixels] }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < next.length; i += 1) {
      for (let j = i + 1; j < next.length; j += 1) {
        const a = next[i]!;
        const b = next[j]!;
        if (!roomsTouch(a, b)) continue;
        const area = (a.pixelCount + b.pixelCount) * (cmPerPx / 100) ** 2;
        if (area > 20) continue;
        const names = [...new Set([...seedNamesIn(a, seeds), ...seedNamesIn(b, seeds)])];
        if (names.length > 1) continue;
        if (sharedThickness(a, b, wall, w, h) >= 2.4) continue;
        a.pixels.push(...b.pixels);
        const box = regionFromPixels(a.pixels, w);
        a.minX = box.minX;
        a.minY = box.minY;
        a.maxX = box.maxX;
        a.maxY = box.maxY;
        a.pixelCount = box.pixelCount;
        next.splice(j, 1);
        changed = true;
        break;
      }
      if (changed) break;
    }
  }
  return next;
}

function mergeFragments(rooms: RoomRegion[], w: number, minPixels: number): RoomRegion[] {
  const kept = rooms.filter((room) => room.pixelCount >= minPixels);
  const small = rooms.filter((room) => room.pixelCount < minPixels);
  for (const fragment of small) {
    let best: RoomRegion | null = null;
    let bestScore = 0;
    for (const room of kept) {
      const gapX = Math.max(0, Math.max(room.minX, fragment.minX) - Math.min(room.maxX, fragment.maxX));
      const gapY = Math.max(0, Math.max(room.minY, fragment.minY) - Math.min(room.maxY, fragment.maxY));
      if (gapX > 8 || gapY > 8) continue;
      const overlapX = Math.min(room.maxX, fragment.maxX) - Math.max(room.minX, fragment.minX);
      const overlapY = Math.min(room.maxY, fragment.maxY) - Math.max(room.minY, fragment.minY);
      const score = Math.max(overlapX, 0) + Math.max(overlapY, 0);
      if (score > bestScore) {
        bestScore = score;
        best = room;
      }
    }
    if (!best || bestScore < 12) continue;
    best.pixels.push(...fragment.pixels);
    const box = regionFromPixels(best.pixels, w);
    best.minX = box.minX;
    best.minY = box.minY;
    best.maxX = box.maxX;
    best.maxY = box.maxY;
    best.pixelCount = box.pixelCount;
  }
  return kept;
}

function carveRegion(rooms: RoomRegion[], recovered: RoomRegion, w: number, minPixels: number): RoomRegion[] {
  const taken = new Set(recovered.pixels);
  const next: RoomRegion[] = [];
  for (const room of rooms) {
    const kept = room.pixels.filter((id) => !taken.has(id));
    if (kept.length < minPixels) continue;
    next.push({ ...regionFromPixels(kept, w), pixels: kept });
  }
  next.push(recovered);
  return next;
}

function seedCovered(rooms: RoomRegion[], seed: RoomSeed, w: number): RoomRegion | null {
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  return (
    rooms.find((room) => {
      if (sx < room.minX || sx > room.maxX || sy < room.minY || sy > room.maxY) return false;
      return room.pixels.includes(sy * w + sx) || room.pixels.some((id) => Math.abs((id % w) - sx) <= 2 && Math.abs(Math.floor(id / w) - sy) <= 2);
    }) ?? null
  );
}

function dropCovered(rooms: RoomRegion[]): RoomRegion[] {
  return rooms.filter((room, index) => {
    return !rooms.some((other, otherIndex) => {
      if (otherIndex === index || other.pixelCount <= room.pixelCount) return false;
      const ix = Math.max(0, Math.min(room.maxX, other.maxX) - Math.max(room.minX, other.minX) + 1);
      const iy = Math.max(0, Math.min(room.maxY, other.maxY) - Math.max(room.minY, other.minY) + 1);
      const roomArea = (room.maxX - room.minX + 1) * (room.maxY - room.minY + 1);
      const otherArea = (other.maxX - other.minX + 1) * (other.maxY - other.minY + 1);
      return ix * iy > roomArea * 0.86 && otherArea > roomArea * 1.35 && room.pixelCount < other.pixelCount * 0.45;
    });
  });
}

export async function segmentRooms(
  png: Buffer,
  options: { closeRadius?: number; doorPx?: number; seeds?: RoomSeed[]; cmPerPx?: number } = {},
): Promise<{ rooms: DetectedRoomBox[]; building: DetectedRoomBox | null }> {
  const raster = await loadRaster(png);
  const { width: w, height: h } = raster;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) ink[i] = isWall(raster, i) ? 1 : 0;

  const wall = keepRuns(ink, w, h, 14);
  const building = bboxOf(wall, w, h, 0.1);
  const thick = dilateBox(wall, w, h, options.closeRadius ?? 2);
  const envelope = envelopeOf(thick, w, h);
  const clipped = new Uint8Array(w * h);
  for (let i = 0; i < clipped.length; i += 1) clipped[i] = thick[i] && envelope.mask[i] ? 1 : 0;

  const cmPerPx = options.cmPerPx && options.cmPerPx > 0.4 ? options.cmPerPx : 1.2;
  const doorPx = options.doorPx && options.doorPx > 0 ? options.doorPx : Math.round(96 / cmPerPx);
  const radius = Math.max(26, Math.min(38, Math.round(doorPx / 2)));
  const closedH = closeLine(clipped, w, h, radius, "h");
  const closedV = closeLine(clipped, w, h, radius, "v");
  const closed = new Uint8Array(w * h);
  for (let i = 0; i < closed.length; i += 1) closed[i] = closedH[i] || closedV[i] || clipped[i] ? 1 : 0;

  const exterior = floodExterior(closed, w, h);
  let regions = collectRooms(closed, exterior, envelope.mask, w, h);
  const seeds = options.seeds ?? [];
  const minSep = Math.max(36, Math.round(140 / cmPerPx));
  const minPixels = Math.max(900, Math.round(13000 / (cmPerPx * cmPerPx)));
  regions = splitByInternalWalls(regions, wall, w, h, minPixels);
  regions = splitByInternalWalls(regions, wall, w, h, minPixels);
  regions = splitBySeeds(regions, seeds, w, minSep);
  regions = splitBySeeds(
    regions,
    seeds.filter((seed) => /מקלח|רחצה|שירותים|ממד|מטבח|מרפסת/.test(seed.key)),
    w,
    Math.max(24, Math.round(minSep * 0.55)),
  );

  const barrier = dilateBox(wall, w, h, 1);
  const openClaimed = new Uint8Array(w * h);
  for (const seed of seeds) {
    const covering = seedCovered(regions, seed, w);
    const coveringArea = covering ? covering.pixelCount * (cmPerPx / 100) ** 2 : 0;
    const tight = /מקלח|רחצה|שירותים|ארונות|ארון|ממד|משפחה/.test(seed.key);
    if (covering && coveringArea <= (tight ? 9 : 22) && !tight) continue;
    if (covering && coveringArea <= 6.5 && tight) continue;
    let sx = Math.round(seed.x);
    let sy = Math.round(seed.y);
    if (sx < 1 || sy < 1 || sx >= w - 1 || sy >= h - 1) continue;
    if (barrier[sy * w + sx] || !envelope.mask[sy * w + sx]) {
      let found = false;
      for (let rad = 1; rad <= 28 && !found; rad += 1) {
        for (let dy = -rad; dy <= rad && !found; dy += 1) {
          for (let dx = -rad; dx <= rad; dx += 1) {
            const nx = sx + dx;
            const ny = sy + dy;
            if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
            const id = ny * w + nx;
            if (!barrier[id] && envelope.mask[id]) {
              sx = nx;
              sy = ny;
              found = true;
              break;
            }
          }
        }
      }
      if (!found) continue;
    }
    const recovered = growFromSeed({ ...seed, x: sx, y: sy }, barrier, envelope.mask, openClaimed, w, h);
    if (!recovered) continue;
    const recoveredArea = recovered.pixelCount * (cmPerPx / 100) ** 2;
    const maxArea = /ארונות|ארון/.test(seed.key) ? 10 : tight ? 8.5 : 22;
    if (recoveredArea < 1.35 || recoveredArea > maxArea) continue;
    if (covering && recovered.pixelCount > covering.pixelCount * 0.72) continue;
    regions = carveRegion(regions, recovered, w, Math.max(500, Math.round(minPixels * 0.45)));
    for (const id of recovered.pixels) openClaimed[id] = 1;
  }

  const claimed = new Uint8Array(w * h);
  for (const room of regions) {
    for (const id of room.pixels) claimed[id] = 1;
  }
  const openEnvelope = new Uint8Array(envelope.mask);
  for (const seed of seeds) {
    if (seedCovered(regions, seed, w)) continue;
    let sx = Math.round(seed.x);
    let sy = Math.round(seed.y);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
    if (closed[sy * w + sx] || claimed[sy * w + sx]) {
      let found = false;
      for (let rad = 1; rad <= 28 && !found; rad += 1) {
        for (let dy = -rad; dy <= rad && !found; dy += 1) {
          for (let dx = -rad; dx <= rad; dx += 1) {
            const nx = sx + dx;
            const ny = sy + dy;
            if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
            const id = ny * w + nx;
            if (!closed[id] && envelope.mask[id] && !claimed[id]) {
              sx = nx;
              sy = ny;
              found = true;
              break;
            }
          }
        }
      }
      if (!found) continue;
    }
    let grown = growFromSeed({ ...seed, x: sx, y: sy }, closed, openEnvelope, claimed, w, h);
    const grownArea = grown ? grown.pixelCount * (cmPerPx / 100) ** 2 : 0;
    const span = grown ? Math.max(grown.maxX - grown.minX, grown.maxY - grown.minY) * cmPerPx : 0;
    if (!grown || grownArea > 14 || span > 520) {
      grown = growNearSeed({ ...seed, x: sx, y: sy }, thick, openEnvelope, claimed, w, h, Math.round(190 / cmPerPx));
    }
    if (!grown) continue;
    regions.push(grown);
    for (const id of grown.pixels) claimed[id] = 1;
  }

  regions = mergeThinSplits(regions, seeds, wall, w, h, cmPerPx);
  regions = carveMamadByScore(regions, raster, cmPerPx, Math.max(500, Math.round(minPixels * 0.45)));
  regions = splitClosetFromMamad(regions, seeds, wall, w, Math.max(500, Math.round(minPixels * 0.45)));
  regions = mergeFragments(regions, w, minPixels);
  regions = dropCovered(regions);
  regions.sort((a, b) => a.minY - b.minY || a.minX - b.minX);
  return {
    rooms: regions.map(({ pixels: _pixels, ...box }) => box),
    building: envelope.box ?? building,
  };
}
