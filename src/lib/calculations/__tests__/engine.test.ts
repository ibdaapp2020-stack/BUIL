import {
  buildProjectTakeoff,
  calcBlock15Internal,
  calculateRoomQuantities,
  estimateWallAreaM2,
  indexPreservedPrices,
  preservedUnitPrice,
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

  test("counts mamad walls as concrete and skips blocks", () => {
    const lines = calculateRoomQuantities(
      { ...room, name: 'ממ"ד', isMamad: true, wallAreaM2: 18, areaM2: 9 },
      rules,
    );
    expect(lines.find((line) => line.itemKey === "block15")).toBeUndefined();
    expect(lines.find((line) => line.itemKey === "block20")).toBeUndefined();
    expect(lines.find((line) => line.itemKey === "gypsum_ceiling")).toBeUndefined();
    expect(lines.find((line) => line.itemKey === "gypsum_tracks")).toBeUndefined();
    expect(lines.find((line) => line.itemKey === "gypsum_studs")).toBeUndefined();
    expect(lines.find((line) => line.itemKey === "concrete_mamad")?.quantity).toBeCloseTo(18 * 0.25 * 1.06, 4);
    expect(lines.find((line) => line.itemKey === "concrete_slab")?.quantity).toBeCloseTo(9 * 0.25 * 1.06, 4);
    expect(lines.find((line) => line.itemKey === "mamad_steel")?.quantity).toBeGreaterThan(0);
  });

  test("does not count a shared mamad wall as blocks on the neighboring room", () => {
    const takeoff = buildProjectTakeoff(
      [
        { id: "salon", floorNo: 1, name: "סלון", areaM2: 20, wallAreaM2: 40, bbox: [0, 0, 50, 40] },
        { id: "mamad", floorNo: 1, name: 'ממ"ד', areaM2: 9, wallAreaM2: 18, isMamad: true, bbox: [50, 0, 80, 30] },
      ],
      [],
      rules,
    );
    const salonBlocks = takeoff.breakdown.find((line) => line.roomId === "salon" && line.itemKey === "block15");
    const mamadBlocks = takeoff.breakdown.find((line) => line.roomId === "mamad" && (line.itemKey === "block15" || line.itemKey === "block20"));
    expect(mamadBlocks).toBeUndefined();
    const shared = Math.round(40 * (30 / 180) * 100) / 100;
    expect(salonBlocks?.quantity).toBe(calcBlock15Internal(40 - shared, rules));
    expect(takeoff.items.find((item) => item.itemKey === "concrete_mamad")?.quantity).toBeGreaterThan(0);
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
    expect(takeoff.items.find((item) => item.itemKey === "doors")?.quantity).toBe(2);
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
