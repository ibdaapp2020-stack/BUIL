import { buildProjectTakeoff, boqDescription } from "@/lib/calculations";
import type { EngineeringRules, Lang, PlanElement, Room } from "@/types/domain";

export interface TakeoffItem {
  itemKey: string;
  quantity: number;
}

export interface TakeoffBreakdown {
  roomId: string;
  roomName: string;
  floorNo: number;
  itemKey: string;
  quantity: number;
}

export function buildTakeoff(
  rooms: Room[],
  rules: EngineeringRules,
  elements: PlanElement[] = [],
): { items: TakeoffItem[]; breakdown: TakeoffBreakdown[] } {
  const names = new Map(rooms.map((room) => [room.id, room.name]));
  const takeoff = buildProjectTakeoff(
    rooms.map((room) => ({
      id: room.id,
      floorNo: room.floorNo,
      name: room.name,
      areaM2: room.areaM2,
      dimensions: room.dimensions,
      bbox: room.bbox,
      wallAreaM2: room.wallAreaM2,
      ceilingAreaM2: room.ceilingAreaM2,
      openingsAreaM2: room.openingsAreaM2,
      isBathroom: room.isBathroom,
      isExternal: room.isExternal,
      isMamad: room.isMamad,
      isKitchen: room.isKitchen,
      isStorage: room.isStorage,
      isHall: room.isHall,
      doorCount: room.doorCount,
      windowCount: room.windowCount,
      numColumns: room.numColumns,
      colWidth: room.colWidth,
      colDepth: room.colDepth,
      colHeight: room.colHeight,
      beamWidth: room.beamWidth,
      beamHeight: room.beamHeight,
      beamLength: room.beamLength,
      slabThicknessM: room.slabThicknessM,
      roofArea: room.roofArea,
      excavation: room.excavation,
      foundationVolume: room.foundationVolume,
    })),
    elements.map((element) => ({
      id: element.id,
      roomId: element.roomId,
      type: element.type,
      dimensions: element.dimensions,
      geometry: element.geometry,
      confidenceScore: element.confidenceScore,
    })),
    rules,
  );
  return {
    items: takeoff.items.map((item) => ({ itemKey: item.itemKey, quantity: item.quantity })),
    breakdown: takeoff.breakdown.map((line) => ({
      roomId: line.roomId ?? "",
      roomName: (line.roomId && names.get(line.roomId)) || "",
      floorNo: line.floorNo,
      itemKey: line.itemKey,
      quantity: line.quantity,
    })),
  };
}

export function descriptionFor(itemKey: string, lang: Lang): string {
  return boqDescription(itemKey, lang);
}
