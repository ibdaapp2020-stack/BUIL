import catalog from "./avrahami-projects.json";
import si from "@/constants/SI.json";
import { buildTakeoff } from "@/lib/calculations/client/aggregate";
import type { EngineeringRules, Plan, PlanElement, PlanFile, Project, Room } from "@/types/domain";
import type { MockDatabase, StoredBoqItem } from "./seed";

const SI_RULES = si as EngineeringRules;

interface CatalogDump {
  projects: Project[];
  files: PlanFile[];
  plans: Plan[];
  rooms: Room[];
  elements: PlanElement[];
  boq: StoredBoqItem[];
}

const dump = catalog as CatalogDump;

export function mergeAvrahamiProjects(db: MockDatabase): boolean {
  let changed = false;
  for (const project of dump.projects) {
    if (db.projects.some((item) => item.id === project.id || item.title === project.title)) continue;
    db.projects.push(project);
    db.files.push(...dump.files.filter((file) => file.projectId === project.id));
    db.plans.push(...dump.plans.filter((plan) => plan.projectId === project.id));
    const planIds = new Set(dump.plans.filter((plan) => plan.projectId === project.id).map((plan) => plan.id));
    db.rooms.push(...dump.rooms.filter((room) => planIds.has(room.planId)));
    db.elements.push(...dump.elements.filter((element) => planIds.has(element.planId)));
    db.boq.push(...dump.boq.filter((item) => item.projectId === project.id));
    changed = true;
  }
  for (const project of dump.projects) {
    if (db.boq.some((item) => item.projectId === project.id)) continue;
    const planIds = new Set(db.plans.filter((plan) => plan.projectId === project.id).map((plan) => plan.id));
    const rooms = db.rooms.filter((room) => planIds.has(room.planId));
    if (rooms.length === 0) continue;
    const roomIds = new Set(rooms.map((room) => room.id));
    const elements = db.elements.filter((element) => element.roomId != null && roomIds.has(element.roomId));
    const takeoff = buildTakeoff(rooms, SI_RULES, elements);
    takeoff.items.forEach((item, index) => {
      db.boq.push({
        id: `catalog-${project.id}-${index + 1}`,
        projectId: project.id,
        itemNo: index + 1,
        itemKey: item.itemKey,
        quantity: item.quantity,
        unitPrice: null,
      });
    });
    for (const line of takeoff.breakdown) {
      db.breakdown.push({ projectId: project.id, ...line });
    }
    changed = true;
  }
  return changed;
}
