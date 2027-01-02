import sharp from "sharp";
import {
  dedupeOpenings,
  nearestRoomName,
  openingsFromRoomLayout,
} from "./openingsCore";
import type { AnalyzedOpening, AnalyzedRoom, DetectedRoomBox, OcrWord } from "./types";

export {
  applyOpeningCounts,
  finishPlanOpenings,
  nearestRoomName,
  openingsFromCadMarks,
  openingsFromRoomLayout,
} from "./openingsCore";

interface Raster {
  width: number;
  height: number;
  data: Uint8Array;
  channels: number;
}

interface WallGap {
  x: number;
  y: number;
  widthPx: number;
  horizontal: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isRedInk(r: number, g: number, b: number): boolean {
  return r > 120 && r > g + 30 && r > b + 30;
}

function isBlueWindow(r: number, g: number, b: number): boolean {
  return b > 140 && b > r + 40 && b > g + 20;
}

function isWallPixel(raster: Raster, index: number): boolean {
  const r = raster.data[index * raster.channels] ?? 0;
  const g = raster.data[index * raster.channels + 1] ?? 0;
  const b = raster.data[index * raster.channels + 2] ?? 0;
  if (isRedInk(r, g, b) || isBlueWindow(r, g, b)) return false;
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

async function loadPlan(png: Buffer): Promise<{ raster: Raster; wall: Uint8Array; ink: Uint8Array; blue: Uint8Array }> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const raster: Raster = { width: info.width, height: info.height, data, channels: info.channels };
  const ink = new Uint8Array(info.width * info.height);
  const blue = new Uint8Array(info.width * info.height);
  for (let i = 0; i < ink.length; i += 1) {
    const r = data[i * info.channels] ?? 0;
    const g = data[i * info.channels + 1] ?? 0;
    const b = data[i * info.channels + 2] ?? 0;
    ink[i] = isWallPixel(raster, i) ? 1 : 0;
    blue[i] = isBlueWindow(r, g, b) ? 1 : 0;
  }
  return { raster, wall: thickWalls(ink, info.width, info.height), ink, blue };
}

function wallAt(wall: Uint8Array, w: number, h: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= w || y >= h) return false;
  return Boolean(wall[y * w + x]);
}

function collectWallGaps(wall: Uint8Array, w: number, h: number, cmPerPx: number): WallGap[] {
  const minPx = Math.max(18, Math.round(55 / cmPerPx));
  const maxPx = Math.max(minPx + 8, Math.round(280 / cmPerPx));
  const minRun = 8;
  const hits: WallGap[] = [];

  const scan = (horizontal: boolean) => {
    const outer = horizontal ? h : w;
    const inner = horizontal ? w : h;
    for (let a = 2; a < outer - 2; a += 1) {
      let run = 0;
      let gap = 0;
      let gapStart = 0;
      let seenWall = false;
      for (let b = 1; b < inner - 1; b += 1) {
        const x = horizontal ? b : a;
        const y = horizontal ? a : b;
        const solid = wallAt(wall, w, h, x, y) || wallAt(wall, w, h, horizontal ? x : x + 1, horizontal ? y + 1 : y);
        if (solid) {
          if (gap >= minPx && gap <= maxPx && seenWall && run >= 0) {
            hits.push({
              x: horizontal ? gapStart + gap / 2 : a,
              y: horizontal ? a : gapStart + gap / 2,
              widthPx: gap,
              horizontal,
            });
          }
          gap = 0;
          run += 1;
          seenWall = seenWall || run >= minRun;
        } else {
          if (run >= minRun) seenWall = true;
          if (seenWall) {
            if (gap === 0) gapStart = b;
            gap += 1;
          }
          run = 0;
        }
      }
    }
  };

  scan(true);
  scan(false);
  return hits;
}

function clusterGaps(hits: WallGap[]): WallGap[] {
  const clusters: Array<WallGap & { n: number }> = [];
  for (const hit of hits) {
    const cluster = clusters.find((item) => {
      if (item.horizontal !== hit.horizontal) return false;
      if (hit.horizontal) return Math.abs(item.y - hit.y) <= 14 && Math.abs(item.x - hit.x) <= Math.max(item.widthPx, hit.widthPx) * 0.55;
      return Math.abs(item.x - hit.x) <= 14 && Math.abs(item.y - hit.y) <= Math.max(item.widthPx, hit.widthPx) * 0.55;
    });
    if (!cluster) {
      clusters.push({ ...hit, n: 1 });
      continue;
    }
    cluster.x = (cluster.x * cluster.n + hit.x) / (cluster.n + 1);
    cluster.y = (cluster.y * cluster.n + hit.y) / (cluster.n + 1);
    cluster.widthPx = (cluster.widthPx * cluster.n + hit.widthPx) / (cluster.n + 1);
    cluster.n += 1;
  }
  return clusters.filter((item) => item.n >= 4).map(({ n: _n, ...gap }) => gap);
}

function dilate(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const out = new Uint8Array(mask);
  for (let y = radius; y < h - radius; y += 1) {
    for (let x = radius; x < w - radius; x += 1) {
      if (!mask[y * w + x]) continue;
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) out[(y + dy) * w + (x + dx)] = 1;
      }
    }
  }
  return out;
}

function blueWindows(blue: Uint8Array, w: number, h: number, cmPerPx: number): Array<{ x: number; y: number; widthPx: number; heightPx: number }> {
  const seen = new Uint8Array(blue.length);
  const blobs: Array<{ x: number; y: number; widthPx: number; heightPx: number }> = [];
  const minLong = Math.max(14, Math.round(40 / cmPerPx));
  const maxLong = Math.round(320 / cmPerPx);
  for (let i = 0; i < blue.length; i += 1) {
    if (!blue[i] || seen[i]) continue;
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let count = 0;
    const stack = [i];
    seen[i] = 1;
    while (stack.length > 0) {
      const idx = stack.pop()!;
      const x = idx % w;
      const y = Math.floor(idx / w);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      count += 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!blue[n] || seen[n]) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    const widthPx = maxX - minX + 1;
    const heightPx = maxY - minY + 1;
    const long = Math.max(widthPx, heightPx);
    const short = Math.min(widthPx, heightPx);
    if (count < 40 || long < minLong || long > Math.min(maxLong, Math.round(180 / cmPerPx)) || short < 8 || short > 48 || short > long * 0.7) continue;
    blobs.push({ x: (minX + maxX) / 2, y: (minY + maxY) / 2, widthPx, heightPx });
  }
  const merged: typeof blobs = [];
  for (const blob of blobs) {
    const horizontal = blob.widthPx >= blob.heightPx;
    const match = merged.find((item) => {
      const itemH = item.widthPx >= item.heightPx;
      if (itemH !== horizontal) return false;
      if (horizontal) return Math.abs(item.y - blob.y) <= 10 && Math.abs(item.x - blob.x) <= (item.widthPx + blob.widthPx) / 2 + 14;
      return Math.abs(item.x - blob.x) <= 10 && Math.abs(item.y - blob.y) <= (item.heightPx + blob.heightPx) / 2 + 14;
    });
    if (!match) {
      merged.push({ ...blob });
      continue;
    }
    const minX = Math.min(match.x - match.widthPx / 2, blob.x - blob.widthPx / 2);
    const maxX = Math.max(match.x + match.widthPx / 2, blob.x + blob.widthPx / 2);
    const minY = Math.min(match.y - match.heightPx / 2, blob.y - blob.heightPx / 2);
    const maxY = Math.max(match.y + match.heightPx / 2, blob.y + blob.heightPx / 2);
    match.x = (minX + maxX) / 2;
    match.y = (minY + maxY) / 2;
    match.widthPx = maxX - minX;
    match.heightPx = maxY - minY;
  }
  const minKeep = Math.max(16, Math.round(40 / cmPerPx));
  return merged
    .map((blob) => ({
      x: blob.x,
      y: blob.y,
      widthPx: Math.max(blob.widthPx, blob.heightPx),
      heightPx: Math.min(blob.widthPx, blob.heightPx),
    }))
    .filter((blob) => blob.widthPx >= minKeep);
}

function hasSwing(ink: Uint8Array, w: number, h: number, gap: WallGap): boolean {
  const radius = Math.max(12, Math.round(gap.widthPx * 0.9));
  const hinges = gap.horizontal
    ? [
        [gap.x - gap.widthPx / 2, gap.y],
        [gap.x + gap.widthPx / 2, gap.y],
      ]
    : [
        [gap.x, gap.y - gap.widthPx / 2],
        [gap.x, gap.y + gap.widthPx / 2],
      ];
  let best = 0;
  for (const [hx, hy] of hinges) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        let hits = 0;
        for (let a = 20; a <= 70; a += 10) {
          const rad = (a * Math.PI) / 180;
          const x = Math.round(hx + Math.cos(rad) * radius * sx);
          const y = Math.round(hy + Math.sin(rad) * radius * sy);
          if (wallAt(ink, w, h, x, y) || wallAt(ink, w, h, x + 1, y) || wallAt(ink, w, h, x, y + 1)) hits += 1;
        }
        best = Math.max(best, hits);
      }
    }
  }
  return best >= 3;
}

function nearbyLabel(words: OcrWord[], x: number, y: number): string {
  return words
    .filter((word) => Math.hypot(word.x + word.w / 2 - x, word.y + word.h / 2 - y) < 42)
    .map((word) => word.text)
    .join(" ");
}

function openingBox(x: number, y: number, widthPx: number, horizontal: boolean, w: number, h: number): [number, number, number, number] {
  return horizontal
    ? [round2(((x - widthPx / 2) / w) * 100), round2(((y - 5) / h) * 100), round2(((x + widthPx / 2) / w) * 100), round2(((y + 5) / h) * 100)]
    : [round2(((x - 5) / w) * 100), round2(((y - widthPx / 2) / h) * 100), round2(((x + 5) / w) * 100), round2(((y + widthPx / 2) / h) * 100)];
}

function roomBoxes(rooms: AnalyzedRoom[], boxes: DetectedRoomBox[], w: number, h: number): Array<{ box: DetectedRoomBox; room: AnalyzedRoom }> {
  return boxes.slice(0, rooms.length).map((box, index) => ({ box, room: rooms[index]! }));
}

export async function detectOpeningsFromPlan(
  png: Buffer,
  boxes: DetectedRoomBox[],
  rooms: AnalyzedRoom[],
  cmPerPx: number,
  words: OcrWord[],
): Promise<AnalyzedOpening[]> {
  if (rooms.length === 0) return [];
  const { raster, wall, ink, blue } = await loadPlan(png);
  const w = raster.width;
  const h = raster.height;
  const paired = roomBoxes(rooms, boxes, w, h);
  const found: AnalyzedOpening[] = [];

  const windowMask = dilate(blue, w, h, 3);
  for (const blob of blueWindows(windowMask, w, h, cmPerPx)) {
    const bbox = openingBox(blob.x, blob.y, blob.widthPx, blob.widthPx >= blob.heightPx, w, h);
    found.push({
      type: "window",
      roomName: nearestRoomName((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2, rooms),
      bbox,
      widthM: round2((blob.widthPx * cmPerPx) / 100),
      heightM: 1.2,
      confidenceScore: 90,
    });
  }

  for (const gap of clusterGaps(collectWallGaps(wall, w, h, cmPerPx))) {
    const widthM = (gap.widthPx * cmPerPx) / 100;
    const label = nearbyLabel(words, gap.x, gap.y);
    const swing = hasSwing(ink, w, h, gap);
    const nearBlue = found.some((opening) => {
      if (opening.type !== "window") return false;
      const cx = ((opening.bbox[0] + opening.bbox[2]) / 2 / 100) * w;
      const cy = ((opening.bbox[1] + opening.bbox[3]) / 2 / 100) * h;
      return Math.hypot(cx - gap.x, cy - gap.y) < Math.max(18, gap.widthPx * 0.6);
    });
    if (nearBlue) continue;
    const owner = paired.find((item) => gap.x >= item.box.minX - 8 && gap.x <= item.box.maxX + 8 && gap.y >= item.box.minY - 8 && gap.y <= item.box.maxY + 8);
    const neighbor = paired.find((item) => item !== owner && gap.x >= item.box.minX - 10 && gap.x <= item.box.maxX + 10 && gap.y >= item.box.minY - 10 && gap.y <= item.box.maxY + 10);
    let type: "door" | "window" | null = null;
    if (/דלת|door|\bD\d+/i.test(label)) type = "door";
    else if (/חלון|window|\bW\d+/i.test(label)) type = "window";
    else if (swing && widthM <= 1.3) type = "door";
    else if (widthM >= 0.7 && widthM <= 1.15 && neighbor && owner) type = "door";
    else if (!swing && widthM >= 0.6 && widthM <= 2.8 && owner && !neighbor) type = "window";
    if (!type) continue;
    const bbox = openingBox(gap.x, gap.y, gap.widthPx, gap.horizontal, w, h);
    found.push({
      type,
      roomName: nearestRoomName((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2, rooms),
      bbox,
      widthM: round2(widthM),
      heightM: type === "door" ? 2.1 : 1.2,
      confidenceScore: swing ? 86 : 78,
    });
  }

  const unique = dedupeOpenings(found);
  if (unique.length >= 2) return unique;
  return openingsFromRoomLayout(rooms);
}
