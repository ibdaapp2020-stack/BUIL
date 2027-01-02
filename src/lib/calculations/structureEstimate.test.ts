import { describe, expect, it } from "vitest";
import { enrichRoomsForTakeoff } from "./structureEstimate";
import type { Room } from "@/types/domain";

function room(partial: Partial<Room> & Pick<Room, "id" | "name" | "floorNo" | "areaM2">): Room {
  return {
    planId: "p",
    wallAreaM2: 20,
    bbox: [0, 0, 40, 40],
    dimensions: { ceiling_height_m: 2.6 },
    ...partial,
  };
}

describe("structure estimate", () => {
  it("adds columns, beams, roof and basement excavation from floor geometry", () => {
    const rooms = enrichRoomsForTakeoff([
      room({ id: "b", name: "חניה", floorNo: -1, areaM2: 80, bbox: [0, 0, 80, 50] }),
      room({ id: "a", name: "סלון", floorNo: 1, areaM2: 40, bbox: [0, 0, 50, 40] }),
      room({ id: "c", name: "מטבח", floorNo: 1, areaM2: 16, bbox: [50, 0, 80, 30] }),
    ]);
    const basement = rooms.find((item) => item.id === "b");
    const living = rooms.find((item) => item.id === "a");
    const kitchen = rooms.find((item) => item.id === "c");
    expect(basement?.excavation?.depth).toBeGreaterThan(3);
    expect(living?.numColumns).toBeGreaterThanOrEqual(4);
    expect(living?.beamLength).toBeGreaterThan(8);
    expect(living?.roofArea).toBe(40);
    expect(kitchen?.roofArea).toBe(16);
    expect(kitchen?.numColumns).toBeUndefined();
    expect(living?.slabThicknessM).toBe(0.2);
  });

  it("keeps columns that were already read from the plan", () => {
    const rooms = enrichRoomsForTakeoff([
      room({ id: "a", name: "סלון", floorNo: 1, areaM2: 32, numColumns: 2, colWidth: 0.3, colDepth: 0.3, colHeight: 2.8 }),
    ]);
    expect(rooms[0]?.numColumns).toBe(2);
  });
});
