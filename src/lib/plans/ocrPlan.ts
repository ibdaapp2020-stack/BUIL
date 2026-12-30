import { createWorker, type Worker } from "tesseract.js";
import sharp from "sharp";
import os from "os";
import path from "path";
import type { OcrWord } from "./types";

let workerPromise: Promise<Worker> | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await createWorker("heb+eng", 1, {
        cachePath: path.join(os.tmpdir(), "kammut-tess"),
      });
      await worker.setParameters({ user_defined_dpi: "200" });
      return worker;
    })().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

function wordsFromResult(data: {
  blocks?: Array<{
    paragraphs?: Array<{
      lines?: Array<{
        words?: Array<{ text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }>;
      }>;
    }>;
  }> | null;
}): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of data.blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        for (const word of line.words ?? []) {
          const text = word.text.trim();
          if (!text) continue;
          words.push({
            text,
            confidence: word.confidence,
            x: word.bbox.x0,
            y: word.bbox.y0,
            w: word.bbox.x1 - word.bbox.x0,
            h: word.bbox.y1 - word.bbox.y0,
          });
        }
      }
    }
  }
  return words;
}

export async function ocrCrop(png: Buffer, box: { minX: number; minY: number; maxX: number; maxY: number }): Promise<string> {
  const meta = await sharp(png).metadata();
  const left = Math.max(0, Math.min(box.minX, (meta.width ?? 1) - 1));
  const top = Math.max(0, Math.min(box.minY, (meta.height ?? 1) - 1));
  const width = Math.max(1, Math.min(box.maxX - box.minX + 1, (meta.width ?? 1) - left));
  const height = Math.max(1, Math.min(box.maxY - box.minY + 1, (meta.height ?? 1) - top));
  if (width < 16 || height < 16) return "";
  const crop = await sharp(png)
    .extract({ left, top, width, height })
    .resize({ width: Math.min(900, Math.max(32, width * 2)) })
    .grayscale()
    .normalize()
    .png()
    .toBuffer();
  const result = await ocrImage(crop, "heb+eng");
  return result.text;
}

export async function ocrImage(png: Buffer, langs: "heb+eng" | "eng" = "heb+eng"): Promise<{ text: string; words: OcrWord[] }> {
  const worker = langs === "heb+eng" ? await getWorker() : await createWorker("eng", 1, { cachePath: path.join(os.tmpdir(), "kammut-tess") });
  try {
    if (langs === "eng") await worker.setParameters({ user_defined_dpi: "200" });
    const result = await worker.recognize(png, {}, { text: true, blocks: true });
    return { text: result.data.text ?? "", words: wordsFromResult(result.data) };
  } finally {
    if (langs === "eng") await worker.terminate();
  }
}

/** Keep red dimension ink and drop walls so measurements OCR more reliably. */
export async function redDimensionMask(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < info.width * info.height; i += 1) {
    const r = data[i * info.channels] ?? 0;
    const g = data[i * info.channels + 1] ?? 0;
    const b = data[i * info.channels + 2] ?? 0;
    const red = r > 120 && r > g + 30 && r > b + 30;
    out[i] = red ? 0 : 255;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } })
    .resize({ width: info.width * 2 })
    .png()
    .toBuffer();
}

export async function terminateOcr(): Promise<void> {
  if (!workerPromise) return;
  const worker = await workerPromise.catch(() => null);
  workerPromise = null;
  if (worker) await worker.terminate();
}

export function parseDimensionCm(text: string): number | null {
  const digits = text.replace(/[^\d]/g, "");
  if (!/^\d{2,4}$/.test(digits)) return null;
  const value = Number(digits);
  if (value < 20 || value > 4000) return null;
  return value;
}
