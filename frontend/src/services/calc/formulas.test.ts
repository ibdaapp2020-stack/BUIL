import { describe, expect, it } from "vitest";
import { calcBlock15Internal, calculateRoomQuantities, calcConcreteSlab } from "@/services/calc/formulas";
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
});
