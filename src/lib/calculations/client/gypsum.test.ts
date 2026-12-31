import { describe, expect, it } from "vitest";
import { calcGypsumBoards, calculateRoomQuantities, GYPSUM_BOARD_AREA_M2 } from "@/lib/calculations";
import { SI_RULES } from "@/data/seed";
import type { RoomInput } from "@/types/domain";

describe("gypsum board takeoff", () => {
  it("counts ceiling boards from room area with waste", () => {
    expect(GYPSUM_BOARD_AREA_M2).toBeCloseTo(3.12);
    expect(calcGypsumBoards(18.48, SI_RULES)).toBe(Math.ceil((18.48 / 3.12) * 1.1));
  });

  it("adds ceiling gypsum boards to an interior room", () => {
    const room: RoomInput = {
      id: "r",
      name: "סלון",
      floorNo: 1,
      areaM2: 23.82,
      wallAreaM2: 40,
      ceilingAreaM2: 23.82,
    };
    const lines = calculateRoomQuantities(room, SI_RULES);
    expect(lines.find((line) => line.itemKey === "gypsum_ceiling")?.quantity).toBe(calcGypsumBoards(23.82, SI_RULES));
    expect(lines.find((line) => line.itemKey === "gypsum_tracks")?.quantity).toBeGreaterThan(0);
    expect(lines.find((line) => line.itemKey === "gypsum_studs")?.quantity).toBeGreaterThan(0);
    expect(lines.find((line) => line.itemKey === "plaster")?.unit).toBe("שק");
    expect(lines.find((line) => line.itemKey === "spackle")?.quantity).toBeGreaterThan(0);
  });
});
