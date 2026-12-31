import { describe, expect, it } from "vitest";
import { applyOpeningCounts, finishPlanOpenings, openingsFromRoomLayout } from "./openingsCore";
import type { AnalyzedRoom } from "./types";

function room(partial: Partial<AnalyzedRoom> & Pick<AnalyzedRoom, "name" | "bbox" | "areaM2">): AnalyzedRoom {
  return {
    floor: 1,
    wallAreaM2: 20,
    ceilingAreaM2: partial.areaM2,
    ceilingHeightM: 2.6,
    roomType: "other",
    confidenceScore: 80,
    ...partial,
  };
}

describe("opening layout", () => {
  it("places one shared door between adjacent rooms and windows on exterior rooms", () => {
    const rooms = [
      room({ name: "סלון", bbox: [10, 10, 50, 50], areaM2: 20 }),
      room({ name: "מטבח", bbox: [50, 10, 80, 46], areaM2: 12, isKitchen: true }),
      room({ name: "מקלחת", bbox: [50, 46, 70, 70], areaM2: 4, isBathroom: true }),
    ];
    const openings = openingsFromRoomLayout(rooms);
    const doors = openings.filter((opening) => opening.type === "door");
    const windows = openings.filter((opening) => opening.type === "window");
    expect(doors.length).toBeGreaterThanOrEqual(2);
    expect(windows.length).toBeGreaterThanOrEqual(2);
    const counted = applyOpeningCounts(rooms, openings);
    expect(counted.reduce((sum, item) => sum + (item.doorCount ?? 0), 0)).toBe(doors.length);
    expect(counted.reduce((sum, item) => sum + (item.windowCount ?? 0), 0)).toBe(windows.length);
  });

  it("dedupes the same door seen from both rooms", () => {
    const rooms = [room({ name: "סלון", bbox: [10, 10, 40, 40], areaM2: 16 })];
    const finished = finishPlanOpenings(rooms, [
      { type: "door", roomName: "סלון", bbox: [20, 20, 24, 24], confidenceScore: 80 },
      { type: "door", roomName: "סלון", bbox: [20.4, 20.2, 24.1, 24.3], confidenceScore: 70 },
    ]);
    expect(finished.openings).toHaveLength(1);
    expect(finished.rooms[0]?.doorCount).toBe(1);
  });
});
