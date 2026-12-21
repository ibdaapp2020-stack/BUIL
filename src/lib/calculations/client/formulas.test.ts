import { describe, expect, it } from "vitest";
import {
  calcBlock15Internal as sharedBlock15,
  calculateRoomQuantities as sharedRoomQuantities,
  estimateWallAreaM2,
  reconcileDoorCount,
} from "@/lib/calculations";
import { calcBlock15Internal, calculateRoomQuantities, calcConcreteSlab } from "@/lib/calculations/client/formulas";
import { SI_RULES } from "@/data/seed";
import type { RoomInput } from "@/types/domain";

const room: RoomInput = {
  id: "r",
  name: "סלון",
  floorNo: 1,
  areaM2: 10,
  wallAreaM2: 20,
};

describe("calculation formulas", () => {
  it("matches the SI block and slab formulas", () => {
    expect(calcBlock15Internal(20, SI_RULES)).toBe(Math.ceil((20 / 0.08) * 1.07));
    expect(calcConcreteSlab(10, undefined, SI_RULES)).toBeCloseTo(1.2);
  });

  it("applies contingency on slab concrete and counts one estimated door", () => {
    const lines = calculateRoomQuantities(room, SI_RULES);
    const slab = lines.find((line) => line.itemKey === "concrete_slab");
    const doors = lines.find((line) => line.itemKey === "doors");
    expect(slab?.quantity).toBeCloseTo(1.2 * 1.06, 4);
    expect(doors?.quantity).toBe(1);
    expect(lines.some((line) => line.itemKey === "block15")).toBe(true);
    expect(lines.some((line) => line.itemKey === "floor_tiles")).toBe(true);
  });

  it("matches the shared engine for the same room, wall estimate, and door reconcile", () => {
    expect(calcBlock15Internal(20, SI_RULES)).toBe(sharedBlock15(20, SI_RULES));
    expect(calculateRoomQuantities(room, SI_RULES)).toEqual(sharedRoomQuantities(room, SI_RULES));
    expect(estimateWallAreaM2(0, { isExternal: false, isMamad: false })).toBe(0);
    expect(estimateWallAreaM2(Number.NaN, { isExternal: false, isMamad: false })).toBe(0);
    const doors = reconcileDoorCount([], [{ name: "סלון" }, { name: "מסדרון", isHall: true }]);
    expect(doors.count).toBe(1);
    expect(doors.source).toBe("estimated");
  });
});
