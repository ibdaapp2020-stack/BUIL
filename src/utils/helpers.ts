import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UNSAFE = /[^a-zA-Z0-9._-]/g;

export function sanitizeFilename(original: string): string {
  const ext = path.extname(original).toLowerCase();
  const base = path.basename(original, ext).replace(UNSAFE, '_').slice(0, 100);
  return `${uuidv4()}-${base}${ext}`;
}

/**
 * Normalize client mime (Android often sends PDF as application/octet-stream).
 * Prefer extension when mime is generic/missing.
 */
export function resolveUploadMime(mime: string | undefined, filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const m = (mime ?? '').toLowerCase().trim();

  if (ext === '.pdf' || m === 'application/pdf') return 'application/pdf';
  if (ext === '.png' || m === 'image/png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg' || m === 'image/jpeg' || m === 'image/jpg') return 'image/jpeg';
  if (ext === '.dwg' || m === 'application/acad' || m === 'image/vnd.dwg') return 'application/acad';
  if (ext === '.dxf' || m === 'application/dxf' || m === 'image/vnd.dxf') return 'application/dxf';
  if (ext === '.ifc' || m === 'application/x-step' || m === 'application/ifc') return 'application/x-step';

  if (m && m !== 'application/octet-stream') return m;
  return m || 'application/octet-stream';
}

export function detectFileType(mime: string, filename: string): string {
  const resolved = resolveUploadMime(mime, filename);
  const ext = path.extname(filename).toLowerCase();
  if (resolved === 'application/pdf' || ext === '.pdf') return 'pdf';
  if (resolved === 'image/png' || ext === '.png') return 'png';
  if (resolved === 'image/jpeg' || ext === '.jpg' || ext === '.jpeg') return 'jpg';
  if (ext === '.dwg' || resolved === 'application/acad' || resolved === 'image/vnd.dwg') return 'dwg';
  if (ext === '.dxf' || resolved === 'application/dxf' || resolved === 'image/vnd.dxf') return 'dxf';
  if (ext === '.ifc' || resolved === 'application/x-step' || resolved === 'application/ifc') return 'ifc';
  return 'plan';
}

export const ALLOWED_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/acad',
  'image/vnd.dwg',
  'application/dxf',
  'image/vnd.dxf',
  'application/x-step',
  'application/ifc',
  'application/octet-stream',
];

export function confidenceToStatus(score: number): 'auto' | 'confirm' | 'manual' {
  if (score >= 90) return 'auto';
  if (score >= 70) return 'confirm';
  return 'manual';
}

export function confidenceColor(score: number): 'green' | 'yellow' | 'red' {
  if (score >= 90) return 'green';
  if (score >= 70) return 'yellow';
  return 'red';
}
