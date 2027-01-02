import { readdir, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const maxDuration = 60;

function corpusRoots(): string[] {
  return [
    process.env.PLAN_CORPUS_DIR,
    path.join(os.homedir(), "Desktop", "אברהימי תוכניות", "אברהימי תוכניות"),
  ].filter((item): item is string => Boolean(item && item.trim()));
}

async function findNamedFile(root: string, fileName: string): Promise<string | null> {
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    let entries: string[] = [];
    try {
      entries = await readdir(current);
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry);
      let info;
      try {
        info = await stat(full);
      } catch {
        continue;
      }
      if (info.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (entry === fileName) return full;
    }
  }
  return null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const fileName = path.basename(url.searchParams.get("name") ?? "");
  if (!fileName || fileName.includes("..")) {
    return Response.json({ error: "FILE_REQUIRED" }, { status: 400 });
  }
  for (const root of corpusRoots()) {
    const found = await findNamedFile(root, fileName);
    if (!found) continue;
    const bytes = await readFile(found);
    const mime = fileName.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : fileName.toLowerCase().match(/\.(png|jpg|jpeg)$/)
        ? `image/${fileName.toLowerCase().endsWith(".png") ? "png" : "jpeg"}`
        : "application/octet-stream";
    return new Response(bytes, {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  }
  return Response.json({ error: "FILE_NOT_FOUND" }, { status: 404 });
}
