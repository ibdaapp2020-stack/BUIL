import {
  buildProjectTakeoff,
  calcBlock15Internal,
  calculateRoomQuantities,
  estimateWallAreaM2,
  indexPreservedPrices,
  preservedUnitPrice,
  reconcileDoorCount,
} from "@/lib/calculations";
import si from "@/constants/SI.json";
import type { EngineeringRulesConfig, RoomInput } from "@/lib/calculations/types";

const rules = si as EngineeringRulesConfig;

const room: RoomInput = {
  id: "r",
  name: "סלון",
  floorNo: 1,
  areaM2: 10,
  wallAreaM2: 20,
};

describe("shared calculation engine", () => {
  test("keeps the SI block and slab formulas", () => {
    expect(calcBlock15Internal(20, rules)).toBe(Math.ceil((20 / 0.08) * 1.07));
    const lines = calculateRoomQuantities(room, rules);
    expect(lines.find((line) => line.itemKey === "concrete_slab")?.quantity).toBeCloseTo(1.2 * 1.06, 4);
    expect(lines.find((line) => line.itemKey === "doors")?.quantity).toBe(1);
  });

  test("estimates wall area only for a positive floor area", () => {
    expect(estimateWallAreaM2(0, { isExternal: false, isMamad: false })).toBe(0);
    expect(estimateWallAreaM2(-4, { isExternal: false, isMamad: false })).toBe(0);
    expect(estimateWallAreaM2(Number.NaN, { isExternal: false, isMamad: false })).toBe(0);
    const area = 16;
    const width = Math.sqrt(area * 1.35);
    const depth = area / width;
    const expected = Math.round(2 * (width + depth) * 2.75 * 0.85 * 100) / 100;
    expect(estimateWallAreaM2(area, { isExternal: false, isMamad: false })).toBe(expected);
  });

  test("skips a room with zero area and reconciles doors per project", () => {
    const takeoff = buildProjectTakeoff(
      [
        { id: "empty", floorNo: 1, name: "מחסן", areaM2: 0, isStorage: true },
        { id: "salon", floorNo: 1, name: "סלון", areaM2: 10, wallAreaM2: 20 },
        { id: "hall", floorNo: 1, name: "מסדרון", areaM2: 8, wallAreaM2: 12, isHall: true },
      ],
      [{ id: "d1", roomId: "salon", type: "door" }, { id: "d2", roomId: "salon", type: "door", geometry: { bbox: [0, 0, 1, 1] } }],
      rules,
    );
    expect(takeoff.breakdown.some((line) => line.roomId === "empty")).toBe(false);
    expect(takeoff.items.find((item) => item.itemKey === "doors")?.quantity).toBe(
      reconcileDoorCount(
        [
          { type: "door" },
          { type: "door", geometry: { bbox: [0, 0, 1, 1] } },
        ],
        [
          { name: "מחסן", isStorage: true },
          { name: "סלון" },
          { name: "מסדרון", isHall: true },
        ],
      ).count,
    );
  });

  test("keeps a price only for the same item key and unit, per project", () => {
    const projectA = indexPreservedPrices([
      { itemKey: "floor_tiles", unit: 'מ"ר', unitPrice: 80 },
      { itemKey: "doors", unit: "יח'", unitPrice: 400 },
      { itemKey: "doors", unit: "pcs", unitPrice: 999 },
    ]);
    const projectB = indexPreservedPrices([{ itemKey: "floor_tiles", unit: 'מ"ר', unitPrice: 10 }]);
    expect(preservedUnitPrice(projectA, "floor_tiles", 'מ"ר')).toBe(80);
    expect(preservedUnitPrice(projectA, "doors", "יח'")).toBeNull();
    expect(preservedUnitPrice(projectA, "floor_tiles", "pcs")).toBeNull();
    expect(preservedUnitPrice(projectB, "floor_tiles", 'מ"ר')).toBe(10);
    expect(preservedUnitPrice(projectB, "doors", "יח'")).toBeNull();
  });
});
