import type { BoqLine, Plan, PlanFile } from "@/types/domain";
import { catalogSheet } from "@/lib/plans/sheetCatalog";

export const WORK_TRADES = ["gypsum", "paint", "steel", "concrete", "blocks", "aluminum", "doors"] as const;

export type WorkTrade = (typeof WORK_TRADES)[number];
export type PlanTrade = WorkTrade | "architectural" | "unknown";

export const TRADE_ITEM_KEYS: Record<WorkTrade, string[]> = {
  gypsum: ["gypsum_ceiling", "gypsum_walls", "gypsum_tracks", "gypsum_studs"],
  paint: ["plaster", "spackle", "paint"],
  steel: ["steel_roof", "steel_beams", "steel_columns", "mamad_steel", "steel_bars", "binding_wire"],
  concrete: ["concrete_slab", "concrete_columns", "concrete_beams", "concrete_mamad", "formwork"],
  blocks: ["block15", "block20", "block_mortar"],
  aluminum: ["windows", "window_glass"],
  doors: ["doors", "door_frames"],
};

const TRADE_SET = new Set<string>(WORK_TRADES);

export function isWorkTrade(value: string | null | undefined): value is WorkTrade {
  return Boolean(value && TRADE_SET.has(value));
}

export function isFinishPlanKind(kind: unknown): boolean {
  return typeof kind === "string" && TRADE_SET.has(kind);
}

export function planKindOf(plan: Plan, file?: PlanFile | null): PlanTrade {
  const stored = plan.rawMeta?.kind;
  if (stored === "architectural" || stored === "unknown" || isWorkTrade(String(stored))) {
    return stored as PlanTrade;
  }
  return detectPlanTrade(`${file?.originalName ?? ""} ${plan.scale ?? ""}`);
}

export function detectPlanTrade(text: string, fileName = ""): PlanTrade {
  const catalog = catalogSheet(fileName, text);
  if (catalog.trade !== "unknown" && catalog.role !== "unknown") return catalog.trade;
  const hay = `${text} ${fileName}`.toLowerCase();
  const looksArchitectural =
    hay.includes("שינה") ||
    hay.includes("סלון") ||
    hay.includes("מטבח") ||
    hay.includes("ממ\"ד") ||
    hay.includes("ממ״ד") ||
    hay.includes("מחסן") ||
    hay.includes("תוכנית הריסה") ||
    hay.includes("תוכנית בנייה") ||
    hay.includes("תוכנית בניה") ||
    hay.includes("תכניות עבודה") ||
    hay.includes("מידה") ||
    /\b1:?\d{2,3}\b/.test(hay);
  if (hay.includes("גבס") || hay.includes("gypsum") || hay.includes("תקרת גבס") || hay.includes("תוכנית גבס")) {
    return "gypsum";
  }
  if (hay.includes("תוכנית צבע") || hay.includes("צבע קיר") || hay.includes("paint plan") || /\bpaint\b/.test(hay)) {
    return "paint";
  }
  if (hay.includes("תוכנית ברזל") || hay.includes("ברזלנות") || hay.includes("steel plan") || (!looksArchitectural && (hay.includes("זיון") || /\bsteel\b/.test(hay)))) {
    return "steel";
  }
  if (hay.includes("תוכנית בטון") || hay.includes("concrete plan") || (!looksArchitectural && /\bconcrete\b/.test(hay))) {
    return "concrete";
  }
  if (hay.includes("תוכנית בלוק") || hay.includes("בלוקים") || hay.includes("block plan") || hay.includes("blocks plan")) {
    return "blocks";
  }
  if (
    !looksArchitectural &&
    (hay.includes("אלומיניום") || hay.includes("אלומניום") || hay.includes("aluminum") || hay.includes("aluminium"))
  ) {
    return "aluminum";
  }
  if (
    !looksArchitectural &&
    (hay.includes("תוכנית דלת") || hay.includes("רשימת דלתות") || hay.includes("door schedule") || hay.includes("doors plan"))
  ) {
    return "doors";
  }
  if (looksArchitectural) {
    return "architectural";
  }
  return "unknown";
}

export function geometryPlanId(plans: Plan[]): string | null {
  const ranked = [...plans].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    ranked.find((plan) => plan.rawMeta?.kind === "architectural")?.id ??
    ranked.find((plan) => !isFinishPlanKind(plan.rawMeta?.kind))?.id ??
    ranked[0]?.id ??
    null
  );
}

export function plansForTrade(plans: Plan[], files: PlanFile[], trade: WorkTrade): Array<{ plan: Plan; file: PlanFile | null }> {
  return plans
    .map((plan) => ({ plan, file: files.find((file) => file.id === plan.fileId) ?? null }))
    .filter(({ plan, file }) => planKindOf(plan, file) === trade);
}

export function tradeBoqLines(lines: BoqLine[], trade: WorkTrade): BoqLine[] {
  const keys = new Set(TRADE_ITEM_KEYS[trade]);
  return lines.filter((line) => keys.has(line.itemKey));
}

export function tradeTotal(lines: BoqLine[]): number | null {
  if (lines.length === 0) return null;
  if (lines.every((line) => line.total == null)) return null;
  return lines.reduce((sum, line) => sum + (line.total ?? 0), 0);
}

export function tradeQuantity(lines: BoqLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
