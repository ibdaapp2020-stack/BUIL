import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

/** Anthropic rejects oversized base64 bodies (~32MB request). Stay well under. */
const MAX_DIRECT_PDF_BYTES = 4 * 1024 * 1024; // 4 MB raw → ~5.3 MB base64
const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2048;
const MAX_PDF_PAGES = 12;
const JPEG_QUALITY = 82;

export type VisionContentBlock =
  | {
      type: 'document';
      source: { type: 'base64'; media_type: 'application/pdf'; data: string };
    }
  | {
      type: 'image';
      source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png'; data: string };
    };

function isPdf(buffer: Buffer, mime: string, filePath: string): boolean {
  const mimeLower = (mime ?? '').toLowerCase();
  const ext = path.extname(filePath).toLowerCase();
  return (
    mimeLower === 'application/pdf' ||
    ext === '.pdf' ||
    buffer.subarray(0, 4).toString('ascii') === '%PDF'
  );
}

function isImage(buffer: Buffer, mime: string, filePath: string): boolean {
  const mimeLower = (mime ?? '').toLowerCase();
  const ext = path.extname(filePath).toLowerCase();
  if (mimeLower.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff'].includes(ext)) {
    return true;
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return true;
  if (buffer[0] === 0x89 && buffer.subarray(1, 4).toString('ascii') === 'PNG') return true;
  return false;
}

/** Compress / downscale an image buffer to JPEG under size/edge limits. */
export async function compressImageBuffer(input: Buffer): Promise<Buffer> {
  let quality = JPEG_QUALITY;
  let edge = MAX_IMAGE_EDGE;
  let out = await sharp(input)
    .rotate() // honor EXIF
    .resize({
      width: edge,
      height: edge,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();

  // Progressive quality/size reduction if still too large
  while (out.length > MAX_IMAGE_BYTES && (quality > 45 || edge > 1280)) {
    if (quality > 45) quality -= 12;
    else edge = Math.max(1280, Math.round(edge * 0.85));
    out = await sharp(input)
      .rotate()
      .resize({
        width: edge,
        height: edge,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
  }

  if (out.length > MAX_IMAGE_BYTES) {
    throw new Error(
      `Plan image is still too large after compression (${Math.round(out.length / 1024 / 1024)}MB). ` +
        `Please upload a smaller scan or export at lower resolution.`
    );
  }

  return out;
}

async function pdfToJpegPages(pdfPath: string): Promise<Buffer[]> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kammut-pdf-'));
  const prefix = path.join(tmpDir, 'page');
  try {
    // 150 DPI is enough for floor-plan reading and keeps files small
    await execFileAsync(
      'pdftoppm',
      ['-jpeg', '-r', '150', '-l', String(MAX_PDF_PAGES), pdfPath, prefix],
      { timeout: 120_000 }
    );
    const files = (await fs.readdir(tmpDir))
      .filter((f) => f.startsWith('page') && f.endsWith('.jpg'))
      .sort();
    if (files.length === 0) {
      throw new Error('pdftoppm produced no pages');
    }
    const pages: Buffer[] = [];
    for (const f of files) {
      const raw = await fs.readFile(path.join(tmpDir, f));
      pages.push(await compressImageBuffer(raw));
    }
    return pages;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * Build Anthropic vision content blocks that stay under request size limits.
 * Large PDFs are rasterized page-by-page; images are downscaled/compressed.
 */
export async function prepareVisionContent(
  filePath: string,
  mime: string
): Promise<VisionContentBlock[]> {
  const buffer = await fs.readFile(filePath);

  if (isPdf(buffer, mime, filePath)) {
    // Small PDFs: send as document (best text/vector fidelity)
    if (buffer.length <= MAX_DIRECT_PDF_BYTES) {
      return [
        {
          type: 'document',
          source: {
            type: 'base64',
            media_type: 'application/pdf',
            data: buffer.toString('base64'),
          },
        },
      ];
    }

    // Large PDFs: rasterize pages (avoids Claude 413 request_too_large)
    try {
      const pages = await pdfToJpegPages(filePath);
      return pages.map((page) => ({
        type: 'image' as const,
        source: {
          type: 'base64' as const,
          media_type: 'image/jpeg' as const,
          data: page.toString('base64'),
        },
      }));
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Plan PDF is too large (${Math.round(buffer.length / 1024 / 1024)}MB) for Claude and ` +
          `could not be converted to images (${detail}). Install poppler-utils (pdftoppm) ` +
          `or upload a smaller/compressed PDF.`
      );
    }
  }

  if (isImage(buffer, mime, filePath)) {
    const compressed = await compressImageBuffer(buffer);
    return [
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/jpeg',
          data: compressed.toString('base64'),
        },
      },
    ];
  }

  throw new Error(
    `Unsupported plan file for vision (mime=${mime || 'unknown'}). Use PDF, PNG, or JPEG.`
  );
}
