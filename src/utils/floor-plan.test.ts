import { describe, expect, it } from "vitest";
import { layoutRooms } from "./floor-plan";
import type { Room } from "@/types/domain";

function room(partial: Partial<Room> & Pick<Room, "id" | "name" | "bbox">): Room {
  return {
    planId: "p",
    floorNo: 1,
    areaM2: 12,
    wallAreaM2: 20,
    dimensions: null,
    ...partial,
  };
}

describe("layoutRooms", () => {
  it("keeps room boxes in the uploaded plan positions", () => {
    const layouts = layoutRooms([
      room({ id: "bed", name: "ח. שינה הורים", bbox: [18, 16, 42, 32] }),
      room({ id: "bath", name: "ח. רחצה", bbox: [42, 16, 54, 28] }),
      room({ id: "live", name: "סלון", bbox: [40, 62, 72, 84] }),
    ]);
    const bath = layouts.find((item) => item.room.id === "bath");
    const bed = layouts.find((item) => item.room.id === "bed");
    expect(bath?.rect.left).toBe(42);
    expect(bath?.rect.top).toBe(16);
    expect(bed?.rect.right).toBe(42);
    expect((bath?.rect.left ?? 0) >= (bed?.rect.right ?? 0) - 0.01).toBe(true);
  });
});
