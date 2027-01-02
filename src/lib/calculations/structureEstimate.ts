import { extractBbox } from "@/utils/floor-plan";
import type { RebarLayout } from "@/lib/plans/rebarParse";
import type { Room } from "@/types/domain";

const COLUMN_SIZE_M = 0.25;
const BEAM_WIDTH_M = 0.25;
const BEAM_HEIGHT_M = 0.4;
const COLUMN_AREA_M2 = 22;

function metersPerUnit(room: Room): number {
  const box = extractBbox(room);
  if (!box) return 0.12;
  const boxW = Math.max(0.1, (box[2] ?? 0) - (box[0] ?? 0));
  const boxH = Math.max(0.1, (box[3] ?? 0) - (box[1] ?? 0));
  if (room.areaM2 > 0) return Math.sqrt(room.areaM2 / (boxW * boxH));
  return 0.12;
}

function floorBox(rooms: Room[]): { widthM: number; depthM: number; areaM2: number } {
  const boxes = rooms.flatMap((room) => {
    const box = extractBbox(room);
    return box ? [{ room, box }] : [];
  });
  if (boxes.length === 0) {
    const areaM2 = rooms.reduce((sum, room) => sum + Math.max(0, room.areaM2), 0);
    const side = Math.sqrt(Math.max(areaM2, 1));
    return { widthM: side, depthM: side, areaM2 };
  }
  const scale = metersPerUnit(boxes[0]!.room);
  const minX = Math.min(...boxes.map((item) => item.box[0] ?? 0));
  const minY = Math.min(...boxes.map((item) => item.box[1] ?? 0));
  const maxX = Math.max(...boxes.map((item) => item.box[2] ?? 0));
  const maxY = Math.max(...boxes.map((item) => item.box[3] ?? 0));
  return {
    widthM: Math.max(1, (maxX - minX) * scale),
    depthM: Math.max(1, (maxY - minY) * scale),
    areaM2: rooms.reduce((sum, room) => sum + Math.max(0, room.areaM2), 0),
  };
}

function ceilingOf(room: Room): number {
  const value = room.dimensions?.ceiling_height_m;
  return typeof value === "number" && value > 0 ? value : 2.6;
}

export function enrichRoomsForTakeoff(rooms: Room[], rebar: RebarLayout | null = null): Room[] {
  if (rooms.length === 0) return rooms;
  const slabThicknessM = (rebar?.slabThicknessCm ?? 20) / 100;
  const floors = [...new Set(rooms.map((room) => room.floorNo))];
  const occupied = floors.filter((floor) => floor < 80);
  const topFloor = occupied.length > 0 ? Math.max(...occupied) : Math.max(...floors);
  const lowest = Math.min(...floors);
  const byFloor = new Map<number, Room[]>();
  for (const room of rooms) {
    const list = byFloor.get(room.floorNo) ?? [];
    list.push(room);
    byFloor.set(room.floorNo, list);
  }

  return rooms.map((room) => {
    const floorRooms = byFloor.get(room.floorNo) ?? [room];
    const host = [...floorRooms].sort((a, b) => b.areaM2 - a.areaM2)[0];
    const next: Room = {
      ...room,
      slabThicknessM: room.slabThicknessM ?? slabThicknessM,
    };
    if (room.floorNo === topFloor || room.floorNo >= 90) {
      next.roofArea = room.roofArea ?? room.areaM2;
    }
    if (host?.id !== room.id) return next;
    const size = floorBox(floorRooms);
    const hasColumns = floorRooms.some((item) => (item.numColumns ?? 0) > 0);
    const hasBeams = floorRooms.some((item) => (item.beamLength ?? 0) > 0);
    if (!hasColumns) {
      next.numColumns = Math.max(4, Math.round(size.areaM2 / COLUMN_AREA_M2));
      next.colWidth = COLUMN_SIZE_M;
      next.colDepth = COLUMN_SIZE_M;
      next.colHeight = ceilingOf(room);
    }
    if (!hasBeams) {
      next.beamWidth = BEAM_WIDTH_M;
      next.beamHeight = BEAM_HEIGHT_M;
      next.beamLength = Math.round((2 * (size.widthM + size.depthM) + Math.sqrt(size.areaM2) * 2) * 100) / 100;
    }
    if (lowest < 0 && room.floorNo === lowest && !room.excavation) {
      const depth = Math.abs(lowest) * 3 + 1.2;
      next.excavation = { length: size.widthM, width: size.depthM, depth };
      next.foundationVolume = Math.round(size.areaM2 * 0.4 * 100) / 100;
    }
    return next;
  });
}
