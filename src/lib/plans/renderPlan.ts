import path from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";

const MAX_PAGES = 16;
const RENDER_SCALE = 2;
const MAX_RENDER_EDGE = 3200;

export function planRenderScale(width: number, height: number): number {
  const longest = Math.max(width, height);
  if (!(longest > 0)) return RENDER_SCALE;
  return Math.min(RENDER_SCALE, MAX_RENDER_EDGE / longest);
}

export interface RenderedPage {
  png: Buffer;
  width: number;
  height: number;
  pageNumber: number;
  pdfWidth?: number;
  pdfHeight?: number;
  renderScale?: number;
}

export function scaleCmPerPxFromDrawing(page: RenderedPage, ratio: number): number | null {
  if (!(ratio > 0) || !(page.renderScale && page.renderScale > 0)) return null;
  const cmPerPx = ((2.54 / 72) / page.renderScale) * ratio;
  return cmPerPx > 0.3 && cmPerPx < 12 ? cmPerPx : null;
}

export function parseDrawingRatio(text: string): number | null {
  const match = text.match(/1\s*[:/]\s*(\d{2,3})/);
  if (!match?.[1]) return null;
  const ratio = Number(match[1]);
  return ratio >= 20 && ratio <= 200 ? ratio : null;
}

function isPdf(bytes: Uint8Array, mime: string, fileName: string): boolean {
  const mimeLower = mime.toLowerCase();
  return mimeLower.includes("pdf") || fileName.toLowerCase().endsWith(".pdf") || (bytes[0] === 0x25 && bytes[1] === 0x50);
}

function pdfWorkerSrc(): string {
  return pathToFileURL(path.join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")).href;
}

async function loadPdfDocument(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc();
  return pdfjs.getDocument({
    data: bytes,
    disableFontFace: true,
    useSystemFonts: true,
  }).promise;
}

export async function renderPlanPages(bytes: Uint8Array, mime: string, fileName: string): Promise<RenderedPage[]> {
  if (!isPdf(bytes, mime, fileName)) {
    const sharp = (await import("sharp")).default;
    const rotated = sharp(Buffer.from(bytes)).rotate();
    const meta = await rotated.metadata();
    const scale = planRenderScale(meta.width ?? 0, meta.height ?? 0);
    const png =
      scale < 1
        ? await rotated
            .resize({
              width: Math.max(1, Math.round((meta.width ?? 1) * scale)),
              height: Math.max(1, Math.round((meta.height ?? 1) * scale)),
              fit: "inside",
            })
            .png()
            .toBuffer()
        : await rotated.png().toBuffer();
    const sized = await sharp(png).metadata();
    return [{ png, width: sized.width ?? 0, height: sized.height ?? 0, pageNumber: 1, renderScale: 1 }];
  }

  const doc = await loadPdfDocument(bytes);
  const pages: RenderedPage[] = [];
  const count = Math.min(doc.numPages, MAX_PAGES);
  for (let i = 1; i <= count; i += 1) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const renderScale = planRenderScale(base.width, base.height);
    const viewport = page.getViewport({ scale: renderScale });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext("2d");
    await page.render({
      canvas: canvas as never,
      canvasContext: ctx as never,
      viewport,
    }).promise;
    pages.push({
      png: canvas.toBuffer("image/png"),
      width: canvas.width,
      height: canvas.height,
      pageNumber: i,
      pdfWidth: base.width,
      pdfHeight: base.height,
      renderScale,
    });
  }
  return pages;
}
