import sharp from "sharp";
import type { RenderedPage } from "./renderPlan";

interface Band {
  start: number;
  end: number;
  ink: number;
}

function columnInk(data: Buffer, width: number, height: number, bands: number): number[] {
  const ink = Array.from({ length: bands }, () => 0);
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if ((data[y * width + x] ?? 255) < 180) {
        ink[Math.min(bands - 1, Math.floor((x / width) * bands))] += 1;
      }
    }
  }
  return ink;
}

function contentBands(ink: number[]): Band[] {
  const peak = Math.max(...ink, 1);
  const sorted = [...ink].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? peak;
  const floor = Math.max(peak * 0.16, median * 0.28);
  const bands: Band[] = [];
  let start = -1;
  for (let i = 0; i <= ink.length; i += 1) {
    const active = i < ink.length && (ink[i] ?? 0) >= floor;
    if (active && start < 0) start = i;
    if (!active && start >= 0) {
      bands.push({
        start,
        end: i,
        ink: ink.slice(start, i).reduce((sum, value) => sum + value, 0),
      });
      start = -1;
    }
  }
  return bands;
}

function mergeNearbyBands(bands: Band[]): Band[] {
  const merged: Band[] = [];
  for (const band of bands) {
    const prev = merged.at(-1);
    if (prev && band.start - prev.end <= 1) {
      prev.end = band.end;
      prev.ink += band.ink;
    } else {
      merged.push({ ...band });
    }
  }
  return merged;
}

function expandPlanBand(band: Band, ink: number[], floor: number, bandCount: number): Band {
  let start = band.start;
  let end = band.end;
  while (start > 0 && (ink[start - 1] ?? 0) >= floor * 0.45) start -= 1;
  while (end < bandCount && (ink[end] ?? 0) >= floor * 0.45) end += 1;
  return { start, end, ink: band.ink };
}

function isTitleBand(band: Band, bandCount: number): boolean {
  const width = band.end - band.start;
  const nearEdge = band.start <= 2 || band.end >= bandCount - 2;
  return nearEdge && width <= Math.max(4, Math.round(bandCount * 0.18));
}

async function thickWallScore(png: Buffer, left: number, width: number, height: number): Promise<number> {
  const crop = await sharp(png).extract({ left, top: 0, width, height }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const data = crop.data;
  const w = crop.info.width;
  const h = crop.info.height;
  let thick = 0;
  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      if ((data[y * w + x] ?? 255) >= 110) continue;
      let dark = 0;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if ((data[(y + dy) * w + (x + dx)] ?? 255) < 110) dark += 1;
        }
      }
      if (dark >= 14) thick += 1;
    }
  }
  return thick;
}

export async function cropMainPlanSheet(page: RenderedPage): Promise<RenderedPage> {
  page = await trimTitleStrip(page, "right");
  page = await trimTitleStrip(page, "left");
  if (page.width / Math.max(page.height, 1) < 1.2 && page.width < 1800) return enlargePlan(page);
  const { data, info } = await sharp(page.png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const bands = 40;
  const ink = columnInk(data, info.width, info.height, bands);
  const peak = Math.max(...ink, 1);
  const sortedInk = [...ink].sort((a, b) => a - b);
  const medianInk = sortedInk[Math.floor(sortedInk.length / 2)] ?? peak;
  const floor = Math.max(peak * 0.16, medianInk * 0.28);
  const regions = contentBands(ink).filter((band) => !isTitleBand(band, bands));
  if (regions.length === 0) return enlargePlan(page);
  const scored = await Promise.all(
    regions.map(async (band) => {
      const left = Math.round((band.start / bands) * page.width);
      const right = Math.min(page.width, Math.round((band.end / bands) * page.width));
      const width = Math.max(32, right - left);
      const wallScore = await thickWallScore(page.png, left, width, page.height);
      return { band, left, width, score: wallScore / Math.max(width, 1) };
    }),
  );
  const best = scored.sort((a, b) => b.score - a.score || b.width - a.width)[0];
  if (!best || best.width >= page.width * 0.92) return enlargePlan(page);
  const expanded = expandPlanBand(best.band, ink, floor, bands);
  const left0 = Math.round((expanded.start / bands) * page.width);
  const right0 = Math.min(page.width, Math.round((expanded.end / bands) * page.width));
  const pad = Math.round(page.width * 0.02);
  const left = Math.max(0, left0 - pad);
  const width = Math.min(page.width - left, right0 - left0 + pad * 2);
  const png = await sharp(page.png).extract({ left, top: 0, width, height: page.height }).png().toBuffer();
  return enlargePlan({ ...page, png, width, height: page.height });
}

async function trimTitleStrip(page: RenderedPage, side: "left" | "right"): Promise<RenderedPage> {
  const { data, info } = await sharp(page.png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const bands = 24;
  const ink = columnInk(data, info.width, info.height, bands);
  const edge = side === "right" ? ink.slice(-4) : ink.slice(0, 4);
  const inner = side === "right" ? ink.slice(0, -4) : ink.slice(4);
  const edgePeak = Math.max(...edge, 0);
  const innerMedian = [...inner].sort((a, b) => a - b)[Math.floor(inner.length / 2)] ?? 0;
  if (edgePeak < innerMedian * 1.35) return page;
  let cut = side === "right" ? bands - 4 : 4;
  if (side === "right") {
    for (let i = bands - 5; i >= Math.floor(bands * 0.62); i -= 1) {
      if ((ink[i] ?? 0) <= innerMedian * 0.72) {
        cut = i + 1;
        break;
      }
    }
    if (cut >= bands - 1) return page;
    const width = Math.max(32, Math.round((cut / bands) * page.width));
    if (width >= page.width * 0.94) return page;
    const png = await sharp(page.png).extract({ left: 0, top: 0, width, height: page.height }).png().toBuffer();
    return { ...page, png, width, height: page.height };
  }
  for (let i = 5; i <= Math.ceil(bands * 0.38); i += 1) {
    if ((ink[i] ?? 0) <= innerMedian * 0.72) {
      cut = i;
      break;
    }
  }
  if (cut <= 1) return page;
  const left = Math.min(page.width - 32, Math.round((cut / bands) * page.width));
  if (left <= page.width * 0.06) return page;
  const width = page.width - left;
  const png = await sharp(page.png).extract({ left, top: 0, width, height: page.height }).png().toBuffer();
  return { ...page, png, width, height: page.height };
}

async function enlargePlan(page: RenderedPage): Promise<RenderedPage> {
  if (page.width >= 1400) return page;
  const scale = 1400 / page.width;
  const width = 1400;
  const height = Math.max(32, Math.round(page.height * scale));
  const png = await sharp(page.png).resize({ width, height }).png().toBuffer();
  return {
    ...page,
    png,
    width,
    height,
    renderScale: (page.renderScale ?? 1) * scale,
  };
}
