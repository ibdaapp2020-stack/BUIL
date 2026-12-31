export const MAX_UPLOAD_FILES = 16;
export const ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "dwg", "dxf", "ifc"] as const;

export type DataMode = "mock" | "local" | "live" | "firebase";

const requested = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";

/** `api` remains the explicit remote alias. Scripts never set it. */
export const DATA_MODE: DataMode =
  requested === "local"
    ? "local"
    : requested === "live" || requested === "api"
      ? "live"
      : requested === "firebase"
        ? "firebase"
        : "mock";

function localApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";
  if (configured.startsWith("/")) return configured.replace(/\/$/, "") || "/api";
  const url = new URL(configured);
  if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
    throw new Error("Local test mode refuses a non-local API address.");
  }
  return configured.replace(/\/$/, "");
}

export const API_BASE_URL =
  DATA_MODE === "local" ? localApiBase() : DATA_MODE === "live" ? (process.env.NEXT_PUBLIC_API_BASE_URL ?? "") : "";

export const DATA_SOURCE = DATA_MODE === "mock" || DATA_MODE === "firebase" ? "mock" : "api";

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
  if (ext === "dxf") return "dxf";
  if (ext === "ifc") return "ifc";
  if (ext === "pdf" || mime.includes("pdf")) return "pdf";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg"].includes(ext)) return "image";
  return ext || "file";
}
