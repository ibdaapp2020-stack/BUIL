import { extractBbox } from "@/utils/floor-plan";
import { roomColor } from "@/utils/boq";
import type { Plan, Room } from "@/types/domain";
import { BLOCK_TYPES, DEFAULT_BLOCK_KIND, type BlockKind } from "@/lib/model3d/block-types";
import { geometryPlanId } from "@/lib/trades/work-trades";

export const BLOCK_LENGTH_M = 0.4;
export const BLOCK_HEIGHT_M = 0.2;
export const INTERNAL_THICKNESS_M = 0.15;
export const EXTERNAL_THICKNESS_M = 0.2;
export const MAMAD_THICKNESS_M = 0.25;
export const MAMAD_CONCRETE_COLOR = "#9ca3af";
export const DOOR_WIDTH_M = 0.9;
export const DOOR_HEIGHT_M = 2.1;
export const WINDOW_WIDTH_M = 1.2;
export const WINDOW_SILL_M = 0.9;
export const WINDOW_HEIGHT_M = 1.2;
export const SLAB_THICKNESS_M = 0.2;

export interface HouseRoom {
  id: string;
  name: string;
  floorNo: number;
  yBase: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  external: boolean;
  mamad: boolean;
  doorCount: number;
  windowCount: number;
}

export interface WallSegment {
  axis: "x" | "z";
  fixed: number;
  start: number;
  end: number;
  external: boolean;
  mamad: boolean;
  thickness: number;
  yBase: number;
  height: number;
  openings: Array<{ start: number; end: number; bottom: number; top: number }>;
}

export interface BlockInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  length: number;
  height: number;
  thickness: number;
  color: string;
  kind: BlockKind;
  cut: boolean;
}

export interface WallSolid {
  axis: "x" | "z";
  fixed: number;
  start: number;
  end: number;
  bottom: number;
  top: number;
  thickness: number;
  color: string;
  mamad: boolean;
}

export interface FloorSlab {
  floorNo: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  y: number;
  thickness: number;
}

export interface HouseModel {
  rooms: HouseRoom[];
  walls: WallSegment[];
  blocks: BlockInstance[];
  solids: WallSolid[];
  slabs: FloorSlab[];
  width: number;
  depth: number;
  height: number;
  spawn: { x: number; z: number; yaw: number; floorNo: number };
}

export interface WallDetails {
  external: boolean;
  lengthM: number;
  heightM: number;
  thicknessM: number;
  grossAreaM2: number;
  openingsAreaM2: number;
  netAreaM2: number;
  mamad: boolean;
  blockKind: BlockKind;
  doorCount: number;
  windowCount: number;
  roomNames: string[];
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

export function modelPlanId(plans: Plan[]): string | null {
  return geometryPlanId(plans);
}

function usableRooms(rooms: Room[]): Array<Room & { box: [number, number, number, number] }> {
  return rooms.flatMap((room) => {
    if (room.name.includes("יתרת")) return [];
    const box = extractBbox(room);
    if (!box) return [];
    const width = (box[2] ?? 0) - (box[0] ?? 0);
    const height = (box[3] ?? 0) - (box[1] ?? 0);
    if (width < 1.2 || height < 1.2) return [];
    return [{ ...room, box: [box[0] ?? 0, box[1] ?? 0, box[2] ?? 0, box[3] ?? 0] }];
  });
}

function metersPerPercent(rooms: Array<Room & { box: [number, number, number, number] }>): number {
  const samples: number[] = [];
  for (const room of rooms) {
    const boxW = room.box[2] - room.box[0];
    const boxH = room.box[3] - room.box[1];
    const lengthM = num(room.dimensions?.length_m);
    const widthM = num(room.dimensions?.width_m);
    if (lengthM && boxW > 1) samples.push(Math.max(lengthM, widthM ?? lengthM) / Math.max(boxW, boxH));
    if (widthM && boxH > 1) samples.push(Math.min(lengthM ?? widthM, widthM) / Math.min(boxW, boxH));
    if (!lengthM && !widthM && room.areaM2 > 0 && boxW > 1 && boxH > 1) {
      samples.push(Math.sqrt(room.areaM2 / (boxW * boxH)));
    }
  }
  return median(samples) ?? 0.12;
}

function ceilingOf(room: Room): number {
  return num(room.dimensions?.ceiling_height_m) ?? 2.4;
}

function snap(value: number, step = 0.05): number {
  return Math.round(value / step) * step;
}

function overlapAmount(a0: number, a1: number, b0: number, b1: number): number {
  return Math.min(a1, b1) - Math.max(a0, b0);
}

function resolveRoomOverlaps(rooms: HouseRoom[]): void {
  for (let pass = 0; pass < 8; pass += 1) {
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        const a = rooms[i];
        const b = rooms[j];
        if (!a || !b) continue;
        const overlapX = overlapAmount(a.x, a.x + a.width, b.x, b.x + b.width);
        const overlapZ = overlapAmount(a.z, a.z + a.depth, b.z, b.z + b.depth);
        if (overlapX <= 0.02 || overlapZ <= 0.02) continue;
        if (overlapX < overlapZ) {
          const mid = snap((Math.max(a.x, b.x) + Math.min(a.x + a.width, b.x + b.width)) / 2);
          if (a.x + a.width / 2 <= b.x + b.width / 2) {
            a.width = Math.max(1.1, mid - a.x);
            b.width = Math.max(1.1, b.x + b.width - mid);
            b.x = mid;
          } else {
            b.width = Math.max(1.1, mid - b.x);
            a.width = Math.max(1.1, a.x + a.width - mid);
            a.x = mid;
          }
        } else {
          const mid = snap((Math.max(a.z, b.z) + Math.min(a.z + a.depth, b.z + b.depth)) / 2);
          if (a.z + a.depth / 2 <= b.z + b.depth / 2) {
            a.depth = Math.max(1.1, mid - a.z);
            b.depth = Math.max(1.1, b.z + b.depth - mid);
            b.z = mid;
          } else {
            b.depth = Math.max(1.1, mid - b.z);
            a.depth = Math.max(1.1, a.z + a.depth - mid);
            a.z = mid;
          }
        }
      }
    }
  }
}

function snapAdjacentRooms(rooms: HouseRoom[], maxGap = 0.7): void {
  for (let pass = 0; pass < 10; pass += 1) {
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        const a = rooms[i];
        const b = rooms[j];
        if (!a || !b) continue;
        if (overlapAmount(a.x, a.x + a.width, b.x, b.x + b.width) > 0.8) {
          const gapBelow = b.z - (a.z + a.depth);
          if (gapBelow > 0.04 && gapBelow <= maxGap) {
            const mid = snap(a.z + a.depth + gapBelow / 2);
            a.depth = Math.max(1.1, mid - a.z);
            b.depth = Math.max(1.1, b.z + b.depth - mid);
            b.z = mid;
          }
          const gapAbove = a.z - (b.z + b.depth);
          if (gapAbove > 0.04 && gapAbove <= maxGap) {
            const mid = snap(b.z + b.depth + gapAbove / 2);
            b.depth = Math.max(1.1, mid - b.z);
            a.depth = Math.max(1.1, a.z + a.depth - mid);
            a.z = mid;
          }
        }
        if (overlapAmount(a.z, a.z + a.depth, b.z, b.z + b.depth) > 0.8) {
          const gapRight = b.x - (a.x + a.width);
          if (gapRight > 0.04 && gapRight <= maxGap) {
            const mid = snap(a.x + a.width + gapRight / 2);
            a.width = Math.max(1.1, mid - a.x);
            b.width = Math.max(1.1, b.x + b.width - mid);
            b.x = mid;
          }
          const gapLeft = a.x - (b.x + b.width);
          if (gapLeft > 0.04 && gapLeft <= maxGap) {
            const mid = snap(b.x + b.width + gapLeft / 2);
            b.width = Math.max(1.1, mid - b.x);
            a.width = Math.max(1.1, a.x + a.width - mid);
            a.x = mid;
          }
        }
      }
    }
  }
}

function addSegment(
  walls: WallSegment[],
  axis: "x" | "z",
  fixed: number,
  start: number,
  end: number,
  external: boolean,
): void {
  const a = Math.min(start, end);
  const b = Math.max(start, end);
  if (b - a < 0.25) return;
  const existing = walls.find(
    (wall) => wall.axis === axis && Math.abs(wall.fixed - fixed) < 0.35 && wall.start < b - 0.05 && wall.end > a + 0.05,
  );
  if (existing) {
    existing.start = Math.min(existing.start, a);
    existing.end = Math.max(existing.end, b);
    existing.fixed = (existing.fixed + fixed) / 2;
    existing.external = existing.external && external;
    existing.thickness = existing.external ? EXTERNAL_THICKNESS_M : INTERNAL_THICKNESS_M;
    return;
  }
  walls.push({
    axis,
    fixed,
    start: a,
    end: b,
    external,
    thickness: external ? EXTERNAL_THICKNESS_M : INTERNAL_THICKNESS_M,
    mamad: false,
    yBase: 0,
    height: 2.6,
    openings: [],
  });
}

function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
  return Math.min(a1, b1) - Math.max(a0, b0) > 0.4;
}

function roomSpan(room: HouseRoom, wall: WallSegment): { start: number; end: number } {
  if (wall.axis === "x") return { start: room.x, end: room.x + room.width };
  return { start: room.z, end: room.z + room.depth };
}

function wallsTouching(room: HouseRoom, walls: WallSegment[]): WallSegment[] {
  return walls.filter((wall) => {
    const span = roomSpan(room, wall);
    if (wall.axis === "x") {
      const onEdge = Math.abs(room.z - wall.fixed) < 0.35 || Math.abs(room.z + room.depth - wall.fixed) < 0.35;
      return onEdge && overlaps(span.start, span.end, wall.start, wall.end);
    }
    const onEdge = Math.abs(room.x - wall.fixed) < 0.35 || Math.abs(room.x + room.width - wall.fixed) < 0.35;
    return onEdge && overlaps(span.start, span.end, wall.start, wall.end);
  });
}

function markSharedWalls(rooms: HouseRoom[], walls: WallSegment[]): void {
  for (const wall of walls) {
    const touching = rooms.filter((room) => wallsTouching(room, [wall]).length > 0);
    wall.mamad = touching.some((room) => room.mamad);
    wall.external = touching.length <= 1 || touching.every((room) => room.external);
    wall.thickness = wall.mamad ? MAMAD_THICKNESS_M : wall.external ? EXTERNAL_THICKNESS_M : INTERNAL_THICKNESS_M;
  }
}

function addOpening(
  wall: WallSegment,
  room: HouseRoom,
  width: number,
  bottom: number,
  top: number,
  slot = 0,
  slots = 1,
): void {
  const span = roomSpan(room, wall);
  const from = Math.max(wall.start, span.start);
  const to = Math.min(wall.end, span.end);
  const mid = from + ((slot + 1) / (slots + 1)) * (to - from);
  const half = Math.min(width, to - from - 0.2) / 2;
  if (half <= 0.3) return;
  const start = mid - half;
  const end = mid + half;
  if (wall.openings.some((opening) => opening.start < end && opening.end > start && opening.bottom < top && opening.top > bottom)) {
    return;
  }
  wall.openings.push({ start, end, bottom, top });
}

function addOpenings(rooms: HouseRoom[], walls: WallSegment[]): void {
  for (const room of rooms) {
    const candidates = wallsTouching(room, walls).sort((a, b) => b.end - b.start - (a.end - a.start));
    const doorWalls = candidates.filter((wall) => !wall.external);
    const windowWalls = candidates.filter((wall) => wall.external);
    for (let i = 0; i < room.doorCount; i += 1) {
      const doorWall = doorWalls[i % Math.max(doorWalls.length, 1)] ?? candidates[0];
      if (doorWall && !room.external) {
        addOpening(doorWall, room, DOOR_WIDTH_M, 0, Math.min(DOOR_HEIGHT_M, room.height), i, room.doorCount);
      }
    }
    if (room.external) continue;
    for (let i = 0; i < room.windowCount; i += 1) {
      const windowWall = windowWalls[i % Math.max(windowWalls.length, 1)] ?? candidates.find((wall) => wall.external);
      if (windowWall) {
        addOpening(
          windowWall,
          room,
          WINDOW_WIDTH_M,
          WINDOW_SILL_M,
          Math.min(room.height - 0.15, WINDOW_SILL_M + WINDOW_HEIGHT_M),
          i,
          room.windowCount,
        );
      }
    }
  }
}

interface BlockPiece {
  start: number;
  end: number;
  bottom: number;
  top: number;
}

function clipPieceAgainstOpening(piece: BlockPiece, opening: WallSegment["openings"][number]): BlockPiece[] {
  const overlapStart = Math.max(piece.start, opening.start);
  const overlapEnd = Math.min(piece.end, opening.end);
  const overlapBottom = Math.max(piece.bottom, opening.bottom);
  const overlapTop = Math.min(piece.top, opening.top);
  if (overlapEnd - overlapStart < 0.001 || overlapTop - overlapBottom < 0.001) return [piece];
  const next: BlockPiece[] = [];
  if (opening.start - piece.start >= 0.04) next.push({ ...piece, end: opening.start });
  if (piece.end - opening.end >= 0.04) next.push({ ...piece, start: opening.end });
  if (overlapEnd - overlapStart >= 0.04) {
    if (opening.bottom - piece.bottom >= 0.04) {
      next.push({ start: overlapStart, end: overlapEnd, bottom: piece.bottom, top: opening.bottom });
    }
    if (piece.top - opening.top >= 0.04) {
      next.push({ start: overlapStart, end: overlapEnd, bottom: opening.top, top: piece.top });
    }
  }
  return next;
}

function clipBlockAgainstOpenings(piece: BlockPiece, openings: WallSegment["openings"]): BlockPiece[] {
  return openings.reduce((pieces, opening) => pieces.flatMap((item) => clipPieceAgainstOpening(item, opening)), [piece]);
}

function buildBlocks(walls: WallSegment[], height: number, kind: BlockKind): BlockInstance[] {
  const blocks: BlockInstance[] = [];
  for (const wall of walls) {
    if (wall.mamad) continue;
    const spec = BLOCK_TYPES[kind];
    const rows = Math.max(1, Math.round(height / spec.heightM));
    const rowHeight = height / rows;
    for (let row = 0; row < rows; row += 1) {
      const bottom = row * rowHeight;
      const top = Math.min(height, bottom + rowHeight);
      const offset = row % 2 === 0 ? 0 : spec.lengthM / 2;
      for (let cursor = wall.start - offset; cursor < wall.end - 0.02; cursor += spec.lengthM) {
        const start = Math.max(wall.start, cursor);
        const end = Math.min(wall.end, cursor + spec.lengthM);
        if (end - start < 0.08) continue;
        for (const piece of clipBlockAgainstOpenings({ start, end, bottom, top }, wall.openings)) {
          const length = piece.end - piece.start;
          const pieceHeight = piece.top - piece.bottom;
          if (length < 0.04 || pieceHeight < 0.04) continue;
          const mid = (piece.start + piece.end) / 2;
          blocks.push({
            x: wall.axis === "x" ? mid : wall.fixed,
            y: (piece.bottom + piece.top) / 2,
            z: wall.axis === "x" ? wall.fixed : mid,
            rotY: wall.axis === "x" ? 0 : Math.PI / 2,
            length: Math.max(0.04, length - 0.008),
            height: Math.max(0.04, pieceHeight - 0.008),
            thickness: wall.thickness,
            color: spec.color,
            kind: spec.kind,
            cut: length < spec.lengthM - 0.03 || pieceHeight < spec.heightM - 0.03,
          });
        }
      }
    }
  }
  return blocks;
}

function buildSolids(walls: WallSegment[], height: number, kind: BlockKind): WallSolid[] {
  const solids: WallSolid[] = [];
  for (const wall of walls) {
    const spec = BLOCK_TYPES[kind];
    const color = spec.mortar;
    const openings = [...wall.openings].sort((a, b) => a.start - b.start);
    let cursor = wall.start;
    const push = (start: number, end: number, bottom: number, top: number) => {
      if (end - start < 0.04 || top - bottom < 0.04) return;
      solids.push({
        axis: wall.axis,
        fixed: wall.fixed,
        start,
        end,
        bottom,
        top,
        thickness: wall.mamad ? wall.thickness : Math.max(0.08, wall.thickness - 0.03),
        color: wall.mamad ? MAMAD_CONCRETE_COLOR : color,
        mamad: wall.mamad,
      });
    };
    for (const opening of openings) {
      push(cursor, opening.start, 0, height);
      push(opening.start, opening.end, 0, opening.bottom);
      push(opening.start, opening.end, opening.top, height);
      cursor = Math.max(cursor, opening.end);
    }
    push(cursor, wall.end, 0, height);
  }
  return solids;
}

function liftFloor(model: HouseModel, yBase: number, floorNo: number): HouseModel {
  return {
    ...model,
    rooms: model.rooms.map((room) => ({ ...room, floorNo, yBase })),
    walls: model.walls.map((wall) => ({ ...wall, yBase, height: model.height })),
    blocks: model.blocks.map((block) => ({ ...block, y: block.y + yBase })),
    solids: model.solids.map((solid) => ({ ...solid, bottom: solid.bottom + yBase, top: solid.top + yBase })),
    slabs: model.slabs.map((slab) => ({ ...slab, floorNo, y: slab.y + yBase })),
    height: model.height + yBase,
  };
}

function alignFloor(model: HouseModel, width: number, depth: number): HouseModel {
  const dx = (width - model.width) / 2;
  const dz = (depth - model.depth) / 2;
  if (Math.abs(dx) < 0.01 && Math.abs(dz) < 0.01) return model;
  return {
    ...model,
    rooms: model.rooms.map((room) => ({ ...room, x: room.x + dx, z: room.z + dz })),
    walls: model.walls.map((wall) =>
      wall.axis === "x"
        ? { ...wall, fixed: wall.fixed + dz, start: wall.start + dx, end: wall.end + dx }
        : { ...wall, fixed: wall.fixed + dx, start: wall.start + dz, end: wall.end + dz },
    ),
    blocks: model.blocks.map((block) => ({ ...block, x: block.x + dx, z: block.z + dz })),
    solids: model.solids.map((solid) =>
      solid.axis === "x"
        ? { ...solid, fixed: solid.fixed + dz, start: solid.start + dx, end: solid.end + dx }
        : { ...solid, fixed: solid.fixed + dx, start: solid.start + dz, end: solid.end + dz },
    ),
    slabs: model.slabs.map((slab) => ({ ...slab, x: slab.x + dx, z: slab.z + dz })),
    spawn: { ...model.spawn, x: model.spawn.x + dx, z: model.spawn.z + dz },
  };
}

function buildFloorModel(rooms: Room[], kind: BlockKind, skipBlocks = false): HouseModel | null {
  const usable = usableRooms(rooms);
  if (usable.length === 0) return null;
  const scale = metersPerPercent(usable);
  const minX = Math.min(...usable.map((room) => room.box[0]));
  const minY = Math.min(...usable.map((room) => room.box[1]));
  const houseRooms: HouseRoom[] = usable.map((room) => ({
    id: room.id,
    name: room.name,
    floorNo: room.floorNo || 1,
    yBase: 0,
    x: snap((room.box[0] - minX) * scale),
    z: snap((room.box[1] - minY) * scale),
    width: Math.max(1.1, snap((room.box[2] - room.box[0]) * scale)),
    depth: Math.max(1.1, snap((room.box[3] - room.box[1]) * scale)),
    height: ceilingOf(room),
    color: roomColor(room.name, typeof room.dimensions?.room_type === "string" ? room.dimensions.room_type : null),
    external: Boolean(room.isExternal),
    mamad: Boolean(room.isMamad) || /ממ"ד|ממד|mamad/i.test(room.name),
    doorCount: room.doorCount ?? (room.isExternal ? 0 : 1),
    windowCount: room.windowCount ?? (room.isExternal ? 0 : 1),
  }));
  snapAdjacentRooms(houseRooms);
  resolveRoomOverlaps(houseRooms);

  const walls: WallSegment[] = [];
  for (const room of houseRooms) {
    addSegment(walls, "x", room.z, room.x, room.x + room.width, room.external);
    addSegment(walls, "x", room.z + room.depth, room.x, room.x + room.width, room.external);
    addSegment(walls, "z", room.x, room.z, room.z + room.depth, room.external);
    addSegment(walls, "z", room.x + room.width, room.z, room.z + room.depth, room.external);
  }
  markSharedWalls(houseRooms, walls);
  addOpenings(houseRooms, walls);

  const height = Math.max(...houseRooms.map((room) => room.height));
  const width = Math.max(...houseRooms.map((room) => room.x + room.width));
  const depth = Math.max(...houseRooms.map((room) => room.z + room.depth));
  const spawnRoom =
    [...houseRooms].filter((room) => !room.external).sort((a, b) => b.width * b.depth - a.width * a.depth)[0] ??
    houseRooms[0];
  const spawn = {
    x: (spawnRoom?.x ?? 0) + (spawnRoom?.width ?? 2) / 2,
    z: (spawnRoom?.z ?? 0) + (spawnRoom?.depth ?? 2) / 2,
  };
  return {
    rooms: houseRooms,
    walls: walls.map((wall) => ({ ...wall, height })),
    blocks: skipBlocks ? [] : buildBlocks(walls, height, kind),
    solids: buildSolids(walls, height, kind),
    slabs: [
      {
        floorNo: houseRooms[0]?.floorNo ?? 1,
        x: 0,
        z: 0,
        width,
        depth,
        y: 0,
        thickness: SLAB_THICKNESS_M,
      },
      {
        floorNo: houseRooms[0]?.floorNo ?? 1,
        x: 0,
        z: 0,
        width,
        depth,
        y: height,
        thickness: SLAB_THICKNESS_M,
      },
    ],
    width,
    depth,
    height,
    spawn: {
      ...spawn,
      yaw: spawnYaw(spawnRoom, walls, spawn.x, spawn.z),
      floorNo: houseRooms[0]?.floorNo ?? 1,
    },
  };
}

export function buildHouseModel(rooms: Room[], kind: BlockKind = DEFAULT_BLOCK_KIND): HouseModel | null {
  const usable = usableRooms(rooms);
  if (usable.length === 0) return null;
  const floors = [...new Set(usable.map((room) => room.floorNo || 1))].sort((a, b) => a - b);
  if (floors.length <= 1) return buildFloorModel(usable, kind);
  const skipBlocks = usable.length > 80 || floors.length > 4;
  const built = floors
    .map((floorNo) => ({
      floorNo,
      model: buildFloorModel(
        usable.filter((room) => (room.floorNo || 1) === floorNo),
        kind,
        skipBlocks,
      ),
    }))
    .filter((item): item is { floorNo: number; model: HouseModel } => item.model != null);
  if (built.length === 0) return null;
  if (built.length === 1) return built[0]!.model;
  const width = Math.max(...built.map((item) => item.model.width));
  const depth = Math.max(...built.map((item) => item.model.depth));
  const stacked: HouseModel[] = [];
  let y = 0;
  for (const item of built) {
    const aligned = alignFloor(item.model, width, depth);
    stacked.push(liftFloor(aligned, y, item.floorNo));
    y += aligned.height + SLAB_THICKNESS_M;
  }
  const base = stacked.find((model) => model.rooms.some((room) => room.floorNo === 0 || room.floorNo === 1)) ?? stacked[0]!;
  return {
    rooms: stacked.flatMap((model) => model.rooms),
    walls: stacked.flatMap((model) => model.walls),
    blocks: stacked.flatMap((model) => model.blocks),
    solids: stacked.flatMap((model) => model.solids),
    slabs: stacked.flatMap((model, index) =>
      model.slabs.filter((slab) => index === 0 || slab.y > (model.rooms[0]?.yBase ?? 0) + 0.05),
    ),
    width,
    depth,
    height: y - SLAB_THICKNESS_M,
    spawn: base.spawn,
  };
}

function spawnYaw(room: HouseRoom | undefined, walls: WallSegment[], x: number, z: number): number {
  if (!room) return 0;
  const lookAlongX = room.width >= room.depth;
  const candidates = lookAlongX
    ? [
        { yaw: -Math.PI / 2, dirX: 1, dirZ: 0 },
        { yaw: Math.PI / 2, dirX: -1, dirZ: 0 },
      ]
    : [
        { yaw: Math.PI, dirX: 0, dirZ: 1 },
        { yaw: 0, dirX: 0, dirZ: -1 },
      ];
  const roomWalls = wallsTouching(room, walls);
  let best = candidates[0]!;
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    const reach = lookAlongX
      ? candidate.dirX > 0
        ? room.x + room.width - x
        : x - room.x
      : candidate.dirZ > 0
        ? room.z + room.depth - z
        : z - room.z;
    const farWall = roomWalls.find((wall) => {
      if (lookAlongX) return wall.axis === "z" && Math.abs(wall.fixed - (candidate.dirX > 0 ? room.x + room.width : room.x)) < 0.2;
      return wall.axis === "x" && Math.abs(wall.fixed - (candidate.dirZ > 0 ? room.z + room.depth : room.z)) < 0.2;
    });
    const hasWindow = Boolean(farWall?.openings.some((opening) => opening.bottom > 0.2));
    const hasDoor = Boolean(farWall?.openings.some((opening) => opening.bottom < 0.2));
    const score = reach + (hasWindow ? 1.4 : 0) + (hasDoor ? 0.6 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best.yaw;
}

function hitsWall(model: HouseModel, x: number, z: number, radius: number): boolean {
  return model.walls.some((wall) => {
    const along = wall.axis === "x" ? x : z;
    const across = wall.axis === "x" ? z : x;
    if (Math.abs(across - wall.fixed) > wall.thickness / 2 + radius) return false;
    if (along < wall.start - radius || along > wall.end + radius) return false;
    const inDoor = wall.openings.some(
      (opening) => opening.bottom < 0.2 && along > opening.start + 0.1 && along < opening.end - 0.1,
    );
    return !inDoor;
  });
}

export function canWalkTo(model: HouseModel, x: number, z: number, radius = 0.42, floorNo?: number): boolean {
  const floorModel =
    floorNo == null
      ? model
      : {
          ...model,
          walls: model.walls.filter((wall) => model.rooms.some((room) => room.floorNo === floorNo && Math.abs(room.yBase - wall.yBase) < 0.05)),
          rooms: model.rooms.filter((room) => room.floorNo === floorNo),
        };
  if (hitsWall(floorModel, x, z, radius)) return false;
  const pad = 0.45;
  return floorModel.rooms.some(
    (room) => x > room.x - pad && x < room.x + room.width + pad && z > room.z - pad && z < room.z + room.depth + pad,
  );
}

export function roomAt(model: HouseModel, x: number, z: number, floorNo?: number): HouseRoom | null {
  return (
    model.rooms.find(
      (room) =>
        (floorNo == null || room.floorNo === floorNo) &&
        x >= room.x &&
        x <= room.x + room.width &&
        z >= room.z &&
        z <= room.z + room.depth,
    ) ?? null
  );
}

export function wallAtPoint(model: HouseModel, x: number, y: number, z: number): WallSegment | null {
  if (y < -0.08 || y > model.height + 0.12) return null;
  let best: WallSegment | null = null;
  let bestDist = Infinity;
  for (const wall of model.walls) {
    if (y < wall.yBase - 0.08 || y > wall.yBase + wall.height + 0.12) continue;
    const along = wall.axis === "x" ? x : z;
    const across = wall.axis === "x" ? z : x;
    if (along < wall.start - 0.08 || along > wall.end + 0.08) continue;
    const dist = Math.abs(across - wall.fixed);
    if (dist <= wall.thickness / 2 + 0.14 && dist < bestDist) {
      best = wall;
      bestDist = dist;
    }
  }
  return best;
}

export function describeWall(
  model: HouseModel,
  wall: WallSegment,
  kind: BlockKind = DEFAULT_BLOCK_KIND,
): WallDetails {
  const lengthM = wall.end - wall.start;
  const heightM = wall.height || model.height;
  const openingsAreaM2 = wall.openings.reduce(
    (sum, opening) => sum + (opening.end - opening.start) * (opening.top - opening.bottom),
    0,
  );
  const grossAreaM2 = lengthM * heightM;
  return {
    external: wall.external,
    mamad: wall.mamad,
    lengthM,
    heightM,
    thicknessM: wall.thickness,
    grossAreaM2,
    openingsAreaM2,
    netAreaM2: Math.max(0, grossAreaM2 - openingsAreaM2),
    blockKind: kind,
    doorCount: wall.openings.filter((opening) => opening.bottom <= 0.2).length,
    windowCount: wall.openings.filter((opening) => opening.bottom > 0.2).length,
    roomNames: model.rooms.filter((room) => wallsTouching(room, [wall]).length > 0).map((room) => room.name),
  };
}
