export const MAX_UPLOAD_FILES = 16;
export const ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "dwg"] as const;
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://buildquant.expertivia.net/api";
export const DATA_SOURCE = process.env.NEXT_PUBLIC_DATA_SOURCE === "api" ? "api" : "mock";

export function fileExtension(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? (parts.pop() ?? "") : "";
}

export function isAllowedPlanFile(name: string): boolean {
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(fileExtension(name));
}

export function detectFileType(mime: string, name: string): string {
  const ext = fileExtension(name);
  if (ext === "dwg") return "dwg";
  if (ext === "pdf" || mime.includes("pdf")) return "pdf";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg"].includes(ext)) return "image";
  return ext || "file";
}
