import { isFinishPlanKind, planKindOf } from "@/lib/trades/work-trades";
import type { Plan, PlanFile, Room } from "@/types/domain";

export function geometryPlansForProject(plans: Plan[], files: PlanFile[]): Plan[] {
  return plans.filter((plan) => {
    if (plan.rawMeta?.geometry === false) return false;
    const file = files.find((item) => item.id === plan.fileId);
    const kind = planKindOf(plan, file);
    return kind === "architectural" || kind === "unknown" || kind === "concrete" || kind === "steel" || kind === "blocks" || !isFinishPlanKind(kind);
  });
}

export function roomsByFloor(plans: Plan[], files: PlanFile[], rooms: Room[]): Map<number, Room[]> {
  const ranked = [...geometryPlansForProject(plans, files)].sort((a, b) => {
    const score = (plan: Plan) => (planKindOf(plan, files.find((file) => file.id === plan.fileId)) === "architectural" ? 2 : 1);
    return score(b) - score(a) || b.createdAt.localeCompare(a.createdAt);
  });
  const byFloor = new Map<number, Room[]>();
  for (const plan of ranked) {
    const planRooms = rooms.filter((room) => room.planId === plan.id);
    for (const floor of new Set(planRooms.map((room) => room.floorNo))) {
      if (byFloor.has(floor)) continue;
      byFloor.set(
        floor,
        planRooms.filter((room) => room.floorNo === floor),
      );
    }
  }
  return byFloor;
}

export function stackedProjectRooms(plans: Plan[], files: PlanFile[], rooms: Room[]): Room[] {
  const stacked = [...roomsByFloor(plans, files, rooms).values()].flat();
  return stacked.length > 0 ? stacked : rooms;
}

export function floorsOf(rooms: Room[]): number[] {
  return [...new Set(rooms.map((room) => room.floorNo))].sort((a, b) => a - b);
}
