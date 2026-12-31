import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "@/lib/config";
import type { UploadedFile } from "@/lib/http/types";
import { ALLOWED_MIMES, sanitizeFilename } from "@/utils/helpers";
import { ensureUploadDirs } from "@/services/dwgConverter";

function allowed(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    ALLOWED_MIMES.includes(file.type) ||
    name.endsWith(".dwg") ||
    name.endsWith(".dxf") ||
    name.endsWith(".ifc") ||
    name.endsWith(".json")
  );
}

export async function saveFormFile(file: File, fieldname: string, allowJson = false): Promise<UploadedFile> {
  if (!allowJson && !allowed(file)) {
    throw new Error("Invalid file type");
  }
  if (file.size > config.maxUploadSizeMb * 1024 * 1024) {
    throw new Error("File too large");
  }

  await ensureUploadDirs();
  const dest = path.join(config.uploadsDir, allowJson ? "rules" : "plans");
  await fs.mkdir(dest, { recursive: true });
  const filename = sanitizeFilename(file.name);
  const absolute = path.join(dest, filename);
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(absolute, bytes);

  return {
    fieldname,
    originalname: file.name,
    encoding: "7bit",
    mimetype: file.type || "application/octet-stream",
    size: file.size,
    destination: dest,
    filename,
    path: absolute,
  };
}
