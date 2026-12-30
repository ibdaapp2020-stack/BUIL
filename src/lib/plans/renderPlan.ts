import { createCanvas } from "@napi-rs/canvas";

const MAX_PAGES = 4;
const RENDER_SCALE = 2;

export interface RenderedPage {
  png: Buffer;
  width: number;
  height: number;
}

function isPdf(bytes: Uint8Array, mime: string, fileName: string): boolean {
  const mimeLower = mime.toLowerCase();
  return mimeLower.includes("pdf") || fileName.toLowerCase().endsWith(".pdf") || (bytes[0] === 0x25 && bytes[1] === 0x50);
}

export async function renderPlanPages(bytes: Uint8Array, mime: string, fileName: string): Promise<RenderedPage[]> {
  if (!isPdf(bytes, mime, fileName)) {
    const sharp = (await import("sharp")).default;
    const png = await sharp(Buffer.from(bytes)).rotate().png().toBuffer();
    const meta = await sharp(png).metadata();
    return [{ png, width: meta.width ?? 0, height: meta.height ?? 0 }];
  }

  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({ data: bytes, disableFontFace: true }).promise;
  const pages: RenderedPage[] = [];
  const count = Math.min(doc.numPages, MAX_PAGES);
  for (let i = 1; i <= count; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: RENDER_SCALE });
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
    });
  }
  return pages;
}
