import { inferRoomFlags, wallAreaFromSize } from "@/lib/calculations/calculations/room-metrics";
import { ocrCrop, ocrImage, parseDimensionCm, redDimensionMask } from "./ocrPlan";
import { detectPlanKind, matchRoomLabel } from "./roomLabels";
import { renderPlanPages } from "./renderPlan";
import { segmentRooms } from "./segmentRooms";
import type { AnalyzedRoom, OcrWord, PlanAnalysisOutput } from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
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
): { lengthM?: number; widthM?: number } {
  const dims = wordsInBox(words, box, 22)
    .map((word) => parseDimensionCm(word.text))
    .filter((value): value is number => value != null && value >= 80 && value <= 900);
  if (dims.length === 0) return {};
  const pixelW = (box.maxX - box.minX + 1) * cmPerPx;
  const pixelH = (box.maxY - box.minY + 1) * cmPerPx;
  const unique = [...new Set(dims)];
  let best: { lengthM: number; widthM: number; score: number } | null = null;
  for (const a of unique) {
    for (const b of unique) {
      if (a === b && unique.length > 1) continue;
      const long = Math.max(a, b);
      const short = Math.min(a, b);
      const longErr = Math.abs(long - Math.max(pixelW, pixelH));
      const shortErr = Math.abs(short - Math.min(pixelW, pixelH));
      const score = longErr + shortErr;
      if (longErr > 45 || shortErr > 45) continue;
      if (!best || score < best.score) best = { lengthM: long / 100, widthM: short / 100, score };
    }
  }
  if (!best) return {};
  const matchedArea = best.lengthM * best.widthM;
  const boxArea = (pixelW / 100) * (pixelH / 100);
  if (boxArea > 0 && Math.abs(matchedArea - boxArea) / boxArea > 0.22) return {};
  return { lengthM: round2(best.lengthM), widthM: round2(best.widthM) };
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

export async function analyzeUploadedPlan(
  bytes: Uint8Array,
  mime: string,
  fileName: string,
): Promise<PlanAnalysisOutput> {
  const pages = await renderPlanPages(bytes, mime, fileName);
  const page = pages[0];
  if (!page) {
    return { kind: "unknown", ceilingHeightM: 2.6, rooms: [], notes: ["empty-file"], source: "ocr-geometry" };
  }

  const [preview, labels, dimensions] = await Promise.all([
    segmentRooms(page.png, { closeRadius: 4, doorPx: 0 }),
    ocrImage(page.png, "heb+eng"),
    redDimensionMask(page.png).then(async (mask) => {
      const ocr = await ocrImage(mask, "eng");
      return {
        text: ocr.text,
        words: ocr.words.map((word) => ({
          ...word,
          x: word.x / 2,
          y: word.y / 2,
          w: word.w / 2,
          h: word.h / 2,
        })),
      };
    }),
  ]);

  const kind = detectPlanKind(`${labels.text}\n${dimensions.text}`, fileName);
  const ceilingHeightM = detectCeilingHeightM(dimensions.words, `${labels.text} ${dimensions.text}`);
  const envelope = [...preview.rooms].sort((a, b) => b.pixelCount - a.pixelCount)[0] ?? preview.building;
  const cmPerPx = detectScaleCmPerPx(dimensions.words, envelope, page);
  const doorPx = Math.max(42, Math.min(88, Math.round(90 / cmPerPx)));
  const { rooms: boxes } = await segmentRooms(page.png, { closeRadius: 4, doorPx });
  const notes = [
    `scale ${round2(cmPerPx)} cm/px`,
    `ceiling ${ceilingHeightM} m`,
    `${boxes.length} spaces`,
  ];

  const usedNames = new Map<string, number>();
  const cropTexts = await Promise.all(boxes.map((box) => ocrCrop(page.png, box).catch(() => "")));
  const rooms: AnalyzedRoom[] = boxes.map((box, index) => {
    const nearby = `${wordsInBox(labels.words, box, 28)
      .map((word) => word.text)
      .join(" ")} ${cropTexts[index] ?? ""}`;
    const matched = matchRoomLabel(nearby, index);
    const seen = usedNames.get(matched.name) ?? 0;
    usedNames.set(matched.name, seen + 1);
    const name = seen === 0 ? matched.name : `${matched.name} ${seen + 1}`;
    const flags = inferRoomFlags(name, matched.roomType);
    const size = pickRoomSize(dimensions.words, box, cmPerPx);
    const boxWM = ((box.maxX - box.minX + 1) * cmPerPx) / 100;
    const boxHM = ((box.maxY - box.minY + 1) * cmPerPx) / 100;
    const boxArea = round2(boxWM * boxHM);
    const areaM2 = size.lengthM && size.widthM ? round2(size.lengthM * size.widthM) : boxArea;
    const lengthM = size.lengthM ?? round2(Math.max(boxWM, boxHM));
    const widthM = size.widthM ?? round2(Math.min(boxWM, boxHM));
    const wallAreaM2 = wallAreaFromSize(lengthM, widthM, ceilingHeightM, flags);
    return {
      name,
      floor: 1,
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
    };
  });

  const kept = rooms.filter((room) => room.areaM2 >= 1.2 && room.areaM2 <= 55);
  const envelopeArea = round2((envelope?.pixelCount ?? 0) * (cmPerPx / 100) ** 2);
  const balconyArea = kept.filter((room) => room.isExternal).reduce((sum, room) => sum + room.areaM2, 0);
  const measuredCeiling = kept.reduce((sum, room) => sum + room.ceilingAreaM2, 0);
  const targetCeiling = Math.max(0, envelopeArea - balconyArea);
  if (targetCeiling > 8 && measuredCeiling < targetCeiling * 0.9) {
    const remainder = round2(targetCeiling - measuredCeiling);
    kept.push({
      name: "יתרת תקרה",
      floor: 1,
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

  return {
    kind: kind === "unknown" && kept.length >= 3 ? "architectural" : kind,
    ceilingHeightM,
    rooms: kept,
    notes,
    source: "ocr-geometry",
  };
}
