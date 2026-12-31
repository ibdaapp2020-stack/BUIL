import type { RoomInput } from "../types";
import {
  CEILING_HEIGHT_M,
  DEFAULT_BEAM_HEIGHT_M,
  DEFAULT_BEAM_WIDTH_M,
  DEFAULT_COLUMN_DEPTH_M,
  DEFAULT_COLUMN_WIDTH_M,
  estimateOpeningsAreaM2,
  estimateWallAreaM2,
  inferRoomFlags,
  openingsAreaFromElements,
  wallAreaFromSize,
} from "./room-metrics";
import { clampRoomDoorCount, dedupeDoors } from "./door-counting";

type RoomRow = {
  id: string | null;
  floorNo: number | null;
  name: string;
  areaM2: string | null;
  dimensions: unknown;
};

export type VisionElementRow = {
  id?: string;
  roomId?: string | null;
  type: string;
  dimensions?: unknown;
  geometry?: unknown;
  confidenceScore?: number;
  roomName?: string | null;
};

function num(dims: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = dims[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = parseFloat(v);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return undefined;
}

function asDims(raw: unknown): Record<string, unknown> {
  return (raw ?? {}) as Record<string, unknown>;
}

/** Aggregate door / window / column / beam / slab data from vision elements into RoomInput fields. */
export function applyElementsToRoomInput(input: RoomInput, elements: VisionElementRow[]): RoomInput {
  if (elements.length === 0) return input;

  const doors = dedupeDoors(elements.filter((e) => e.type === 'door'));
  const windows = elements.filter((e) => e.type === 'window');
  const columns = elements.filter((e) => e.type === 'column' || e.type === 'col');
  const beams = elements.filter((e) => e.type === 'beam');
  const slabs = elements.filter((e) => e.type === 'slab');

  const next: RoomInput = { ...input };

  if (doors.length > 0) {
    next.doorCount = clampRoomDoorCount(doors.length, input.areaM2, Boolean(input.isHall));
    next.doorCountSource = 'vision';
  }
  if (windows.length > 0) {
    next.windowCount = windows.length;
  }

  const openingFromEls = openingsAreaFromElements(
    doors.map((d) => {
      const dims = asDims(d.dimensions);
      return { width_m: num(dims, 'width_m', 'width'), height_m: num(dims, 'height_m', 'height') };
    }),
    windows.map((w) => {
      const dims = asDims(w.dimensions);
      return { width_m: num(dims, 'width_m', 'width'), height_m: num(dims, 'height_m', 'height') };
    })
  );
  if (openingFromEls > 0) {
    next.openingsAreaM2 = openingFromEls;
  }

  if (columns.length > 0) {
    next.numColumns = columns.length;
    const first = asDims(columns[0].dimensions);
    next.colWidth = num(first, 'width_m', 'width', 'size_m') ?? DEFAULT_COLUMN_WIDTH_M;
    next.colDepth =
      num(first, 'depth_m', 'depth', 'length_m') ??
      num(first, 'width_m', 'width', 'size_m') ??
      DEFAULT_COLUMN_DEPTH_M;
    next.colHeight = num(first, 'height_m', 'height') ?? CEILING_HEIGHT_M;
  }

  if (beams.length > 0) {
    let totalLength = 0;
    let width = DEFAULT_BEAM_WIDTH_M;
    let height = DEFAULT_BEAM_HEIGHT_M;
    for (const b of beams) {
      const dims = asDims(b.dimensions);
      totalLength += num(dims, 'length_m', 'length') ?? 3;
      width = num(dims, 'width_m', 'width') ?? width;
      height = num(dims, 'height_m', 'height', 'depth_m') ?? height;
    }
    next.beamWidth = width;
    next.beamHeight = height;
    next.beamLength = round2(totalLength);
  }

  if (slabs.length > 0) {
    const thickness = num(asDims(slabs[0].dimensions), 'thickness_m', 'thickness');
    if (thickness) next.slabThicknessM = thickness;
  }

  return next;
}

/** Build calculation input from a detected room row + optional vision dimensions/elements. */
export function buildRoomInput(room: RoomRow, elements: VisionElementRow[] = []): RoomInput {
  const dims = (room.dimensions ?? {}) as Record<string, number | boolean | string>;
  const roomType = typeof dims.room_type === 'string' ? dims.room_type : undefined;
  const flags = inferRoomFlags(room.name, roomType);

  const lengthM = parseFloat(String(dims.length_m ?? 0));
  const widthM = parseFloat(String(dims.width_m ?? 0));
  const ceilingHeightM = parseFloat(String(dims.ceiling_height_m ?? 0)) || undefined;
  const measuredArea = lengthM > 0 && widthM > 0 ? lengthM * widthM : 0;
  const storedArea = parseFloat(String(room.areaM2 ?? dims.area_m2 ?? 0)) || 0;
  const areaM2 = storedArea > 0 ? storedArea : measuredArea;
  const wallFromPlan = parseFloat(String(dims.wall_area_m2 ?? 0));
  const aspect =
    lengthM > 0 && widthM > 0 ? Math.max(lengthM, widthM) / Math.min(lengthM, widthM) : undefined;
  const wallAreaM2 =
    wallFromPlan > 0
      ? wallFromPlan
      : lengthM > 0 && widthM > 0
        ? wallAreaFromSize(lengthM, widthM, ceilingHeightM, flags)
        : estimateWallAreaM2(areaM2, flags, aspect, ceilingHeightM);

  const ceilingFromPlan = parseFloat(String(dims.ceiling_area_m2 ?? 0));
  const ceilingAreaM2 = ceilingFromPlan > 0 ? ceilingFromPlan : flags.isExternal ? 0 : areaM2;

  const base: RoomInput = {
    id: room.id ?? 'default',
    name: room.name,
    floorNo: room.floorNo ?? 1,
    areaM2,
    wallAreaM2,
    ceilingAreaM2,
    openingsAreaM2: estimateOpeningsAreaM2(wallAreaM2, flags),
    isBathroom: dims.is_bathroom === true || flags.isBathroom,
    isExternal: dims.is_external === true || flags.isExternal,
    isMamad: flags.isMamad,
    isKitchen: flags.isKitchen,
    isStorage: flags.isStorage,
    isHall: flags.isHall,
    wallFinish: dims.wall_finish === 'gypsum' ? 'gypsum' : 'plaster',
    lengthM: lengthM > 0 ? lengthM : undefined,
    widthM: widthM > 0 ? widthM : undefined,
    ceilingHeightM: ceilingHeightM,
  };

  const doorCount = dims.door_count;
  const windowCount = dims.window_count;
  if (doorCount != null && Number.isFinite(Number(doorCount))) {
    base.doorCount = Number(doorCount);
    base.doorCountSource = 'vision';
  }
  if (windowCount != null && Number.isFinite(Number(windowCount))) {
    base.windowCount = Number(windowCount);
  }

  return applyElementsToRoomInput(base, elements);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
