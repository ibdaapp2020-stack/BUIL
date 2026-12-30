import { describe, expect, it } from "vitest";
import { buildHouseModel, canWalkTo, describeWall, modelPlanId, wallAtPoint } from "./house-model";
import type { Plan, Room } from "@/types/domain";

function room(partial: Partial<Room> & Pick<Room, "id" | "name" | "bbox">): Room {
  return {
    planId: "p",
    floorNo: 1,
    areaM2: 16,
    wallAreaM2: 30,
    dimensions: { length_m: 4, width_m: 4, ceiling_height_m: 2.4 },
    ...partial,
  };
}

describe("house 3d model", () => {
  it("builds block walls from room boxes and keeps the spawn inside a room", () => {
    const model = buildHouseModel([
      room({ id: "a", name: "סלון", bbox: [10, 10, 40, 40], areaM2: 18 }),
      room({ id: "b", name: "מטבח", bbox: [40, 10, 62, 36], areaM2: 12 }),
    ]);
    expect(model).not.toBeNull();
    expect(model?.rooms).toHaveLength(2);
    expect(model?.blocks.length).toBeGreaterThan(40);
    expect(canWalkTo(model!, model!.spawn.x, model!.spawn.z)).toBe(true);
    expect(Number.isFinite(model!.spawn.yaw)).toBe(true);
    expect(model?.walls.some((wall) => !wall.external)).toBe(true);
    expect(model?.blocks.some((block) => block.kind === "concrete")).toBe(true);
    expect(model?.blocks.some((block) => block.kind === "pumice")).toBe(true);
  });

  it("uses gypsum block sizes on internal walls when that type is selected", () => {
    const model = buildHouseModel(
      [
        room({ id: "a", name: "סלון", bbox: [10, 10, 40, 40], areaM2: 18 }),
        room({ id: "b", name: "מטבח", bbox: [40, 10, 62, 36], areaM2: 12 }),
      ],
      { internal: "gypsum", external: "aac" },
    );
    expect(model?.blocks.some((block) => block.kind === "gypsum" && block.height > 0.22)).toBe(true);
    expect(model?.blocks.some((block) => block.kind === "aac")).toBe(true);
  });

  it("cuts blocks to the window and door openings", () => {
    const model = buildHouseModel([
      room({ id: "a", name: "סלון", bbox: [10, 10, 50, 42], areaM2: 22 }),
      room({ id: "b", name: "מטבח", bbox: [50, 10, 78, 38], areaM2: 14 }),
    ]);
    expect(model).not.toBeNull();
    const openings = model!.walls.flatMap((wall) => wall.openings.map((opening) => ({ wall, opening })));
    expect(openings.length).toBeGreaterThan(0);
    for (const { wall, opening } of openings) {
      for (const block of model!.blocks) {
        const across = wall.axis === "x" ? block.z : block.x;
        if (Math.abs(across - wall.fixed) > 0.05) continue;
        const along = wall.axis === "x" ? block.x : block.z;
        const start = along - block.length / 2;
        const end = along + block.length / 2;
        const bottom = block.y - block.height / 2;
        const top = block.y + block.height / 2;
        const overlapX = Math.min(end, opening.end) - Math.max(start, opening.start);
        const overlapY = Math.min(top, opening.top) - Math.max(bottom, opening.bottom);
        expect(overlapX < 0.02 || overlapY < 0.02).toBe(true);
      }
    }
  });

  it("identifies interior and exterior walls from a click point", () => {
    const model = buildHouseModel([
      room({ id: "a", name: "סלון", bbox: [10, 10, 50, 42], areaM2: 22 }),
      room({ id: "b", name: "מטבח", bbox: [50, 10, 78, 38], areaM2: 14 }),
    ]);
    expect(model).not.toBeNull();
    const exterior = model!.walls.find((wall) => wall.external);
    const interior = model!.walls.find((wall) => !wall.external);
    expect(exterior).toBeTruthy();
    expect(interior).toBeTruthy();
    const pointOn = (wall: NonNullable<typeof exterior>) => {
      const along = (wall.start + wall.end) / 2;
      return wall.axis === "x" ? { x: along, y: 1.2, z: wall.fixed } : { x: wall.fixed, y: 1.2, z: along };
    };
    const exteriorPoint = pointOn(exterior!);
    const interiorPoint = pointOn(interior!);
    expect(wallAtPoint(model!, exteriorPoint.x, exteriorPoint.y, exteriorPoint.z)?.external).toBe(true);
    expect(wallAtPoint(model!, interiorPoint.x, interiorPoint.y, interiorPoint.z)?.external).toBe(false);
    const living = model!.rooms.find((item) => item.name === "סלון")!;
    expect(wallAtPoint(model!, living.x + living.width / 2, 1.2, living.z + living.depth / 2)).toBeNull();
    const details = describeWall(model!, exterior!);
    expect(details.external).toBe(true);
    expect(details.lengthM).toBeGreaterThan(1);
    expect(details.thicknessM).toBe(0.2);
    expect(details.heightM).toBe(2.4);
    expect(details.blockKind).toBe("pumice");
    expect(details.roomNames.length).toBeGreaterThan(0);
    expect(describeWall(model!, interior!).thicknessM).toBe(0.15);
    expect(describeWall(model!, interior!).blockKind).toBe("concrete");
  });

  it("prefers the latest architectural plan over a gypsum ceiling plan", () => {
    const plans: Plan[] = [
      {
        id: "gypsum",
        projectId: "p",
        fileId: "f2",
        floorsCount: 1,
        scale: "1:20",
        rawMeta: { kind: "gypsum" },
        createdAt: "2026-12-30T12:00:00.000Z",
      },
      {
        id: "arch",
        projectId: "p",
        fileId: "f1",
        floorsCount: 1,
        scale: "1:50",
        rawMeta: { kind: "architectural" },
        createdAt: "2026-12-30T11:00:00.000Z",
      },
    ];
    expect(modelPlanId(plans)).toBe("arch");
  });
});
