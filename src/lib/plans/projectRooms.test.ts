import { describe, expect, it } from "vitest";
import { stackedProjectRooms } from "./projectRooms";
import type { Plan, PlanFile, Room } from "@/types/domain";

const files: PlanFile[] = [
  {
    id: "f1",
    projectId: "p",
    filename: "k1.pdf",
    originalName: "k1.pdf",
    mime: "application/pdf",
    size: 10,
    fileType: "pdf",
    uploadedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "f2",
    projectId: "p",
    filename: "k2.pdf",
    originalName: "k2.pdf",
    mime: "application/pdf",
    size: 10,
    fileType: "pdf",
    uploadedAt: "2026-12-31T00:00:00.000Z",
  },
];

const plans: Plan[] = [
  {
    id: "p1",
    projectId: "p",
    fileId: "f1",
    floorsCount: 1,
    scale: "1:50",
    rawMeta: { kind: "architectural", geometry: true },
    createdAt: "2026-12-31T10:00:00.000Z",
  },
  {
    id: "p2",
    projectId: "p",
    fileId: "f2",
    floorsCount: 1,
    scale: "1:50",
    rawMeta: { kind: "architectural", geometry: true },
    createdAt: "2026-12-31T11:00:00.000Z",
  },
];

function room(id: string, planId: string, floorNo: number): Room {
  return { id, planId, floorNo, name: id, areaM2: 12, wallAreaM2: 20, bbox: [0, 0, 10, 10], dimensions: null };
}

describe("project rooms", () => {
  it("keeps one geometry source per floor and stacks every floor", () => {
    const rooms = stackedProjectRooms(plans, files, [room("a", "p1", 1), room("b", "p2", 2), room("c", "p2", 1)]);
    expect(rooms.map((item) => item.id).sort()).toEqual(["b", "c"]);
  });
});
