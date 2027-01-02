import { createWorker, PSM, type Worker } from "tesseract.js";
import sharp from "sharp";
import os from "os";
import path from "path";
import type { OcrWord } from "./types";

const MAX_OCR_EDGE = 2800;

let workerPromise: Promise<Worker> | null = null;
let ocrChain: Promise<unknown> = Promise.resolve();

function enqueueOcr<T>(task: () => Promise<T>): Promise<T> {
  const run = ocrChain.then(task, task);
  ocrChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function fitOcrScale(width: number, height: number, preferred: number): number {
  const longest = Math.max(width, height) * preferred;
  if (!(longest > MAX_OCR_EDGE)) return preferred;
  return MAX_OCR_EDGE / Math.max(width, height, 1);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await withTimeout(
        createWorker("heb+eng", 1, {
          cachePath: path.join(os.tmpdir(), "kammut-tess"),
        }),
        90000,
        "OCR_WORKER_TIMEOUT",
      );
      await worker.setParameters({
        user_defined_dpi: "300",
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      });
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
  return enqueueOcr(async () => {
    const worker = await getWorker();
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: "300" });
    try {
      const result = await withTimeout(worker.recognize(crop, {}, { text: true, blocks: true }), 60000, "OCR_TIMEOUT");
      return result.data.text ?? "";
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: "300" });
    }
  });
}

export async function ocrCropWords(
  png: Buffer,
  box: { minX: number; minY: number; maxX: number; maxY: number },
): Promise<OcrWord[]> {
  const result = await ocrPlanLabels(png, box);
  return result.words;
}

export async function ocrTitleBlock(png: Buffer): Promise<string> {
  const meta = await sharp(png).metadata();
  const width = meta.width ?? 1;
  const height = meta.height ?? 1;
  const left = await ocrPlanLabels(png, {
    minX: 0,
    minY: 0,
    maxX: Math.max(32, Math.round(width * 0.24)),
    maxY: height - 1,
  });
  const right = await ocrPlanLabels(png, {
    minX: Math.max(0, Math.round(width * 0.76)),
    minY: 0,
    maxX: width - 1,
    maxY: height - 1,
  });
  const bottom = await ocrPlanLabels(png, {
    minX: 0,
    minY: Math.max(0, Math.round(height * 0.78)),
    maxX: width - 1,
    maxY: height - 1,
  });
  return `${left.text}\n${right.text}\n${bottom.text}`;
}

async function ocrPreparedRegion(
  png: Buffer,
  left: number,
  top: number,
  width: number,
  height: number,
): Promise<{ text: string; words: OcrWord[] }> {
  const scale = fitOcrScale(width, height, width < 1400 ? 2 : 1.6);
  const prepared = await sharp(png)
    .extract({ left, top, width, height })
    .grayscale()
    .normalize()
    .resize({ width: Math.max(32, Math.round(width * scale)) })
    .png()
    .toBuffer();
  const result = await ocrImage(prepared, "heb+eng");
  return {
    text: result.text,
    words: result.words.map((word) => ({
      ...word,
      x: left + word.x / scale,
      y: top + word.y / scale,
      w: word.w / scale,
      h: word.h / scale,
    })),
  };
}

export async function ocrPlanLabels(
  png: Buffer,
  crop?: { minX: number; minY: number; maxX: number; maxY: number },
): Promise<{ text: string; words: OcrWord[] }> {
  const meta = await sharp(png).metadata();
  const pageW = meta.width ?? 1;
  const pageH = meta.height ?? 1;
  const left = Math.max(0, Math.min(crop?.minX ?? 0, pageW - 1));
  const top = Math.max(0, Math.min(crop?.minY ?? 0, pageH - 1));
  const width = Math.max(1, Math.min((crop?.maxX ?? pageW - 1) - left + 1, pageW - left));
  const height = Math.max(1, Math.min((crop?.maxY ?? pageH - 1) - top + 1, pageH - top));
  if (Math.max(width, height) <= 1700) {
    return ocrPreparedRegion(png, left, top, width, height);
  }

  const cols = width > 2400 ? 3 : 2;
  const rows = height > 2400 ? 3 : 2;
  const overlap = 140;
  const tileW = Math.ceil(width / cols) + overlap;
  const tileH = Math.ceil(height / rows) + overlap;
  const texts: string[] = [];
  const words: OcrWord[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = Math.min(left + width - 80, left + Math.floor((col * width) / cols));
      const y = Math.min(top + height - 80, top + Math.floor((row * height) / rows));
      const w = Math.min(tileW, left + width - x);
      const h = Math.min(tileH, top + height - y);
      if (w < 80 || h < 80) continue;
      const part = await ocrPreparedRegion(png, x, y, w, h).catch(() => ({ text: "", words: [] as OcrWord[] }));
      if (part.text.trim()) texts.push(part.text);
      for (const word of part.words) {
        const duplicate = words.some(
          (other) =>
            other.text === word.text &&
            Math.hypot(other.x + other.w / 2 - (word.x + word.w / 2), other.y + other.h / 2 - (word.y + word.h / 2)) < 18,
        );
        if (!duplicate) words.push(word);
      }
    }
  }
  return { text: texts.join("\n"), words };
}

let engWorkerPromise: Promise<Worker> | null = null;

async function getEngWorker(): Promise<Worker> {
  if (!engWorkerPromise) {
    engWorkerPromise = (async () => {
      const worker = await withTimeout(
        createWorker("eng", 1, {
          cachePath: path.join(os.tmpdir(), "kammut-tess"),
        }),
        90000,
        "OCR_WORKER_TIMEOUT",
      );
      await worker.setParameters({
        user_defined_dpi: "200",
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      });
      return worker;
    })().catch((error) => {
      engWorkerPromise = null;
      throw error;
    });
  }
  return engWorkerPromise;
}

async function recognizeOnce(png: Buffer, langs: "heb+eng" | "eng"): Promise<{ text: string; words: OcrWord[] }> {
  const worker = langs === "heb+eng" ? await getWorker() : await getEngWorker();
  const result = await withTimeout(worker.recognize(png, {}, { text: true, blocks: true }), 60000, "OCR_TIMEOUT");
  return { text: result.data.text ?? "", words: wordsFromResult(result.data) };
}

export async function ocrImage(png: Buffer, langs: "heb+eng" | "eng" = "heb+eng"): Promise<{ text: string; words: OcrWord[] }> {
  return enqueueOcr(async () => {
    try {
      return await recognizeOnce(png, langs);
    } catch {
      await terminateOcr();
      return recognizeOnce(png, langs);
    }
  });
}

function scaleWord(word: OcrWord, scale: number, dx = 0, dy = 0): OcrWord {
  return {
    ...word,
    x: dx + word.x / scale,
    y: dy + word.y / scale,
    w: word.w / scale,
    h: word.h / scale,
  };
}

/** OCR red plan dimensions in both reading directions so vertical sizes are kept. */
export async function ocrDimensionWords(png: Buffer): Promise<{ text: string; words: OcrWord[] }> {
  const source = await sharp(png).metadata();
  const sourceW = source.width ?? 1;
  const sourceH = source.height ?? 1;
  const mask = await redDimensionMask(png);
  const meta = await sharp(mask).metadata();
  const maskW = meta.width ?? 1;
  const maskH = meta.height ?? 1;
  const maskScaleX = maskW / sourceW;
  const maskScaleY = maskH / sourceH;
  const rightLeft = Math.round(maskW * 0.52);
  const horizontal = await ocrImage(mask, "eng");
  const rotatedMask = await sharp(mask).rotate(90).png().toBuffer();
  const rotated = await ocrImage(rotatedMask, "eng");
  const right = await sharp(mask)
    .extract({
      left: rightLeft,
      top: 0,
      width: Math.max(32, maskW - rightLeft),
      height: maskH,
    })
    .rotate(90)
    .png()
    .toBuffer();
  const rightRotated = await ocrImage(right, "eng");
  const mapRotated = (word: OcrWord, dx = 0): OcrWord => {
    const cx = word.x + word.w / 2;
    const cy = word.y + word.h / 2;
    return {
      text: word.text,
      confidence: word.confidence,
      x: dx + cy / maskScaleY - word.h / (2 * maskScaleY),
      y: (maskH - cx) / maskScaleX - word.w / (2 * maskScaleX),
      w: Math.max(8, word.h / maskScaleY),
      h: Math.max(8, word.w / maskScaleX),
    };
  };
  const words = [
    ...horizontal.words.map((word) => ({
      ...word,
      x: word.x / maskScaleX,
      y: word.y / maskScaleY,
      w: word.w / maskScaleX,
      h: word.h / maskScaleY,
    })),
    ...rotated.words.map((word) => mapRotated(word)),
    ...rightRotated.words.map((word) => mapRotated(word, rightLeft / maskScaleX)),
  ];
  return {
    text: `${horizontal.text}\n${rotated.text}\n${rightRotated.text}`,
    words,
  };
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
  const scale = fitOcrScale(info.width, info.height, 2);
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } })
    .resize({ width: Math.max(32, Math.round(info.width * scale)) })
    .png()
    .toBuffer();
}

export async function terminateOcr(): Promise<void> {
  if (workerPromise) {
    const worker = await workerPromise.catch(() => null);
    workerPromise = null;
    if (worker) await worker.terminate();
  }
  if (engWorkerPromise) {
    const worker = await engWorkerPromise.catch(() => null);
    engWorkerPromise = null;
    if (worker) await worker.terminate();
  }
}

export function parseDimensionCm(text: string): number | null {
  const digits = text.replace(/[^\d]/g, "");
  if (!/^\d{2,4}$/.test(digits)) return null;
  const value = Number(digits);
  if (value < 20 || value > 4000) return null;
  return value;
}
