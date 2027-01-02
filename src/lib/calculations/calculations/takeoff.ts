import { BOQ_DESCRIPTIONS, boqDescription, boqUnit } from "../constants/boq";
import type {
  EngineeringRulesConfig,
  TakeoffBreakdownLine,
  TakeoffElement,
  TakeoffLine,
  TakeoffRoom,
} from "../types";
import { dedupeDoors, reconcileDoorCount } from "./door-counting";
import { calcBindingWire, calcSteelBars, calculateRoomQuantities, WINDOW_GLASS_M2 } from "./formulas";
import { mamadSharedWallAreaM2, roomPlanBox, type PlanBox } from "./mamad-walls";
import { inferRoomFlags } from "./room-metrics";
import { buildRoomInput, type VisionElementRow } from "./room-input";

export interface ProjectTakeoff {
  items: TakeoffLine[];
  breakdown: TakeoffBreakdownLine[];
  roomCount: number;
}

function takeoffLine(itemKey: string, quantity: number): TakeoffLine {
  return {
    itemKey,
    description: boqDescription(itemKey, "en"),
    descriptionHe: boqDescription(itemKey, "he"),
    unit: boqUnit(itemKey, "he"),
    quantity,
  };
}

function groupElements(rows: VisionElementRow[]): {
  byRoomId: Map<string, VisionElementRow[]>;
  orphans: VisionElementRow[];
} {
  const byRoomId = new Map<string, VisionElementRow[]>();
  const orphans: VisionElementRow[] = [];
  for (const el of rows) {
    if (el.type === "room" || el.type === "wall") continue;
    if (el.roomId) {
      const list = byRoomId.get(el.roomId) ?? [];
      list.push(el);
      byRoomId.set(el.roomId, list);
    } else {
      orphans.push(el);
    }
  }
  return { byRoomId, orphans };
}

function asElements(rows: TakeoffElement[]): VisionElementRow[] {
  return rows.map((row) => ({
    id: row.id,
    roomId: row.roomId,
    type: row.type,
    dimensions: row.dimensions,
    geometry: row.geometry,
    confidenceScore: row.confidenceScore,
  }));
}

function withExplicitMeasures(room: TakeoffRoom, elements: VisionElementRow[]) {
  const dims = { ...((room.dimensions ?? {}) as Record<string, unknown>) };
  if (room.wallAreaM2 != null && room.wallAreaM2 > 0) dims.wall_area_m2 = room.wallAreaM2;
  if (room.ceilingAreaM2 != null && room.ceilingAreaM2 > 0) dims.ceiling_area_m2 = room.ceilingAreaM2;
  const input = buildRoomInput(
    {
      id: room.id,
      floorNo: room.floorNo,
      name: room.name,
      areaM2: room.areaM2 == null ? null : String(room.areaM2),
      dimensions: dims,
    },
    elements,
  );
  const hasColumns = elements.some((el) => el.type === "column" || el.type === "col");
  const hasBeams = elements.some((el) => el.type === "beam");
  const hasSlabs = elements.some((el) => el.type === "slab");
  if (!hasColumns && room.numColumns && room.colWidth && room.colDepth && room.colHeight) {
    input.numColumns = room.numColumns;
    input.colWidth = room.colWidth;
    input.colDepth = room.colDepth;
    input.colHeight = room.colHeight;
  }
  if (!hasBeams && room.beamWidth && room.beamHeight && room.beamLength) {
    input.beamWidth = room.beamWidth;
    input.beamHeight = room.beamHeight;
    input.beamLength = room.beamLength;
  }
  if (!hasSlabs && room.slabThicknessM) input.slabThicknessM = room.slabThicknessM;
  if (room.roofArea != null) input.roofArea = room.roofArea;
  if (room.excavation) input.excavation = room.excavation;
  if (room.foundationVolume != null) input.foundationVolume = room.foundationVolume;
  if (room.openingsAreaM2 != null && room.openingsAreaM2 > 0 && !elements.some((el) => el.type === "door" || el.type === "window")) {
    input.openingsAreaM2 = room.openingsAreaM2;
  }
  if (room.isBathroom) input.isBathroom = true;
  if (room.isExternal) input.isExternal = true;
  if (room.isMamad) input.isMamad = true;
  if (room.isKitchen) input.isKitchen = true;
  if (room.isStorage) input.isStorage = true;
  if (room.isHall) input.isHall = true;
  if (!elements.some((el) => el.type === "door") && room.doorCount != null) input.doorCount = room.doorCount;
  if (!elements.some((el) => el.type === "window") && room.windowCount != null) input.windowCount = room.windowCount;
  return input;
}

/**
 * Same aggregation the API uses: every plan's rooms, per-room formulas,
 * then one project-level door count. Wall area is estimated only when missing.
 */
export function buildProjectTakeoff(
  rooms: TakeoffRoom[],
  elements: TakeoffElement[],
  rules: EngineeringRulesConfig,
): ProjectTakeoff {
  const elementRows = asElements(elements);
  const { byRoomId, orphans } = groupElements(elementRows);
  const nonDoorOrphans = orphans.filter((row) => row.type !== "door");
  const roomsToProcess =
    rooms.length > 0
      ? rooms
      : [
          {
            id: null,
            floorNo: 1,
            name: "חדר לדוגמה",
            areaM2: "12.5",
            dimensions: { wall_area_m2: 30 },
          } satisfies TakeoffRoom,
        ];

  if (nonDoorOrphans.length > 0 && roomsToProcess.length > 0) {
    const largest = [...roomsToProcess].sort(
      (a, b) => Number(b.areaM2 ?? 0) - Number(a.areaM2 ?? 0),
    )[0];
    if (largest?.id) {
      const list = byRoomId.get(largest.id) ?? [];
      list.push(...nonDoorOrphans);
      byRoomId.set(largest.id, list);
    }
  }

  const aggregated = new Map<string, TakeoffLine>();
  const breakdown: TakeoffBreakdownLine[] = [];
  const prepared = roomsToProcess.flatMap((room) => {
    const roomElements = room.id ? (byRoomId.get(room.id) ?? []) : [];
    const input = withExplicitMeasures(room, roomElements);
    if (!Number.isFinite(input.areaM2) || input.areaM2 <= 0) return [];
    return [{ room, input, box: roomPlanBox(room) }];
  });
  const mamadBoxes = prepared.flatMap((item) => (item.input.isMamad && item.box ? [item.box] : [])) as PlanBox[];

  for (const { room, input, box } of prepared) {
    if (!input.isMamad) {
      input.mamadSharedWallAreaM2 = mamadSharedWallAreaM2(input.wallAreaM2, box, mamadBoxes);
    }
    for (const line of calculateRoomQuantities(input, rules)) {
      if (line.itemKey === "doors" || line.itemKey === "windows") {
        if (line.itemKey === "windows") {
          breakdown.push({
            roomId: room.id,
            floorNo: input.floorNo,
            itemKey: line.itemKey,
            description: line.description,
            unit: line.unit,
            quantity: line.quantity,
          });
        }
        continue;
      }
      breakdown.push({
        roomId: room.id,
        floorNo: input.floorNo,
        itemKey: line.itemKey,
        description: line.description,
        unit: line.unit,
        quantity: line.quantity,
      });
      const existing = aggregated.get(line.itemKey);
      if (existing) existing.quantity += line.quantity;
      else aggregated.set(line.itemKey, { ...line });
    }
  }

  const roomFlags = roomsToProcess.map((room) => {
    const flags = inferRoomFlags(room.name);
    return {
      name: room.name,
      isHall: room.isHall || flags.isHall,
      isExternal: room.isExternal || flags.isExternal,
      isStorage: room.isStorage || flags.isStorage,
    };
  });
  const doorElements = elementRows.filter((row) => row.type === "door");
  const countedDoors = roomsToProcess.reduce((sum, room) => sum + (room.doorCount ?? 0), 0);
  const hasRoomDoorCounts = roomsToProcess.some((room) => (room.doorCount ?? 0) > 0);
  const doorDecision = reconcileDoorCount(doorElements, roomFlags);
  const doorCount =
    doorElements.length > 0
      ? doorDecision.count
      : hasRoomDoorCounts
        ? countedDoors
        : doorDecision.count;
  if (doorCount > 0) {
    aggregated.set("doors", takeoffLine("doors", doorCount));
    aggregated.set("door_frames", takeoffLine("door_frames", doorCount));
  }

  const windowElements = elementRows.filter((row) => row.type === "window");
  const countedWindows = roomsToProcess.reduce((sum, room) => sum + (room.windowCount ?? 0), 0);
  const hasRoomWindowCounts = roomsToProcess.some((room) => (room.windowCount ?? 0) > 0);
  const windowCount =
    windowElements.length > 0
      ? dedupeDoors(windowElements).length
      : hasRoomWindowCounts
        ? countedWindows
        : aggregated.get("windows")?.quantity ?? 0;
  if (windowCount > 0) {
    aggregated.set("windows", takeoffLine("windows", windowCount));
    aggregated.set("window_glass", takeoffLine("window_glass", Math.round(windowCount * WINDOW_GLASS_M2 * 100) / 100));
  } else {
    aggregated.delete("windows");
    aggregated.delete("window_glass");
  }

  const steelKg = ["steel_roof", "steel_beams", "steel_columns", "mamad_steel"].reduce(
    (sum, key) => sum + (aggregated.get(key)?.quantity ?? 0),
    0,
  );
  if (steelKg > 0) {
    aggregated.set("steel_bars", takeoffLine("steel_bars", calcSteelBars(steelKg)));
    aggregated.set("binding_wire", takeoffLine("binding_wire", calcBindingWire(steelKg)));
  }

  const order = Object.keys(BOQ_DESCRIPTIONS);
  const items = [...aggregated.values()]
    .map((item) => ({
      ...item,
      quantity: Math.round(item.quantity * 10000) / 10000,
    }))
    .sort((a, b) => order.indexOf(a.itemKey) - order.indexOf(b.itemKey));
  return {
    items,
    breakdown,
    roomCount: roomsToProcess.filter((room) => Number(room.areaM2 ?? 0) > 0).length,
  };
}
