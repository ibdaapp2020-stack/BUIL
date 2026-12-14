import { BOQ_DESCRIPTIONS, boqDescription } from "@/services/calc/boq-i18n";
import { calculateRoomQuantities } from "@/services/calc/formulas";
import type { EngineeringRules, Lang, Room } from "@/types/domain";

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

const KEY_ORDER = Object.keys(BOQ_DESCRIPTIONS);

export function buildTakeoff(
  rooms: Room[],
  rules: EngineeringRules,
): { items: TakeoffItem[]; breakdown: TakeoffBreakdown[] } {
  const totals = new Map<string, number>();
  const breakdown: TakeoffBreakdown[] = [];
  for (const room of rooms) {
    const lines = calculateRoomQuantities(
      {
        ...room,
        areaM2: Number(room.areaM2) || 0,
        wallAreaM2: Number(room.wallAreaM2) || 0,
      },
      rules,
    );
    for (const line of lines) {
      totals.set(line.itemKey, (totals.get(line.itemKey) ?? 0) + line.quantity);
      breakdown.push({
        roomId: room.id,
        roomName: room.name,
        floorNo: room.floorNo,
        itemKey: line.itemKey,
        quantity: line.quantity,
      });
    }
  }
  const items = [...totals.entries()]
    .sort((a, b) => KEY_ORDER.indexOf(a[0]) - KEY_ORDER.indexOf(b[0]))
    .map(([itemKey, quantity]) => ({
      itemKey,
      quantity: Math.round(quantity * 10000) / 10000,
    }));
  return { items, breakdown };
}

export function descriptionFor(itemKey: string, lang: Lang): string {
  return boqDescription(itemKey, lang);
}
