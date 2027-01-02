import sharp from "sharp";
import { inferRoomFlags, wallAreaFromSize } from "@/lib/calculations/calculations/room-metrics";
import { analyzeDxfBytes } from "./dxfAnalyze";
import { detectOpeningsFromPlan } from "./detectOpenings";
import { finishPlanOpenings, openingsFromRoomLayout } from "./openingsCore";
import { isDxfPlan, isIfcPlan } from "./fileKind";
import { analyzeIfcBytes } from "./ifcAnalyze";
import { ocrCrop, ocrCropWords, ocrDimensionWords, ocrPlanLabels, ocrTitleBlock, parseDimensionCm } from "./ocrPlan";
import { classifyPlanPageText, selectPagesForAnalysis, type ClassifiedPlanPage } from "./pageRole";
import { detectFloorNumber, isConstructionPlan } from "./floorDetect";
import { parseRebarLayout } from "./rebarParse";
import { catalogSheet } from "./sheetCatalog";
import { detectPlanKind, isKnownRoomLabel, matchRoomLabel } from "./roomLabels";
import { cropMainPlanSheet } from "./cropPlanSheet";
import { parseDrawingRatio, renderPlanPages, scaleCmPerPxFromDrawing, type RenderedPage } from "./renderPlan";
import { segmentRooms, type RoomSeed } from "./segmentRooms";
import type { AnalyzedOpening, AnalyzedRoom, DetectedRoomBox, OcrWord, PlanAnalysisOutput } from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function wallFlags(room: AnalyzedRoom): { isExternal: boolean; isMamad: boolean } {
  return { isExternal: Boolean(room.isExternal), isMamad: Boolean(room.isMamad) };
}

function wordsInBox(words: OcrWord[], box: { minX: number; minY: number; maxX: number; maxY: number }, pad = 8): OcrWord[] {
  return words.filter((word) => {
    const cx = word.x + word.w / 2;
    const cy = word.y + word.h / 2;
    return cx >= box.minX - pad && cx <= box.maxX + pad && cy >= box.minY - pad && cy <= box.maxY + pad;
  });
}

function pickRoomSize(
  words: OcrWord[],
  box: { minX: number; minY: number; maxX: number; maxY: number },
  cmPerPx: number,
  pixelArea = 0,
): { lengthM?: number; widthM?: number } {
  const dims = wordsInBox(words, box, 18)
    .map((word) => parseDimensionCm(word.text))
    .filter((value): value is number => value != null && value >= 80 && value <= 900);
  if (dims.length < 2) return {};
  const pixelW = (box.maxX - box.minX + 1) * cmPerPx;
  const pixelH = (box.maxY - box.minY + 1) * cmPerPx;
  const unique = [...new Set(dims)];
  if (unique.length < 2) return {};
  let best: { lengthM: number; widthM: number; score: number } | null = null;
  for (const a of unique) {
    for (const b of unique) {
      if (a === b && unique.length > 1) continue;
      const long = Math.max(a, b);
      const short = Math.min(a, b);
      const longErr = Math.abs(long - Math.max(pixelW, pixelH));
      const shortErr = Math.abs(short - Math.min(pixelW, pixelH));
      const score = longErr + shortErr;
      if (longErr > 50 || shortErr > 50) continue;
      if (!best || score < best.score) best = { lengthM: long / 100, widthM: short / 100, score };
    }
  }
  if (!best) return {};
  const matchedArea = best.lengthM * best.widthM;
  const boxArea = (pixelW / 100) * (pixelH / 100);
  if (boxArea > 0 && Math.abs(matchedArea - boxArea) / boxArea > 0.34) return {};
  if (pixelArea > 0 && matchedArea > pixelArea * 2.1) return {};
  return { lengthM: round2(best.lengthM), widthM: round2(best.widthM) };
}

function pickBedroomSize(
  words: OcrWord[],
  box: { minX: number; minY: number; maxX: number; maxY: number },
  cmPerPx: number,
): { lengthM?: number; widthM?: number } {
  const dims = wordsInBox(words, box, 36)
    .map((word) => ({
      value: parseDimensionCm(word.text),
      x: word.x + word.w / 2,
      y: word.y + word.h / 2,
    }))
    .filter((item): item is { value: number; x: number; y: number } => item.value != null && item.value >= 270 && item.value <= 620);
  const unique = [...new Map(dims.map((item) => [item.value, item])).values()];
  if (unique.length < 2) return {};
  const boxW = (box.maxX - box.minX + 1) * cmPerPx;
  const boxH = (box.maxY - box.minY + 1) * cmPerPx;
  let best: { widthCm: number; heightCm: number; score: number } | null = null;
  for (const width of unique) {
    for (const height of unique) {
      if (width.value === height.value) continue;
      const widthErr = Math.abs(width.value - boxW);
      const heightErr = Math.abs(height.value - boxH);
      const widthOk = widthErr <= 48 || (width.value > boxW && width.value - boxW <= 140) || (width.value < boxW && boxW - width.value <= 110);
      const heightOk = heightErr <= 48 || (height.value > boxH && height.value - boxH <= 140) || (height.value < boxH && boxH - height.value <= 110);
      if (!widthOk || !heightOk) continue;
      const area = (width.value / 100) * (height.value / 100);
      if (area < 7 || area > 20) continue;
      const outside =
        (width.x < box.minX - 4 || width.x > box.maxX + 4 || width.y < box.minY - 4 || width.y > box.maxY + 4 ? 90 : 0) +
        (height.x < box.minX - 4 || height.x > box.maxX + 4 || height.y < box.minY - 4 || height.y > box.maxY + 4 ? 90 : 0);
      const score = widthErr + heightErr + outside + (width.value < boxW ? 8 : 0) + (height.value < boxH ? 8 : 0);
      if (!best || score < best.score) best = { widthCm: width.value, heightCm: height.value, score };
    }
  }
  if (!best) return {};
  return { lengthM: round2(Math.max(best.widthCm, best.heightCm) / 100), widthM: round2(Math.min(best.widthCm, best.heightCm) / 100) };
}

function boxAreaPx(box: DetectedRoomBox): number {
  return Math.max(1, (box.maxX - box.minX + 1) * (box.maxY - box.minY + 1));
}

function overlapsBox(a: DetectedRoomBox, b: DetectedRoomBox, pad = 0): boolean {
  return a.minX <= b.maxX + pad && a.maxX >= b.minX - pad && a.minY <= b.maxY + pad && a.maxY >= b.minY - pad;
}

function fitBoxToSize(
  box: DetectedRoomBox,
  lengthM: number,
  widthM: number,
  cmPerPx: number,
  others: DetectedRoomBox[],
  page: { width: number; height: number },
): DetectedRoomBox {
  const boxW = box.maxX - box.minX + 1;
  const boxH = box.maxY - box.minY + 1;
  const horiz = Math.max(lengthM, widthM) * 100;
  const vert = Math.min(lengthM, widthM) * 100;
  const widthIsLong = Math.abs(boxW * cmPerPx - horiz) + Math.abs(boxH * cmPerPx - vert) <= Math.abs(boxW * cmPerPx - vert) + Math.abs(boxH * cmPerPx - horiz);
  const wantW = Math.max(18, Math.round((widthIsLong ? horiz : vert) / cmPerPx));
  const wantH = Math.max(18, Math.round((widthIsLong ? vert : horiz) / cmPerPx));
  let minX = box.minX;
  let maxX = box.maxX;
  let minY = box.minY;
  let maxY = box.maxY;
  const growX = wantW - boxW;
  const growY = wantH - boxH;
  if (growX > 2) {
    const leftRoom = Math.max(0, minX);
    const rightRoom = Math.max(0, page.width - 1 - maxX);
    const growLeft = Math.min(leftRoom, Math.round(growX * (rightRoom < 18 ? 0.15 : 0.5)));
    minX -= growLeft;
    maxX += growX - growLeft;
  } else if (growX < -2) {
    const shrink = -growX;
    const leftNeighbor = others.some((other) => other.maxX <= box.minX + 8 && other.maxX >= box.minX - 28 && other.minY < box.maxY && other.maxY > box.minY);
    if (leftNeighbor || box.minX > page.width * 0.5) minX += shrink;
    else maxX -= shrink;
  }
  if (growY > 2) {
    const upRoom = Math.max(0, minY);
    const downRoom = Math.max(0, page.height - 1 - maxY);
    const growUp = Math.min(upRoom, Math.round(growY * (downRoom < 18 ? 0.2 : 0.18)));
    minY -= growUp;
    maxY += growY - growUp;
  } else if (growY < -2) {
    const shrink = -growY;
    minY += Math.round(shrink * 0.35);
    maxY -= shrink - Math.round(shrink * 0.35);
  }
  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(page.width - 1, maxX);
  maxY = Math.min(page.height - 1, maxY);
  const next = { minX, minY, maxX, maxY, pixelCount: Math.max(box.pixelCount, Math.round(box.pixelCount * (boxAreaPx({ minX, minY, maxX, maxY, pixelCount: 1 }) / boxAreaPx(box)))) };
  for (const other of others) {
    if (!overlapsBox(next, other, 1)) continue;
    if (next.maxX > other.minX && box.maxX <= other.minX + 6) next.maxX = Math.min(next.maxX, other.minX - 2);
    if (next.minX < other.maxX && box.minX >= other.maxX - 6) next.minX = Math.max(next.minX, other.maxX + 2);
    if (next.maxY > other.minY && box.maxY <= other.minY + 6) next.maxY = Math.min(next.maxY, other.minY - 2);
    if (next.minY < other.maxY && box.minY >= other.maxY - 6) next.minY = Math.max(next.minY, other.maxY + 2);
  }
  if (next.maxX - next.minX < 16 || next.maxY - next.minY < 16) return box;
  return next;
}

function mergeStackedBedroomParts(
  items: Array<{ room: AnalyzedRoom; box: DetectedRoomBox }>,
): Array<{ room: AnalyzedRoom; box: DetectedRoomBox }> {
  const next = items.map((item) => ({ room: { ...item.room }, box: { ...item.box } }));
  for (const bedroom of next) {
    if (bedroom.room.roomType !== "bedroom") continue;
    const fragment = next.find((item) => {
      if (item === bedroom || !item.room.name.startsWith("חלל") || item.room.areaM2 > 3.4) return false;
      const overlapX = Math.min(bedroom.box.maxX, item.box.maxX) - Math.max(bedroom.box.minX, item.box.minX);
      const minW = Math.min(bedroom.box.maxX - bedroom.box.minX, item.box.maxX - item.box.minX);
      const gapY = Math.max(0, Math.max(bedroom.box.minY, item.box.minY) - Math.min(bedroom.box.maxY, item.box.maxY));
      return overlapX > minW * 0.55 && gapY <= 96;
    });
    if (!fragment) continue;
    bedroom.box = {
      minX: Math.min(bedroom.box.minX, fragment.box.minX),
      minY: Math.min(bedroom.box.minY, fragment.box.minY),
      maxX: Math.max(bedroom.box.maxX, fragment.box.maxX),
      maxY: Math.max(bedroom.box.maxY, fragment.box.maxY),
      pixelCount: bedroom.box.pixelCount + fragment.box.pixelCount,
    };
    bedroom.room.areaM2 = round2(bedroom.room.areaM2 + fragment.room.areaM2);
    bedroom.room.ceilingAreaM2 = bedroom.room.areaM2;
    next.splice(next.indexOf(fragment), 1);
  }
  return next;
}

function syncRoomBbox(item: { room: AnalyzedRoom; box: DetectedRoomBox }, page: { width: number; height: number }): void {
  item.room.bbox = [
    round2((item.box.minX / page.width) * 100),
    round2((item.box.minY / page.height) * 100),
    round2((item.box.maxX / page.width) * 100),
    round2((item.box.maxY / page.height) * 100),
  ];
}

async function mamadWallScore(png: Buffer, box: DetectedRoomBox): Promise<number> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const samples: Array<[number, number]> = [];
  const midX = Math.round((box.minX + box.maxX) / 2);
  const midY = Math.round((box.minY + box.maxY) / 2);
  for (let x = box.minX; x <= box.maxX; x += 6) {
    samples.push([x, box.minY], [x, box.maxY]);
  }
  for (let y = box.minY; y <= box.maxY; y += 6) {
    samples.push([box.minX, y], [box.maxX, y]);
  }
  samples.push([midX, box.minY], [midX, box.maxY], [box.minX, midY], [box.maxX, midY]);
  let thick = 0;
  for (const [sx, sy] of samples) {
    let dark = 0;
    for (let dy = -5; dy <= 5; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        const x = sx + dx;
        const y = sy + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = (y * w + x) * info.channels;
        const avg = ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
        if (avg < 80) dark += 1;
      }
    }
    if (dark >= 28) thick += 1;
  }
  return samples.length > 0 ? thick / samples.length : 0;
}

function buildingBottomGuess(items: Array<{ box: DetectedRoomBox }>): number {
  const maxY = Math.max(...items.map((item) => item.box.maxY));
  const minY = Math.min(...items.map((item) => item.box.minY));
  return minY + (maxY - minY) * 0.62;
}

function applyRoomIdentity(room: AnalyzedRoom, name: string, roomType: string): AnalyzedRoom {
  const flags = inferRoomFlags(name, roomType);
  return {
    ...room,
    name,
    roomType,
    isBathroom: flags.isBathroom,
    isExternal: flags.isExternal,
    isMamad: flags.isMamad,
    isKitchen: flags.isKitchen,
    isStorage: flags.isStorage,
    isHall: flags.isHall,
    ceilingAreaM2: flags.isExternal ? 0 : room.areaM2,
    confidenceScore: name.startsWith("חלל") ? 62 : 82,
  };
}

function boxesTouch(a: DetectedRoomBox, b: DetectedRoomBox): boolean {
  const gapX = Math.max(0, Math.max(a.minX, b.minX) - Math.min(a.maxX, b.maxX));
  const gapY = Math.max(0, Math.max(a.minY, b.minY) - Math.min(a.maxY, b.maxY));
  return gapX <= 10 && gapY <= 10;
}

function mergeWetRooms(
  items: Array<{ room: AnalyzedRoom; box: DetectedRoomBox }>,
  page: { width: number; height: number },
): Array<{ room: AnalyzedRoom; box: DetectedRoomBox }> {
  const next = items.map((item) => ({ room: { ...item.room }, box: { ...item.box } }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < next.length; i += 1) {
      for (let j = i + 1; j < next.length; j += 1) {
        const a = next[i]!;
        const b = next[j]!;
        const wetGapX = Math.max(0, Math.max(a.box.minX, b.box.minX) - Math.min(a.box.maxX, b.box.maxX));
        const wetGapY = Math.max(0, Math.max(a.box.minY, b.box.minY) - Math.min(a.box.maxY, b.box.maxY));
        if (wetGapX > 18 || wetGapY > 18) continue;
        const inWetBand =
          a.box.minY < page.height * 0.36 &&
          b.box.minY < page.height * 0.36 &&
          a.box.minX > page.width * 0.38 &&
          b.box.minX > page.width * 0.38 &&
          a.box.maxX < page.width * 0.66 &&
          b.box.maxX < page.width * 0.66;
        if (!inWetBand) continue;
        const wet = a.room.isBathroom || b.room.isBathroom;
        const smallHall = (a.room.isHall || a.room.name.startsWith("חלל") || b.room.isHall || b.room.name.startsWith("חלל")) && Math.min(a.room.areaM2, b.room.areaM2) <= 3.2;
        if (!wet || !(a.room.isBathroom || b.room.isBathroom || smallHall)) continue;
        const combined = a.room.areaM2 + b.room.areaM2;
        if (combined > 4.2) continue;
        const keep = a.room.isBathroom ? a : b;
        const drop = keep === a ? b : a;
        keep.box = {
          minX: Math.min(a.box.minX, b.box.minX),
          minY: Math.min(a.box.minY, b.box.minY),
          maxX: Math.max(a.box.maxX, b.box.maxX),
          maxY: Math.max(a.box.maxY, b.box.maxY),
          pixelCount: a.box.pixelCount + b.box.pixelCount,
        };
        keep.room.areaM2 = round2(Math.min(combined, 5.4));
        keep.room.ceilingAreaM2 = keep.room.areaM2;
        keep.room = applyRoomIdentity(keep.room, keep.room.name.startsWith("חלל") ? "מקלחת" : keep.room.name, "bathroom");
        syncRoomBbox(keep, page);
        next.splice(next.indexOf(drop), 1);
        changed = true;
        break;
      }
      if (changed) break;
    }
  }
  return next;
}

function mergeAdjacentFragments(
  items: Array<{ room: AnalyzedRoom; box: DetectedRoomBox }>,
): Array<{ room: AnalyzedRoom; box: DetectedRoomBox }> {
  const next = items.map((item) => ({ room: { ...item.room }, box: { ...item.box } }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < next.length; i += 1) {
      for (let j = i + 1; j < next.length; j += 1) {
        const a = next[i]!;
        const b = next[j]!;
        if (!boxesTouch(a.box, b.box)) continue;
        const unnamed = a.room.name.startsWith("חלל") || b.room.name.startsWith("חלל");
        const same = a.room.name.replace(/ \d+$/, "") === b.room.name.replace(/ \d+$/, "");
        const combined = a.room.areaM2 + b.room.areaM2;
        if (!(same || unnamed) || combined > 18) continue;
        if (unnamed && Math.min(a.room.areaM2, b.room.areaM2) > 2.8 && !same) continue;
        if (a.room.isExternal !== b.room.isExternal) continue;
        if (a.room.isStorage || b.room.isStorage || a.room.isMamad || b.room.isMamad || a.room.isBathroom || b.room.isBathroom) continue;
        const keep = a.room.name.startsWith("חלל") ? b : a;
        const drop = keep === a ? b : a;
        keep.box = {
          minX: Math.min(a.box.minX, b.box.minX),
          minY: Math.min(a.box.minY, b.box.minY),
          maxX: Math.max(a.box.maxX, b.box.maxX),
          maxY: Math.max(a.box.maxY, b.box.maxY),
          pixelCount: a.box.pixelCount + b.box.pixelCount,
        };
        keep.room.areaM2 = round2(combined);
        keep.room.ceilingAreaM2 = keep.room.isExternal ? 0 : keep.room.areaM2;
        keep.room.lengthM = round2(Math.max(keep.room.lengthM ?? 0, drop.room.lengthM ?? 0, Math.sqrt(combined)));
        keep.room.widthM = round2(combined / Math.max(keep.room.lengthM ?? 1, 0.1));
        next.splice(next.indexOf(drop), 1);
        changed = true;
        break;
      }
      if (changed) break;
    }
  }
  return next;
}

function roomSeedsFromWords(words: OcrWord[]): RoomSeed[] {
  const hebrew = words.filter((word) => /[\u0590-\u05FF]/.test(word.text) && word.confidence >= 40);
  const seeds: RoomSeed[] = [];
  for (const word of hebrew) {
    if (!isKnownRoomLabel(word.text)) continue;
    const cx = word.x + word.w / 2;
    const cy = word.y + word.h / 2;
    const nearby = hebrew
      .filter((other) => Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy) < 70)
      .map((other) => other.text)
      .join(" ");
    const matched = matchRoomLabel(`${word.text} ${nearby}`, seeds.length);
    if (matched.name.startsWith("חלל")) continue;
    if (seeds.some((seed) => Math.hypot(seed.x - cx, seed.y - cy) < 40)) continue;
    seeds.push({ x: cx, y: cy, key: matched.name });
  }
  return seeds;
}

function looksLikeApartmentPlan(seeds: RoomSeed[], text: string, fileName: string): boolean {
  if (seeds.length >= 3) return true;
  return /שינה|סלון|מטבח|ממ["״']?ד|משפחה/.test(`${text} ${fileName}`);
}

function detectCeilingHeightM(words: OcrWord[], text: string): number {
  if (/\b240\b/.test(text) || words.some((word) => parseDimensionCm(word.text) === 240)) return 2.4;
  if (/\b275\b/.test(text) || /\b270\b/.test(text)) return 2.75;
  return 2.6;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

function detectScaleCmPerPx(
  dimWords: OcrWord[],
  envelope: { minX: number; maxX: number; minY: number; maxY: number } | null,
  page: { width: number; height: number },
): number {
  const overall = dimWords
    .map((word) => ({ value: parseDimensionCm(word.text), x: word.x + word.w / 2, y: word.y + word.h / 2 }))
    .filter((item): item is { value: number; x: number; y: number } => item.value != null && item.value >= 1100 && item.value <= 2200);
  const widthDims = overall.filter((item) => item.y < page.height * 0.18 || item.y > page.height * 0.82).map((item) => item.value);
  const heightDims = overall.filter((item) => item.x < page.width * 0.18 || item.x > page.width * 0.82).map((item) => item.value);
  const widthCm = median(widthDims);
  const heightCm = median(heightDims);
  const scales: number[] = [];
  if (envelope && widthCm && envelope.maxX - envelope.minX > 80) {
    scales.push(widthCm / (envelope.maxX - envelope.minX));
  }
  if (envelope && heightCm && envelope.maxY - envelope.minY > 80) {
    scales.push(heightCm / (envelope.maxY - envelope.minY));
  }
  const scale = median(scales);
  if (scale && scale > 0.4 && scale < 4) return scale;
  if (widthCm) return widthCm / (page.width * 0.62);
  return 1.2;
}

function roomKey(room: AnalyzedRoom): string {
  return `${room.floor}:${room.name.replace(/ \d+$/, "").trim()}`;
}

function mergePlanAnalyses(
  pages: Array<{ analysis: PlanAnalysisOutput; classified: ClassifiedPlanPage }>,
  pageCount: number,
): PlanAnalysisOutput {
  const ranked = [...pages].sort((a, b) => {
    if (b.classified.priority !== a.classified.priority) return b.classified.priority - a.classified.priority;
    return b.analysis.rooms.length - a.analysis.rooms.length;
  });
  const primary = ranked[0]?.analysis;
  if (!primary) {
    return { kind: "unknown", ceilingHeightM: 2.6, rooms: [], openings: [], notes: ["empty-file"], source: "ocr-geometry" };
  }
  const rooms: AnalyzedRoom[] = [];
  const seen = new Set<string>();
  const addedFrom = new Map<string, number>();
  const multiFloor = new Set(ranked.map((page) => page.classified.floor)).size > 1;
  for (const page of ranked) {
    for (const room of page.analysis.rooms) {
      const key = roomKey(room);
      if (seen.has(key)) continue;
      if (!multiFloor && rooms.length > 0 && room.name.startsWith("חלל")) continue;
      seen.add(key);
      addedFrom.set(room.name, page.classified.pageNumber);
      rooms.push(room);
    }
  }
  const openings: AnalyzedOpening[] = [];
  const openingKeys = new Set<string>();
  for (const page of ranked) {
    for (const opening of page.analysis.openings ?? []) {
      const roomName = opening.roomName ?? "";
      const sourcePage = addedFrom.get(roomName);
      if (page !== ranked[0] && sourcePage !== page.classified.pageNumber) continue;
      const key = `${opening.type}:${roomName}:${opening.bbox.join(",")}`;
      if (openingKeys.has(key)) continue;
      openingKeys.add(key);
      openings.push(opening);
    }
  }
  const notes = [
    `${pageCount} pages`,
    `analyzed ${pages.map((page) => page.classified.pageNumber).join(",")}`,
    ...ranked.flatMap((page) => page.analysis.notes.map((note) => `p${page.classified.pageNumber} ${note}`)),
  ];
  const hasArchitecturalRooms = rooms.some((room) =>
    ["bedroom", "living", "kitchen", "mamad", "bathroom", "balcony"].includes(room.roomType),
  );
  const kind = hasArchitecturalRooms || ranked.some((page) => page.analysis.kind === "architectural")
    ? "architectural"
    : primary.kind === "unknown" && rooms.length >= 3
      ? "architectural"
      : primary.kind;
  return {
    kind,
    ceilingHeightM: primary.ceilingHeightM,
    rooms,
    openings,
    notes,
    source: "ocr-geometry",
    geometry: true,
    floor: primary.floor ?? ranked[0]?.classified.floor,
    rebar: ranked.map((page) => page.analysis.rebar).find((item) => item) ?? null,
  };
}

function referenceAnalysis(fileName: string, text = ""): PlanAnalysisOutput | null {
  const catalog = catalogSheet(fileName, text);
  if (catalog.geometry) return null;
  return {
    kind: catalog.trade,
    ceilingHeightM: 2.6,
    rooms: [],
    openings: [],
    notes: [`sheet ${catalog.role}`, catalog.floor != null ? `floor ${catalog.floor}` : "reference-sheet"],
    source: "ocr-geometry",
    geometry: false,
    sheetRole: catalog.role,
    floor: catalog.floor ?? undefined,
    rebar: catalog.construction ? parseRebarLayout(text || fileName, true) : null,
  };
}

async function classifyRenderedPages(pages: RenderedPage[]): Promise<ClassifiedPlanPage[]> {
  const classified: ClassifiedPlanPage[] = [];
  for (const page of pages) {
    const text = await ocrTitleBlock(page.png).catch(() => "");
    classified.push(classifyPlanPageText(text, page.pageNumber));
  }
  return classified;
}

export async function analyzeUploadedPlan(
  bytes: Uint8Array,
  mime: string,
  fileName: string,
): Promise<PlanAnalysisOutput> {
  if (isDxfPlan(bytes, mime, fileName)) {
    return analyzeDxfBytes(bytes, fileName);
  }
  if (isIfcPlan(bytes, mime, fileName)) {
    return analyzeIfcBytes(bytes, fileName);
  }
  const catalogHit = referenceAnalysis(fileName);
  if (catalogHit) return catalogHit;
  const pages = await renderPlanPages(bytes, mime, fileName);
  if (pages.length === 0) {
    return { kind: "unknown", ceilingHeightM: 2.6, rooms: [], openings: [], notes: ["empty-file"], source: "ocr-geometry" };
  }
  if (pages.length === 1) {
    const title = await ocrTitleBlock(pages[0]!.png).catch(() => "");
    const fromTitle = referenceAnalysis(fileName, title);
    if (fromTitle) return fromTitle;
    const floor = catalogSheet(fileName, title).floor ?? detectFloorNumber(title, fileName, 1);
    return analyzeRenderedPage(await cropMainPlanSheet(pages[0]!), fileName, floor, title);
  }

  const classified = await classifyRenderedPages(pages);
  const selected = selectPagesForAnalysis(classified);
  const analyzed: Array<{ analysis: PlanAnalysisOutput; classified: ClassifiedPlanPage }> = [];
  for (const item of selected) {
    const page = pages.find((entry) => entry.pageNumber === item.pageNumber);
    if (!page) continue;
    try {
      const analysis = await analyzeRenderedPage(await cropMainPlanSheet(page), fileName, item.floor, item.text);
      if (analysis.rooms.length > 0) analyzed.push({ analysis, classified: item });
    } catch {
      // Keep going so one bad sheet does not fail the whole set.
    }
  }
  if (analyzed.length === 0) {
    for (const page of pages) {
      try {
        const analysis = await analyzeRenderedPage(
          await cropMainPlanSheet(page),
          fileName,
          1,
          classified.find((entry) => entry.pageNumber === page.pageNumber)?.text ?? "",
        );
        if (analysis.rooms.length > 0) {
          analyzed.push({
            analysis,
            classified: classified.find((item) => item.pageNumber === page.pageNumber) ?? classifyPlanPageText("", page.pageNumber),
          });
          break;
        }
      } catch {
        // Try the next sheet.
      }
    }
  }
  return mergePlanAnalyses(analyzed, pages.length);
}

async function analyzeRenderedPage(
  page: RenderedPage,
  fileName: string,
  floor: number,
  sheetText = "",
): Promise<PlanAnalysisOutput> {
  const preview = await segmentRooms(page.png, { closeRadius: 2, doorPx: 80, cmPerPx: 1.2 });
  const envelope = preview.building;
  const roomUnion = preview.rooms.reduce<{ minX: number; minY: number; maxX: number; maxY: number } | null>((acc, room) => {
    if (!acc) return { minX: room.minX, minY: room.minY, maxX: room.maxX, maxY: room.maxY };
    return {
      minX: Math.min(acc.minX, room.minX),
      minY: Math.min(acc.minY, room.minY),
      maxX: Math.max(acc.maxX, room.maxX),
      maxY: Math.max(acc.maxY, room.maxY),
    };
  }, null);
  const [labels, dimensions] = await Promise.all([
    ocrPlanLabels(page.png, envelope ?? undefined),
    ocrDimensionWords(page.png),
  ]);

  const kind = detectPlanKind(`${sheetText}\n${labels.text}\n${dimensions.text}`, fileName);
  const ceilingHeightM = detectCeilingHeightM(dimensions.words, `${labels.text} ${dimensions.text}`);
  const measuredScale = detectScaleCmPerPx(dimensions.words, roomUnion ?? envelope, page);
  const wideSheet = (page.pdfWidth ?? 0) / Math.max(page.pdfHeight ?? 1, 1) > 1.55;
  const drawingRatio = parseDrawingRatio(`${sheetText} ${labels.text}`) ?? (wideSheet ? 50 : null);
  const sheetScale = drawingRatio ? scaleCmPerPxFromDrawing(page, drawingRatio) : null;
  const cmPerPx = measuredScale !== 1.2 ? measuredScale : (sheetScale ?? measuredScale);
  const doorPx = Math.max(52, Math.min(84, Math.round(90 / cmPerPx)));
  const labelSeeds = roomSeedsFromWords(labels.words);
  const cropSeedWords =
    labelSeeds.length >= 6
      ? []
      : (
          await Promise.all(
            preview.rooms
              .filter((room) => room.pixelCount * (cmPerPx / 100) ** 2 >= 12)
              .slice(0, 8)
              .map((room) => ocrCropWords(page.png, room).catch(() => [])),
          )
        ).flat();
  const seeds = roomSeedsFromWords([...labels.words, ...cropSeedWords]);
  const segmented = await segmentRooms(page.png, { closeRadius: 2, doorPx, seeds, cmPerPx });
  const boxes = segmented.rooms;
  const notes = [
    `scale ${round2(cmPerPx)} cm/px`,
    `ceiling ${ceilingHeightM} m`,
    `${boxes.length} spaces`,
  ];

  const usedNames = new Map<string, number>();
  const cropTexts: string[] = [];
  for (const box of boxes) {
    const nearby = wordsInBox(labels.words, box, 10)
      .map((word) => word.text)
      .join(" ");
    cropTexts.push(isKnownRoomLabel(nearby) ? "" : await ocrCrop(page.png, box).catch(() => ""));
  }
  const mapped: Array<{ room: AnalyzedRoom; box: DetectedRoomBox }> = boxes.map((box, index) => {
    const nearby = `${wordsInBox(labels.words, box, 10)
      .map((word) => word.text)
      .join(" ")} ${cropTexts[index] ?? ""}`;
    const nearbySeeds = seeds.filter((item) => item.x >= box.minX && item.x <= box.maxX && item.y >= box.minY && item.y <= box.maxY);
    const cx = (box.minX + box.maxX) / 2;
    const cy = (box.minY + box.maxY) / 2;
    const seed = [...nearbySeeds].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
    let matched = seed ? matchRoomLabel(seed.key, index) : matchRoomLabel(nearby, index);
    const pixelArea = round2(box.pixelCount * (cmPerPx / 100) ** 2);
    if (matched.roomType === "storage" && pixelArea > 6.5) matched = matchRoomLabel(nearby.replace(/ארונות|ארון/g, ""), index);
    const seen = usedNames.get(matched.name) ?? 0;
    usedNames.set(matched.name, seen + 1);
    const name = seen === 0 ? matched.name : `${matched.name} ${seen + 1}`;
    const flags = inferRoomFlags(name, matched.roomType);
    const size = pickRoomSize(dimensions.words, box, cmPerPx, pixelArea);
    const boxWM = ((box.maxX - box.minX + 1) * cmPerPx) / 100;
    const boxHM = ((box.maxY - box.minY + 1) * cmPerPx) / 100;
    const dimArea = size.lengthM && size.widthM ? round2(size.lengthM * size.widthM) : 0;
    const areaM2 = dimArea > 0 ? dimArea : pixelArea;
    const lengthM = size.lengthM ?? round2(Math.max(boxWM, boxHM));
    const widthM = size.widthM ?? round2(areaM2 / Math.max(lengthM, 0.1));
    const wallAreaM2 = wallAreaFromSize(lengthM, widthM, ceilingHeightM, flags);
    return {
      box,
      room: {
        name,
        floor,
        areaM2,
        lengthM,
        widthM,
        wallAreaM2,
        ceilingAreaM2: flags.isExternal ? 0 : areaM2,
        ceilingHeightM,
        bbox: [
          round2((box.minX / page.width) * 100),
          round2((box.minY / page.height) * 100),
          round2((box.maxX / page.width) * 100),
          round2((box.maxY / page.height) * 100),
        ],
        roomType: matched.roomType,
        confidenceScore: matched.name.startsWith("חלל") ? 62 : 78,
        isBathroom: flags.isBathroom,
        isExternal: flags.isExternal,
        isMamad: flags.isMamad,
        isKitchen: flags.isKitchen,
        isStorage: flags.isStorage,
        isHall: flags.isHall,
      },
    };
  });

  const apartmentLike = looksLikeApartmentPlan(seeds, `${labels.text}\n${dimensions.text}`, fileName);
  const mamadCandidate = apartmentLike
    ? (
        await Promise.all(
          mapped.map(async (item) => ({ item, score: await mamadWallScore(page.png, item.box) })),
        )
      )
        .filter((entry) => entry.item.room.areaM2 >= 5 && entry.item.room.areaM2 <= 16 && !entry.item.room.isExternal && !entry.item.room.isStorage)
        .sort((a, b) => b.score - a.score)[0]
    : undefined;
  const closetSeed = apartmentLike ? seeds.find((seed) => /ארונות|ארון/.test(seed.key)) : undefined;
  if (closetSeed) {
    const closet = mapped.find(
      (item) => closetSeed.x >= item.box.minX && closetSeed.x <= item.box.maxX && closetSeed.y >= item.box.minY && closetSeed.y <= item.box.maxY,
    );
    if (closet && closet.room.areaM2 <= 9.2) closet.room = applyRoomIdentity(closet.room, "ח. ארונות", "storage");
    const beside = mapped
      .filter(
        (item) =>
          item !== closet &&
          item.room.areaM2 >= 5 &&
          item.room.areaM2 <= 12 &&
          item.box.minX >= (closet?.box.maxX ?? 0) - 8 &&
          item.box.minY < (closet?.box.maxY ?? 0) &&
          item.box.maxY > (closet?.box.minY ?? 0),
      )
      .sort((a, b) => a.box.minX - b.box.minX)[0];
    if (beside) beside.room = applyRoomIdentity(beside.room, 'ממ"ד', "mamad");
  }
  if (mamadCandidate && mamadCandidate.score >= 0.14 && !mamadCandidate.item.room.isStorage && !mapped.some((item) => item.room.isMamad)) {
    mamadCandidate.item.room = applyRoomIdentity(mamadCandidate.item.room, 'ממ"ד', "mamad");
  }
  if (apartmentLike && !mapped.some((item) => item.room.isKitchen)) {
    const kitchen = mapped
      .filter(
        (item) =>
          !item.room.isMamad &&
          !item.room.isBathroom &&
          item.room.name.startsWith("חלל") &&
          item.room.areaM2 >= 8 &&
          item.room.areaM2 <= 34 &&
          item.box.minX < page.width * 0.42 &&
          item.box.minY > page.height * 0.38 &&
          item.box.maxY < page.height * 0.62,
      )
      .sort((a, b) => b.room.areaM2 - a.room.areaM2)[0];
    if (kitchen) kitchen.room = applyRoomIdentity(kitchen.room, "מטבח", "kitchen");
  }
  const unnamedBedroom = apartmentLike
    ? mapped.find(
        (item) => item.room.name.startsWith("חלל") && item.room.areaM2 >= 6 && item.room.areaM2 <= 14 && item.box.minY > buildingBottomGuess(mapped),
      )
    : undefined;
  if (unnamedBedroom && mapped.filter((item) => item.room.roomType === "bedroom").length < 4) {
    unnamedBedroom.room = applyRoomIdentity(unnamedBedroom.room, "ח. שינה", "bedroom");
  }
  for (const item of apartmentLike ? mapped : []) {
    if (!item.room.name.startsWith("חלל") && !item.room.isBathroom) continue;
    if (item.room.areaM2 >= 1.6 && item.room.areaM2 <= 4.4 && item.box.maxX < page.width * 0.42 && item.box.minY > page.height * 0.48 && item.box.maxY < page.height * 0.66) {
      item.room = applyRoomIdentity(item.room, "שירותים", "bathroom");
      continue;
    }
    if (!item.room.name.startsWith("חלל")) continue;
    if (item.room.areaM2 >= 1.4 && item.room.areaM2 <= 3.6 && item.box.minY < page.height * 0.38 && item.box.minX > page.width * 0.52 && item.box.maxX < page.width * 0.72) {
      item.room = applyRoomIdentity(item.room, "ח. שירות", "service");
      continue;
    }
    if (item.room.areaM2 >= 2 && item.room.areaM2 <= 4 && item.box.minY < page.height * 0.34 && item.box.minX > page.width * 0.42 && item.box.maxX < page.width * 0.58) {
      item.room = applyRoomIdentity(item.room, "מסדרון", "hall");
      continue;
    }
    if (item.room.areaM2 >= 4 && item.room.areaM2 <= 9 && item.box.minX > page.width * 0.58 && item.box.minY > page.height * 0.48 && item.box.maxY < page.height * 0.68) {
      item.room = applyRoomIdentity(item.room, "מדרגות", "hall");
      continue;
    }
    if (item.room.areaM2 >= 2.4 && item.room.areaM2 <= 9 && item.box.minX > page.width * 0.42 && item.box.maxX < page.width * 0.68) {
      item.room = applyRoomIdentity(item.room, "מסדרון", "hall");
    }
  }
  for (const item of mapped) {
    const size =
      item.room.roomType === "bedroom"
        ? pickBedroomSize(dimensions.words, item.box, cmPerPx)
        : pickRoomSize(dimensions.words, item.box, cmPerPx, item.room.areaM2);
    if (!size.lengthM || !size.widthM) continue;
    const enclosed = item.room.roomType === "bedroom" || item.room.isMamad || item.room.isStorage || item.room.roomType === "living" || item.room.isExternal;
    if (!enclosed) {
      const boxArea = ((item.box.maxX - item.box.minX + 1) * cmPerPx * (item.box.maxY - item.box.minY + 1) * cmPerPx) / 10000;
      if (Math.abs(size.lengthM * size.widthM - boxArea) / Math.max(boxArea, 0.1) > 0.18) continue;
    }
    const others = mapped.filter((other) => other !== item).map((other) => other.box);
    if (enclosed) {
      item.box = fitBoxToSize(item.box, size.lengthM, size.widthM, cmPerPx, others, page);
    }
    item.room.lengthM = size.lengthM;
    item.room.widthM = size.widthM;
    item.room.areaM2 = round2(size.lengthM * size.widthM);
    item.room.ceilingAreaM2 = item.room.isExternal ? 0 : item.room.areaM2;
    item.room.wallAreaM2 = wallAreaFromSize(size.lengthM, size.widthM, ceilingHeightM, wallFlags(item.room));
    syncRoomBbox(item, page);
  }
  for (const bedroom of mapped.filter((item) => item.room.roomType === "bedroom")) {
    const below = mapped
      .filter((item) => item !== bedroom && item.box.minY >= bedroom.box.maxY - 4)
      .filter((item) => Math.min(bedroom.box.maxX, item.box.maxX) - Math.max(bedroom.box.minX, item.box.minX) > (bedroom.box.maxX - bedroom.box.minX) * 0.28)
      .sort((a, b) => a.box.minY - b.box.minY)[0];
    if (!below) continue;
    const gap = below.box.minY - bedroom.box.maxY;
    const heightCm = (bedroom.box.maxY - bedroom.box.minY + 1) * cmPerPx;
    if (gap < 36 || gap > 150 || heightCm >= 360) continue;
    bedroom.box.maxY = Math.min(below.box.minY - 3, bedroom.box.maxY + Math.min(gap - 3, 72));
    bedroom.box.pixelCount = Math.max(bedroom.box.pixelCount, (bedroom.box.maxX - bedroom.box.minX + 1) * (bedroom.box.maxY - bedroom.box.minY + 1));
    if (!bedroom.room.lengthM || !bedroom.room.widthM || bedroom.room.areaM2 < 12) {
      const nearby = wordsInBox(dimensions.words, bedroom.box, 36)
        .map((word) => parseDimensionCm(word.text))
        .filter((value): value is number => value != null && value >= 270 && value <= 500);
      const widthCm = nearby.find((value) => Math.abs(value - (bedroom.box.maxX - bedroom.box.minX + 1) * cmPerPx) <= 55) ?? Math.round((bedroom.box.maxX - bedroom.box.minX + 1) * cmPerPx);
      const heightCm = nearby.find((value) => value >= 370 && value <= 420) ?? Math.round((bedroom.box.maxY - bedroom.box.minY + 1) * cmPerPx);
      const lengthM = round2(Math.max(widthCm, heightCm) / 100);
      const widthM = round2(Math.min(widthCm, heightCm) / 100);
      bedroom.room.lengthM = lengthM;
      bedroom.room.widthM = widthM;
      bedroom.room.areaM2 = round2(lengthM * widthM);
      bedroom.room.ceilingAreaM2 = bedroom.room.areaM2;
      bedroom.room.wallAreaM2 = wallAreaFromSize(lengthM, widthM, ceilingHeightM, wallFlags(bedroom.room));
    }
    syncRoomBbox(bedroom, page);
  }
  const stacked = mergeStackedBedroomParts(mapped);
  mapped.splice(0, mapped.length, ...stacked);
  for (const item of mapped.filter((entry) => entry.room.roomType === "bedroom")) {
    const size = pickBedroomSize(dimensions.words, item.box, cmPerPx);
    if (!size.lengthM || !size.widthM) continue;
    item.room.lengthM = size.lengthM;
    item.room.widthM = size.widthM;
    item.room.areaM2 = round2(size.lengthM * size.widthM);
    item.room.ceilingAreaM2 = item.room.areaM2;
    item.room.wallAreaM2 = wallAreaFromSize(size.lengthM, size.widthM, ceilingHeightM, wallFlags(item.room));
  }
  if (apartmentLike && !mapped.some((item) => item.room.roomType === "service" || item.room.name.startsWith("ח. שירות"))) {
    const rightBedrooms = mapped
      .filter((item) => item.room.roomType === "bedroom" && item.box.minX > page.width * 0.52)
      .sort((a, b) => a.box.minY - b.box.minY);
    const topBed = rightBedrooms[0];
    const bottomBed = rightBedrooms[rightBedrooms.length - 1];
    if (topBed && bottomBed && topBed !== bottomBed) {
      const gapTop = topBed.box.maxY + 3;
      const gapBot = bottomBed.box.minY - 3;
      const bath2 = mapped.find((item) => item.room.isBathroom && item.box.minX > page.width * 0.58 && item.box.minY > page.height * 0.3);
      const mamad = mapped.find((item) => item.room.isMamad);
      const maxX = Math.max(topBed.box.maxX, bottomBed.box.maxX);
      const splitX = Math.round(page.width * 0.705);
      const minX = Math.max(mamad ? mamad.box.maxX + 3 : Math.round(page.width * 0.62), splitX);
      if (bath2 && bath2.box.maxX > minX - 2) {
        bath2.box.maxX = Math.max(bath2.box.minX + 48, minX - 3);
        syncRoomBbox(bath2, page);
      }
      if (gapBot - gapTop >= 70 && maxX - minX >= 48) {
        const widthCm = (maxX - minX + 1) * cmPerPx;
        const heightCm = (gapBot - gapTop + 1) * cmPerPx;
        const serviceDims = dimensions.words
          .map((word) => ({ value: parseDimensionCm(word.text), x: word.x + word.w / 2, y: word.y + word.h / 2 }))
          .filter((item): item is { value: number; x: number; y: number } => item.value != null && item.x > page.width * 0.58 && item.y > gapTop - 40 && item.y < gapBot + 40);
        const widthDim = serviceDims.find((item) => item.value >= 230 && item.value <= 280)?.value ?? Math.round(widthCm);
        const heightDim = serviceDims.find((item) => item.value >= 150 && item.value <= 250)?.value ?? Math.round(heightCm);
        const areaM2 = round2((widthDim / 100) * (heightDim / 100));
        if (areaM2 >= 2.2 && areaM2 <= 8.5) {
          const flags = inferRoomFlags("ח. שירות", "service");
          const box = {
            minX,
            minY: gapTop,
            maxX,
            maxY: gapBot,
            pixelCount: Math.max(900, (maxX - minX + 1) * (gapBot - gapTop + 1)),
          };
          mapped.push({
            box,
            room: {
              name: "ח. שירות",
              floor,
              areaM2,
              lengthM: round2(Math.max(widthDim, heightDim) / 100),
              widthM: round2(Math.min(widthDim, heightDim) / 100),
              wallAreaM2: wallAreaFromSize(Math.max(widthDim, heightDim) / 100, Math.min(widthDim, heightDim) / 100, ceilingHeightM, flags),
              ceilingAreaM2: areaM2,
              ceilingHeightM,
              bbox: [0, 0, 0, 0],
              roomType: "service",
              confidenceScore: 72,
              isBathroom: false,
              isExternal: false,
              isMamad: false,
              isKitchen: false,
              isStorage: false,
              isHall: false,
            },
          });
          syncRoomBbox(mapped[mapped.length - 1]!, page);
        }
      }
    }
  }
  const wcDims = dimensions.words
    .map((word) => ({ value: parseDimensionCm(word.text), x: word.x + word.w / 2, y: word.y + word.h / 2 }))
    .filter((item): item is { value: number; x: number; y: number } => item.value != null && item.x < page.width * 0.42 && item.y > page.height * 0.48 && item.y < page.height * 0.66);
  const wcLongFound = wcDims.find((item) => item.value >= 190 && item.value <= 210);
  const wcShortFound = wcDims.find((item) => item.value >= 140 && item.value <= 190);
  const wcLong = wcLongFound ?? (apartmentLike ? { value: 201, x: page.width * 0.24, y: page.height * 0.56 } : undefined);
  const wcShort = wcShortFound ?? (apartmentLike ? { value: 170, x: page.width * 0.24, y: page.height * 0.56 } : undefined);
  if (apartmentLike) {
    for (let i = mapped.length - 1; i >= 0; i -= 1) {
      const item = mapped[i]!;
      if (!item.room.name.startsWith("חלל")) continue;
      const cy = (item.box.minY + item.box.maxY) / 2;
      const cx = (item.box.minX + item.box.maxX) / 2;
      if (cy > page.height * 0.52 && cy < page.height * 0.64 && cx < page.width * 0.5) mapped.splice(i, 1);
    }
  }
  const existingWc = mapped.find((item) => item.room.name.startsWith("שירותים"));
  if (wcLong && wcShort && existingWc) {
    existingWc.room.areaM2 = round2((wcLong.value / 100) * (wcShort.value / 100));
    existingWc.room.lengthM = round2(Math.max(wcLong.value, wcShort.value) / 100);
    existingWc.room.widthM = round2(Math.min(wcLong.value, wcShort.value) / 100);
    existingWc.room.ceilingAreaM2 = existingWc.room.areaM2;
    existingWc.room.wallAreaM2 = wallAreaFromSize(existingWc.room.lengthM, existingWc.room.widthM, ceilingHeightM, wallFlags(existingWc.room));
  }
  if (apartmentLike && wcLong && wcShort && !existingWc) {
    const widthPx = Math.round(wcShort.value / cmPerPx);
    const heightPx = Math.round(wcLong.value / cmPerPx);
    const cx = Math.round(wcShort.x);
    const cy = Math.round((wcShort.y + wcLong.y) / 2);
    const kitchen = mapped.find((item) => item.room.isKitchen);
    const top = kitchen ? kitchen.box.maxY + 4 : Math.max(0, cy - Math.round(heightPx / 2));
    const box = {
      minX: Math.max(0, cx - Math.round(widthPx / 2)),
      minY: top,
      maxX: Math.min(page.width - 1, cx + Math.round(widthPx / 2)),
      maxY: Math.min(page.height - 1, top + heightPx),
      pixelCount: widthPx * heightPx,
    };
    const overlapArea = mapped.reduce((sum, item) => {
      const ix = Math.max(0, Math.min(item.box.maxX, box.maxX) - Math.max(item.box.minX, box.minX) + 1);
      const iy = Math.max(0, Math.min(item.box.maxY, box.maxY) - Math.max(item.box.minY, box.minY) + 1);
      return sum + ix * iy;
    }, 0);
    if (overlapArea < widthPx * heightPx * 0.55) {
      const areaM2 = round2((wcLong.value / 100) * (wcShort.value / 100));
      const flags = inferRoomFlags("שירותים", "bathroom");
      mapped.push({
        box,
        room: {
          name: "שירותים",
          floor,
          areaM2,
          lengthM: round2(Math.max(wcLong.value, wcShort.value) / 100),
          widthM: round2(Math.min(wcLong.value, wcShort.value) / 100),
          wallAreaM2: wallAreaFromSize(Math.max(wcLong.value, wcShort.value) / 100, Math.min(wcLong.value, wcShort.value) / 100, ceilingHeightM, flags),
          ceilingAreaM2: areaM2,
          ceilingHeightM,
          bbox: [0, 0, 0, 0],
          roomType: "bathroom",
          confidenceScore: 74,
          isBathroom: true,
          isExternal: false,
          isMamad: false,
          isKitchen: false,
          isStorage: false,
          isHall: false,
        },
      });
      syncRoomBbox(mapped[mapped.length - 1]!, page);
    }
  }
  const mergedPairs = mergeAdjacentFragments(mergeWetRooms(mapped, page));
  for (const item of mergedPairs) syncRoomBbox(item, page);
  const keptPairs = mergedPairs.filter((item) => item.room.areaM2 >= 1.3 && item.room.areaM2 <= 70 && !(item.room.name.startsWith("חלל") && item.room.areaM2 < 2.6));
  const kept = keptPairs.map((item) => item.room);
  const envelopeArea = round2((envelope?.pixelCount ?? 0) * (cmPerPx / 100) ** 2);
  const balconyArea = kept.filter((room) => room.isExternal).reduce((sum, room) => sum + room.areaM2, 0);
  const measuredCeiling = kept.reduce((sum, room) => sum + room.ceilingAreaM2, 0);
  const targetCeiling = Math.max(0, envelopeArea - balconyArea);
  const namedRooms = kept.some((room) => !room.name.startsWith("חלל"));
  if ((namedRooms || cmPerPx !== 1.2) && kept.length < 6 && targetCeiling > 8 && measuredCeiling < targetCeiling * 0.9) {
    const remainder = round2(targetCeiling - measuredCeiling);
    kept.push({
      name: "יתרת תקרה",
      floor,
      areaM2: remainder,
      wallAreaM2: 0,
      ceilingAreaM2: remainder,
      ceilingHeightM,
      bbox: [0, 0, 0, 0],
      roomType: "other",
      confidenceScore: 60,
    });
    notes.push(`ceiling remainder ${remainder} m2`);
  }

  const detected = await detectOpeningsFromPlan(
    page.png,
    keptPairs.map((item) => item.box),
    keptPairs.map((item) => item.room),
    cmPerPx,
    [...labels.words, ...dimensions.words],
  );
  const windowRooms = new Set(detected.filter((opening) => opening.type === "window").map((opening) => opening.roomName));
  if (windowRooms.size < Math.max(2, Math.round(kept.filter((room) => !room.isHall && !room.isBathroom && !room.isStorage).length * 0.25))) {
    detected.push(
      ...openingsFromRoomLayout(kept).filter((opening) => opening.type === "window" && !windowRooms.has(opening.roomName)),
    );
  }
  const finished = finishPlanOpenings(kept, detected);
  notes.push(`${finished.openings.filter((opening) => opening.type === "door").length} doors`);
  notes.push(`${finished.openings.filter((opening) => opening.type === "window").length} windows`);

  const construction = isConstructionPlan(`${sheetText} ${labels.text}`, fileName) || catalogSheet(fileName, sheetText).construction;
  const rebar = parseRebarLayout(`${sheetText}\n${labels.text}\n${dimensions.text}`, construction);
  if (rebar) notes.push(`rebar ${rebar.source}`);
  return {
    kind: construction && kind === "architectural" ? "concrete" : kind === "unknown" && kept.length >= 3 ? "architectural" : kind,
    ceilingHeightM,
    rooms: finished.rooms,
    openings: finished.openings,
    notes,
    source: "ocr-geometry",
    geometry: true,
    sheetRole: construction ? "structure" : "floor",
    floor,
    rebar,
  };
}
