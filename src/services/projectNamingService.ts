import { eq, and, isNull } from 'drizzle-orm';
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import {
  analyzePlan,
  collectRoomsFromAnalysis,
  isDefaultProjectTitle,
  type PlanMetadata,
} from "@/lib/ai/visionService";
import type { VisionRoom } from "@/types/server";

const MAX_TITLE_LEN = 80;
const MAX_ADDRESS_IN_TITLE = 28;

export interface ResolvedProjectTitle {
  title: string;
  confidence: number;
}

export function cleanProjectTitle(raw: string): string {
  return raw
    .replace(/\.(pdf|png|jpe?g|dwg|dxf|ifc)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
}

/** Reject titles that look like uploaded file names or garbage strings. */
export function isFilenameLikeTitle(title: string, originalFileName?: string): boolean {
  const t = title.trim();
  if (!t) return true;
  if (t.length > 55) return true;
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(t)) return true;
  if (/^[0-9a-f]{24,}$/i.test(t.replace(/\s/g, ''))) return true;
  if (
    /^(IMG_|DSC_|PXL_|MVIMG_|WhatsApp|Screenshot|scan|document|file|page|copy\s+of|העתק)/i.test(t)
  ) {
    return true;
  }
  if (/\.(pdf|png|jpe?g|dwg|dxf|ifc|docx?)$/i.test(t)) return true;
  if (/^\d{8}[\s_-]?\d{4,}/.test(t)) return true;

  const alphaRatio =
    (t.match(/[\p{L}]/gu) ?? []).length / Math.max(t.replace(/\s/g, '').length, 1);
  if (alphaRatio < 0.45 && t.length > 8) return true;

  if (originalFileName) {
    const stem = originalFileName
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim()
      .toLowerCase();
    const normTitle = t.toLowerCase();
    if (stem.length >= 6 && (normTitle === stem || normTitle.startsWith(stem.slice(0, 24)))) {
      return true;
    }
  }

  return false;
}

function isGoodHumanFilename(originalFileName: string): boolean {
  const fromName = originalFileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (fromName.length < 3 || fromName.length > 36) return false;
  if (isFilenameLikeTitle(fromName)) return false;
  if (/^(img|scan|document|file|page|plan|floor|תוכנית|קומה)\s*\d*$/i.test(fromName)) return false;
  return true;
}

function countBedrooms(rooms: VisionRoom[]): number {
  return rooms.filter((r) => {
    const t = (r.roomType ?? '').toLowerCase();
    if (t === 'bedroom') return true;
    const n = r.name.trim();
    if (/ממ"ד|ממד|מטבח|סלון|מרפסת|מעבר|שירות|מחסן|לובי|מק\.|מקלחת/i.test(n)) return false;
    return /שינה|הורים|bedroom/i.test(n);
  }).length;
}

function hasLivingRoom(rooms: VisionRoom[]): boolean {
  return rooms.some((r) => {
    const t = (r.roomType ?? '').toLowerCase();
    return t === 'living' || /סלון/i.test(r.name);
  });
}

function hasMamad(rooms: VisionRoom[]): boolean {
  return rooms.some(
    (r) => r.roomType === 'mamad' || /ממ"ד|ממד/i.test(r.name)
  );
}

function totalAreaM2(rooms: VisionRoom[]): number {
  return rooms.reduce((sum, r) => sum + (r.area_m2 ?? 0), 0);
}

/** Build a short Hebrew title from detected rooms (Israeli room-count convention). */
export function deriveTitleFromRooms(rooms: VisionRoom[]): string | null {
  if (rooms.length === 0) return null;

  const floors = new Set(rooms.map((r) => r.floor ?? 1));
  const floorCount = floors.size;
  const bedrooms = countBedrooms(rooms);
  const living = hasLivingRoom(rooms);
  const mamad = hasMamad(rooms);
  const area = totalAreaM2(rooms);

  let core: string;
  if (floorCount > 1) {
    core = `בניין ${floorCount} קומות`;
  } else if (bedrooms > 0) {
    const roomCount = bedrooms + (living ? 1 : 0);
    core = `דירת ${roomCount} חדרים`;
  } else if (rooms.length >= 3) {
    core = `יחידת דיור · ${rooms.length} חללים`;
  } else {
    core = 'תוכנית דירה';
  }

  if (mamad && core.length < 40) {
    core += ' + ממ"ד';
  }

  if (area >= 35 && core.length + 12 <= MAX_TITLE_LEN) {
    core += ` · ${Math.round(area)} מ"ר`;
  }

  return core.slice(0, MAX_TITLE_LEN);
}

function shortenAddress(address: string): string {
  return address.trim().slice(0, MAX_ADDRESS_IN_TITLE);
}

export function resolveProjectTitle(
  metadata: PlanMetadata,
  rooms: VisionRoom[],
  originalFileName?: string
): ResolvedProjectTitle | null {
  const planTitle = metadata.projectTitle?.trim();

  if (
    planTitle &&
    !isFilenameLikeTitle(planTitle, originalFileName) &&
    (metadata.titleConfidence ?? 0) >= 65
  ) {
    const clean = cleanProjectTitle(planTitle);
    if (clean.length >= 3 && !isDefaultProjectTitle(clean)) {
      return { title: clean, confidence: metadata.titleConfidence ?? 85 };
    }
  }

  const derived = deriveTitleFromRooms(rooms);
  if (derived) {
    let title = derived;
    const address = metadata.address?.trim();
    if (address && !isFilenameLikeTitle(address) && title.length + address.length + 3 <= MAX_TITLE_LEN) {
      title = `${shortenAddress(address)} · ${title}`;
    }
    return { title: cleanProjectTitle(title), confidence: 78 };
  }

  const address = metadata.address?.trim();
  if (address && address.length >= 3 && address.length <= 60 && !isFilenameLikeTitle(address)) {
    return { title: cleanProjectTitle(address), confidence: 72 };
  }

  if (originalFileName && isGoodHumanFilename(originalFileName)) {
    const fromName = cleanProjectTitle(
      originalFileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
    );
    if (fromName.length >= 3 && !isDefaultProjectTitle(fromName)) {
      return { title: fromName, confidence: 70 };
    }
  }

  return null;
}

export async function applyPlanMetadataToProject(
  projectId: string,
  metadata: PlanMetadata,
  rooms: VisionRoom[],
  originalFileName?: string
): Promise<void> {
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)))
    .limit(1);
  if (!project || !isDefaultProjectTitle(project.title)) return;

  const resolved = resolveProjectTitle(metadata, rooms, originalFileName);
  if (!resolved || resolved.confidence < 70) return;

  const cleanTitle = cleanProjectTitle(resolved.title);
  if (cleanTitle.length < 3 || isDefaultProjectTitle(cleanTitle)) return;

  await db
    .update(projects)
    .set({
      title: cleanTitle,
      ...(metadata.address?.trim() && !project.address
        ? { address: metadata.address.trim().slice(0, 500) }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)));
}

export async function analyzePlanForProject(
  filePath: string,
  mime: string,
  projectId: string,
  originalFileName?: string
) {
  const analysis = await analyzePlan(filePath, mime);
  const rooms = collectRoomsFromAnalysis(analysis);
  await applyPlanMetadataToProject(projectId, analysis.metadata, rooms, originalFileName);
  return analysis;
}
