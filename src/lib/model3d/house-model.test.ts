import { describe, expect, it } from "vitest";
import { buildHouseModel, canWalkTo, modelPlanId } from "./house-model";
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
