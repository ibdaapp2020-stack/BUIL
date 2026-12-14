import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';

const execFileAsync = promisify(execFile);

export class DwgConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DwgConversionError';
  }
}

/**
 * Convert DWG to PDF using ODA File Converter or LibreCAD CLI.
 * Install: https://www.opendesign.com/guestfiles/oda_file_converter
 * Or: sudo apt install librecad (limited DWG support)
 */
export async function convertDwgToPdf(inputPath: string, outputDir: string): Promise<string> {
  await fs.mkdir(outputDir, { recursive: true });
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const outputPath = path.join(outputDir, `${baseName}.pdf`);

  const converter = process.env.DWG_CONVERTER_CMD ?? 'ODAFileConverter';
  try {
    // ODAFileConverter <inputFolder> <outputFolder> <version> <type> <recurse> <audit>
    await execFileAsync(converter, [
      path.dirname(inputPath),
      outputDir,
      'ACAD2018',
      'PDF',
      '0',
      '1',
    ], { timeout: 120_000 });

    const expected = path.join(outputDir, `${baseName}.pdf`);
    await fs.access(expected);
    return expected;
  } catch {
    throw new DwgConversionError(
      'DWG conversion failed. Install ODA File Converter or set DWG_CONVERTER_CMD. ' +
        'See backend README for installation instructions.'
    );
  }
}

export async function ensureUploadDirs(): Promise<void> {
  const dirs = [
    config.uploadsDir,
    path.join(config.uploadsDir, 'plans'),
    path.join(config.uploadsDir, 'exports'),
    path.join(config.uploadsDir, 'converted'),
  ];
  for (const d of dirs) {
    await fs.mkdir(d, { recursive: true });
  }
}

export function isPdfVector(_filePath: string): boolean {
  // MVP: heuristic placeholder — full vector detection is future work
  return false;
}
