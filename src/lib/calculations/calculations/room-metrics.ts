/** Derive measurable quantities from detected room name, type, and floor area. */

export const CEILING_HEIGHT_M = 2.75;
const OPENING_DEDUCTION = 0.85;
const DEFAULT_ASPECT_RATIO = 1.35;

/** Default column section when vision does not provide sizes (m). */
export const DEFAULT_COLUMN_WIDTH_M = 0.3;
export const DEFAULT_COLUMN_DEPTH_M = 0.3;

/** Default beam section when vision does not provide sizes (m). */
export const DEFAULT_BEAM_WIDTH_M = 0.3;
export const DEFAULT_BEAM_HEIGHT_M = 0.5;

export interface RoomFlags {
  isBathroom: boolean;
  isExternal: boolean;
  isMamad: boolean;
  isKitchen: boolean;
  isStorage: boolean;
  isHall: boolean;
}

export function inferRoomFlags(name: string, roomType?: string | null): RoomFlags {
  const n = name.trim();
  const t = (roomType ?? '').toLowerCase();

  const isBathroom =
    t === 'bathroom' ||
    /מק\.?|מקלחת|רחצה|שירותים|אמבט|wc|bath|toilet/i.test(n);
  const isExternal =
    t === 'balcony' || /מרפסת|מרפס|גג|balcon|patio/i.test(n);
  const isMamad = t === 'mamad' || /ממ"ד|ממד|mamad/i.test(n);
  const isKitchen = t === 'kitchen' || /מטבח|kitchen/i.test(n);
  const isStorage = t === 'storage' || /מחסן|storage|ארונות|ארון/i.test(n);
  const isHall =
    t === 'hall' ||
    /מעבר|מעברים|מסדרון|לובי|פרוזדור|hall|corridor|lobby|passage/i.test(n);

  return { isBathroom, isExternal, isMamad, isKitchen, isStorage, isHall };
}

export function wallAreaFromSize(
  lengthM: number,
  widthM: number,
  ceilingHeightM = CEILING_HEIGHT_M,
  flags: Pick<RoomFlags, 'isExternal' | 'isMamad'> = { isExternal: false, isMamad: false },
): number {
  if (![lengthM, widthM, ceilingHeightM].every((n) => Number.isFinite(n) && n > 0)) return 0;
  if (flags.isExternal) {
    const edge = 2 * (lengthM + widthM);
    return round2(edge * ceilingHeightM * 0.35);
  }
  let wallArea = 2 * (lengthM + widthM) * ceilingHeightM * OPENING_DEDUCTION;
  if (flags.isMamad) wallArea *= 1.15;
  return round2(wallArea);
}

/** Estimate net wall area (m²) from floor area when plan does not provide it. */
export function estimateWallAreaM2(
  areaM2: number,
  flags: Pick<RoomFlags, 'isExternal' | 'isMamad'>,
  aspectRatio = DEFAULT_ASPECT_RATIO,
  ceilingHeightM = CEILING_HEIGHT_M,
): number {
  if (!Number.isFinite(areaM2) || areaM2 <= 0) return 0;

  if (flags.isExternal) {
    // Open balcony: mainly railing edge, not full perimeter walls
    const edge = Math.sqrt(areaM2) * 4;
    return round2(edge * ceilingHeightM * 0.35);
  }

  const ratio = Number.isFinite(aspectRatio) && aspectRatio > 0.2 ? aspectRatio : DEFAULT_ASPECT_RATIO;
  const w = Math.sqrt(areaM2 * ratio);
  const h = areaM2 / w;
  return wallAreaFromSize(w, h, ceilingHeightM, flags);
}

export function estimateOpeningsAreaM2(
  wallAreaM2: number,
  flags: Pick<RoomFlags, 'isBathroom' | 'isExternal' | 'isHall'>
): number {
  if (flags.isExternal) return 0;
  if (flags.isHall) return round2(wallAreaM2 * 0.08);
  const ratio = flags.isBathroom ? 0.22 : 0.15;
  return round2(wallAreaM2 * ratio);
}

/** Opening area from door/window element dimensions (fallback to typical sizes). */
export function openingsAreaFromElements(
  doors: Array<{ width_m?: number; height_m?: number }>,
  windows: Array<{ width_m?: number; height_m?: number }>
): number {
  let area = 0;
  for (const d of doors) {
    area += finiteOr(d.width_m, 0.9) * finiteOr(d.height_m, 2.1);
  }
  for (const w of windows) {
    area += finiteOr(w.width_m, 1.2) * finiteOr(w.height_m, 1.4);
  }
  return round2(area);
}

function finiteOr(value: number | undefined, fallback: number): number {
  return value != null && Number.isFinite(value) ? value : fallback;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
