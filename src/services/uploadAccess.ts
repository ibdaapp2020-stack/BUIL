import fs from 'fs';
import path from 'path';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.dwg', '.dxf', '.ifc']);

export type UploadAccessError = 'TRAVERSAL' | 'OUTSIDE' | 'MISSING' | 'TYPE' | 'SIZE';

function hasParentSegment(storedPath: string): boolean {
  const parts = storedPath.split(/[/\\]/);
  return parts.includes('..');
}

/**
 * Resolve a stored upload path and prove it stays inside the uploads directory.
 * Callers must already have checked that the authenticated user owns the project.
 */
export function resolveUploadFile(options: {
  uploadsDir: string;
  storedPath: string;
  maxBytes: number;
}): { absolutePath: string } | { error: UploadAccessError } {
  const stored = options.storedPath ?? '';
  if (!stored.trim() || stored.includes('\0') || hasParentSegment(stored)) {
    return { error: 'TRAVERSAL' };
  }
  const root = path.resolve(options.uploadsDir);
  const absolute = path.resolve(/* turbopackIgnore: true */ stored);
  const rootPrefix = root.endsWith(path.sep) ? root : root + path.sep;
  if (absolute !== root && !absolute.startsWith(rootPrefix)) {
    return { error: 'OUTSIDE' };
  }
  const extension = path.extname(absolute).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) return { error: 'TYPE' };
  let stat: fs.Stats;
  try {
    stat = fs.statSync(/* turbopackIgnore: true */ absolute);
  } catch {
    return { error: 'MISSING' };
  }
  if (!stat.isFile()) return { error: 'MISSING' };
  if (stat.size > options.maxBytes || stat.size < 0) return { error: 'SIZE' };
  return { absolutePath: absolute };
}

export function publicJobResult(resultPath: string | null): string | null {
  if (!resultPath) return null;
  if (resultPath.startsWith('/api/')) return resultPath;
  return null;
}
