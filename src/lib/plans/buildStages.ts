import { catalogSheet } from "@/lib/plans/sheetCatalog";
import { planKindOf } from "@/lib/trades/work-trades";
import type { Plan, PlanFile, Room } from "@/types/domain";

export const BUILD_STAGES = ["site", "structure", "masonry", "openings", "finishes", "complete"] as const;

export type BuildStage = (typeof BUILD_STAGES)[number];
export type StageReadiness = "ready" | "estimate" | "missing";
export type PlanStage = BuildStage | "reference";

export interface StageInfo {
  id: BuildStage;
  readiness: StageReadiness;
  planCount: number;
  canVisualize: boolean;
}

export interface ProjectStages {
  stages: StageInfo[];
  defaultStage: BuildStage | null;
  hasArchitectural: boolean;
  hasStructurePlans: boolean;
  hasBlockPlans: boolean;
}

function haystack(fileName: string, text = ""): string {
  return `${fileName} ${text}`.replace(/[_./\\-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

export function isSitePlan(fileName: string, text = ""): boolean {
  const hay = haystack(fileName, text);
  return /פיתוח|מדידה|חפיר|יסודות|כלונס|רפסוד|\bsite\b|excavat|foundation|development|\bm48bn000\b/.test(hay);
}

export function planStageOf(plan: Plan, file?: PlanFile | null): PlanStage {
  const fileName = file?.originalName ?? "";
  const catalog = catalogSheet(fileName);
  const kind = planKindOf(plan, file);
  if (isSitePlan(fileName) || catalog.role === "rendering") return "site";
  if (catalog.construction || kind === "concrete" || kind === "steel") return "structure";
  if (kind === "blocks") return "masonry";
  if (kind === "doors" || kind === "aluminum") return "openings";
  if (kind === "gypsum" || kind === "paint") return "finishes";
  if (kind === "architectural" || catalog.role === "floor" || catalog.role === "elevation" || catalog.role === "section") {
    return catalog.geometry ? "complete" : "reference";
  }
  return "reference";
}

function roomsHaveGeometry(rooms: Room[]): boolean {
  return rooms.some((room) => Array.isArray(room.bbox) && room.bbox.length >= 4);
}

function hasBasement(rooms: Room[]): boolean {
  return rooms.some((room) => room.floorNo < 0);
}

function hasOpenings(rooms: Room[]): boolean {
  return rooms.some((room) => (room.doorCount ?? 0) > 0 || (room.windowCount ?? 0) > 0);
}

export function projectStages(plans: Plan[], files: PlanFile[], rooms: Room[]): ProjectStages {
  const classified = plans.map((plan) => {
    const file = files.find((item) => item.id === plan.fileId) ?? null;
    return { plan, file, stage: planStageOf(plan, file) };
  });
  const count = (stage: PlanStage) => classified.filter((item) => item.stage === stage).length;
  const hasArchitectural = classified.some((item) => item.stage === "complete" && item.plan.rawMeta?.geometry !== false);
  const hasStructurePlans = count("structure") > 0;
  const hasBlockPlans = count("masonry") > 0;
  const geometry = roomsHaveGeometry(rooms);

  const stages: StageInfo[] = [
    {
      id: "site",
      planCount: count("site"),
      readiness: count("site") > 0 ? "ready" : hasBasement(rooms) || geometry ? "estimate" : "missing",
      canVisualize: count("site") > 0 || geometry,
    },
    {
      id: "structure",
      planCount: count("structure"),
      readiness: hasStructurePlans ? "ready" : geometry ? "estimate" : "missing",
      canVisualize: geometry && (hasStructurePlans || hasArchitectural || hasBlockPlans),
    },
    {
      id: "masonry",
      planCount: count("masonry"),
      readiness: hasBlockPlans ? "ready" : hasArchitectural ? "estimate" : "missing",
      canVisualize: geometry && (hasBlockPlans || hasArchitectural),
    },
    {
      id: "openings",
      planCount: count("openings"),
      readiness: count("openings") > 0 ? "ready" : hasArchitectural && hasOpenings(rooms) ? "estimate" : hasArchitectural ? "estimate" : "missing",
      canVisualize: geometry && (hasBlockPlans || hasArchitectural),
    },
    {
      id: "finishes",
      planCount: count("finishes"),
      readiness: count("finishes") > 0 ? "ready" : hasArchitectural ? "estimate" : "missing",
      canVisualize: geometry && hasArchitectural,
    },
    {
      id: "complete",
      planCount: count("complete"),
      readiness: hasArchitectural && geometry ? "ready" : "missing",
      canVisualize: hasArchitectural && geometry,
    },
  ];

  const preferred: BuildStage[] = ["complete", "finishes", "openings", "masonry", "structure", "site"];
  const defaultStage =
    preferred.find((id) => {
      const stage = stages.find((item) => item.id === id);
      return stage?.readiness === "ready" && stage.canVisualize;
    }) ??
    preferred.find((id) => stages.find((item) => item.id === id)?.canVisualize) ??
    null;

  return { stages, defaultStage, hasArchitectural, hasStructurePlans, hasBlockPlans };
}

export function stageFromTrade(trade: string): BuildStage {
  if (trade === "concrete" || trade === "steel") return "structure";
  if (trade === "blocks") return "masonry";
  if (trade === "doors" || trade === "aluminum") return "openings";
  if (trade === "gypsum" || trade === "paint") return "finishes";
  return "complete";
}
