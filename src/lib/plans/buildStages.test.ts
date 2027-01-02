import { describe, expect, it } from "vitest";
import { planStageOf, projectStages } from "./buildStages";
import type { Plan, PlanFile, Room } from "@/types/domain";

function file(id: string, originalName: string): PlanFile {
  return {
    id,
    projectId: "p",
    filename: originalName,
    originalName,
    mime: "application/pdf",
    size: 10,
    fileType: "pdf",
    uploadedAt: "2026-12-31T00:00:00.000Z",
  };
}

function plan(id: string, fileId: string, kind: string, extra: Record<string, unknown> = {}): Plan {
  return {
    id,
    projectId: "p",
    fileId,
    floorsCount: 1,
    scale: "1:50",
    rawMeta: { kind, geometry: true, ...extra },
    createdAt: "2026-12-31T10:00:00.000Z",
  };
}

function room(planId: string, floorNo = 1): Room {
  return {
    id: `${planId}-r`,
    planId,
    floorNo,
    name: "חלל",
    areaM2: 12,
    wallAreaM2: 20,
    bbox: [0, 0, 10, 10],
    dimensions: null,
    doorCount: 1,
    windowCount: 1,
  };
}

describe("build stages", () => {
  it("classifies site, structure, and block sheets", () => {
    expect(planStageOf(plan("s", "fs", "unknown"), file("fs", "M48Bn000-B1-50.pdf"))).toBe("site");
    expect(planStageOf(plan("c", "fc", "concrete"), file("fc", "bar_4173-קומה 2.pdf"))).toBe("structure");
    expect(planStageOf(plan("b", "fb", "blocks"), file("fb", "תוכנית בלוקים קומה 1.pdf"))).toBe("masonry");
    expect(planStageOf(plan("a", "fa", "architectural"), file("fa", "A101.pdf"))).toBe("complete");
  });

  it("shows only the structure stage when the client uploaded rebar and concrete plans", () => {
    const files = [file("fc", "bar_4173-קומה 2.pdf")];
    const plans = [plan("c", "fc", "concrete")];
    const result = projectStages(plans, files, [room("c")]);
    expect(result.defaultStage).toBe("structure");
    expect(result.stages.find((item) => item.id === "structure")?.canVisualize).toBe(true);
    expect(result.stages.find((item) => item.id === "masonry")?.canVisualize).toBe(false);
    expect(result.stages.find((item) => item.id === "complete")?.canVisualize).toBe(false);
  });

  it("shows masonry when the client uploaded only block plans", () => {
    const files = [file("fb", "תוכנית בלוקים קומה 1.pdf")];
    const plans = [plan("b", "fb", "blocks")];
    const result = projectStages(plans, files, [room("b")]);
    expect(result.defaultStage).toBe("masonry");
    expect(result.stages.find((item) => item.id === "masonry")?.canVisualize).toBe(true);
    expect(result.stages.find((item) => item.id === "complete")?.canVisualize).toBe(false);
    expect(result.stages.find((item) => item.id === "structure")?.readiness).toBe("estimate");
  });

  it("opens the apartment view only after architectural floor plans exist", () => {
    const files = [file("fa", "A101.pdf"), file("fc", "bar_4173-קומה 2.pdf")];
    const plans = [plan("a", "fa", "architectural"), plan("c", "fc", "concrete")];
    const result = projectStages(plans, files, [room("a")]);
    expect(result.defaultStage).toBe("complete");
    expect(result.stages.find((item) => item.id === "complete")?.readiness).toBe("ready");
    expect(result.stages.find((item) => item.id === "structure")?.readiness).toBe("ready");
    expect(result.stages.find((item) => item.id === "masonry")?.readiness).toBe("estimate");
  });
});
