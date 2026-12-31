import { SI_RULES } from "@/mocks/seed";
import type { BoqLine, BreakdownLine, EngineeringRules, Room } from "@/types/domain";

export interface ItemExplanation {
  formula: string;
  inputs: { label: string; value: string }[];
  rooms: BreakdownLine[];
}

function mid(range: [number, number]): number {
  return (range[0] + range[1]) / 2;
}

export function explainBoqItem(
  line: BoqLine,
  rooms: Room[],
  breakdown: BreakdownLine[],
  rules: EngineeringRules = SI_RULES,
  lang: "he" | "en" = "he",
): ItemExplanation {
  const related = breakdown.filter((row) => row.itemKey === line.itemKey);
  const roomIds = new Set(related.map((row) => row.roomId));
  const usedRooms = rooms.filter((room) => roomIds.has(room.id));
  const he = lang === "he";
  const formula = formulaText(line.itemKey, rules, he);
  const inputs = usesStoredElementMeasures(line.itemKey)
    ? related.map((row) => ({
        label: he ? `${row.roomName} · כמות מחושבת` : `${row.roomName} · calculated quantity`,
        value: `${row.quantity} ${row.unit}`,
      }))
    : usedRooms.flatMap((room) => roomInputs(room, line.itemKey, he));
  return { formula, inputs, rooms: related };
}

function formulaText(itemKey: string, rules: EngineeringRules, he: boolean): string {
  const contingency = rules.waste.contingency;
  switch (itemKey) {
    case "block15":
      return he
        ? `ceil((שטח קירות / ${rules.blocks.internal_size_m2}) × (1 + ${rules.waste.blocks}))`
        : `ceil((wall area / ${rules.blocks.internal_size_m2}) × (1 + ${rules.waste.blocks}))`;
    case "block20":
      return he
        ? `ceil((שטח קירות / ${rules.blocks.external_size_m2}) × (1 + ${rules.waste.blocks}))`
        : `ceil((wall area / ${rules.blocks.external_size_m2}) × (1 + ${rules.waste.blocks}))`;
    case "concrete_slab":
      return he
        ? `שטח × עובי תקרה (${rules.concrete.slab_thickness_default} מ' כברירת מחדל) × (1 + ${contingency})`
        : `area × slab thickness (default ${rules.concrete.slab_thickness_default} m) × (1 + ${contingency})`;
    case "concrete_columns":
      return he
        ? `מספר עמודים × רוחב × עומק × גובה × (1 + ${contingency})`
        : `column count × width × depth × height × (1 + ${contingency})`;
    case "concrete_beams":
      return he
        ? `רוחב קורה × גובה × אורך × (1 + ${contingency})`
        : `beam width × height × length × (1 + ${contingency})`;
    case "concrete_mamad":
      return he
        ? `שטח קירות ממ״ד × עובי ${rules.mamad.wall_thickness} מ' × (1 + ${contingency})`
        : `mamad wall area × thickness ${rules.mamad.wall_thickness} m × (1 + ${contingency})`;
    case "steel_columns":
      return he
        ? `נפח עמודים × ${mid(rules.concrete.column_steel_ratio)} × (1 + ${contingency})`
        : `column volume × ${mid(rules.concrete.column_steel_ratio)} × (1 + ${contingency})`;
    case "steel_beams":
      return he
        ? `נפח קורות × ${mid(rules.concrete.beam_steel_ratio)} × (1 + ${contingency})`
        : `beam volume × ${mid(rules.concrete.beam_steel_ratio)} × (1 + ${contingency})`;
    case "steel_roof":
      return he
        ? `נפח בטון גג × ${mid(rules.concrete.roof_steel_ratio)} × (1 + ${contingency})`
        : `roof concrete volume × ${mid(rules.concrete.roof_steel_ratio)} × (1 + ${contingency})`;
    case "floor_tiles":
      return he ? `שטח × (1 + ${rules.waste.tiles})` : `area × (1 + ${rules.waste.tiles})`;
    case "wall_tiles":
      return he
        ? `(שטח קירות − פתחים) × (1 + ${rules.waste.tiles})`
        : `(wall area − openings) × (1 + ${rules.waste.tiles})`;
    case "kitchen_tiles":
      return he
        ? `שטח קירות מטבח × 0.45, פתחים 10%, ואז × (1 + ${rules.waste.tiles})`
        : `kitchen wall area × 0.45, openings 10%, then × (1 + ${rules.waste.tiles})`;
    case "paint":
      return he
        ? `((שטח קירות + תקרה) × 2 / 12) × (1 + ${rules.waste.paint})`
        : `((wall area + ceiling) × 2 / 12) × (1 + ${rules.waste.paint})`;
    case "plaster":
      return he
        ? `(שטח קירות / 5) × (1 + ${rules.waste.plaster})`
        : `(wall area / 5) × (1 + ${rules.waste.plaster})`;
    case "spackle":
      return he
        ? `(שטח קירות + תקרה) × 1.2 ק"ג למ״ר × (1 + ${rules.waste.paint})`
        : `(wall area + ceiling) × 1.2 kg/m² × (1 + ${rules.waste.paint})`;
    case "gypsum_ceiling":
      return he
        ? `ceil((שטח תקרה / 3.12) × (1 + ${rules.waste.gypsum ?? 0.1})) · לוח 120×260 ס"מ`
        : `ceil((ceiling area / 3.12) × (1 + ${rules.waste.gypsum ?? 0.1})) · 120×260 cm board`;
    case "gypsum_walls":
      return he
        ? `ceil((שטח קירות נטו / 3.12) × (1 + ${rules.waste.gypsum ?? 0.1})) · לוח 120×260 ס"מ`
        : `ceil((net wall area / 3.12) × (1 + ${rules.waste.gypsum ?? 0.1})) · 120×260 cm board`;
    case "gypsum_tracks":
      return he
        ? `ceil((היקף תקרה + מסלולי קיר) × (1 + ${rules.waste.gypsum ?? 0.1}) / 3) · מסילה 3 מ'`
        : `ceil((ceiling perimeter + wall tracks) × (1 + ${rules.waste.gypsum ?? 0.1}) / 3) · 3 m track`;
    case "gypsum_studs":
      return he
        ? `ניצבי תקרה כל 40 ס״מ וניצבי קיר כל 60 ס״מ, כולל פחת, בפרופיל 3 מ'`
        : `Ceiling studs every 40 cm and wall studs every 60 cm, including waste, 3 m profiles`;
    case "block_mortar":
      return he ? `ceil(מספר בלוקים / 40)` : `ceil(block count / 40)`;
    case "formwork":
      return he ? `שטח רצפה, ובממ״ד גם שטח קירות` : `floor area, plus mamad wall area`;
    case "steel_bars":
      return he ? `ceil(משקל פלדה / (12 × 0.888))` : `ceil(steel weight / (12 × 0.888))`;
    case "binding_wire":
      return he ? `1% ממשקל הפלדה` : `1% of steel weight`;
    case "door_frames":
      return he ? "משקוף אחד לכל דלת" : "One frame per door";
    case "window_glass":
      return he ? "מספר חלונות × 1.20 × 1.20" : "Window count × 1.20 × 1.20";
    case "waterproofing":
      return he
        ? `(שטח גג + קירות חוץ) × (1 + ${rules.waste.waterproof})`
        : `(roof area + external walls) × (1 + ${rules.waste.waterproof})`;
    case "mamad_steel":
      return he
        ? `שטח קירות × ${rules.mamad.steel_ratio} × (1 + ${contingency})`
        : `wall area × ${rules.mamad.steel_ratio} × (1 + ${contingency})`;
    case "doors":
      return he ? "ספירת דלתות מהחדר, בלי רזרבה" : "Room door count, without contingency";
    case "windows":
      return he ? "ספירת חלונות מהחדר" : "Room window count";
    case "excavation":
      return he
        ? `אורך × רוחב × עומק × (1 + ${contingency})`
        : `length × width × depth × (1 + ${contingency})`;
    case "backfill":
      return he
        ? `(נפח חפירה − נפח יסוד) × 1.2 × (1 + ${contingency})`
        : `(excavation − foundation) × 1.2 × (1 + ${contingency})`;
    default:
      return he ? "הכמות נלקחת מתוצאת מנוע החישוב הקיים." : "Quantity comes from the existing calculation engine.";
  }
}

function usesStoredElementMeasures(itemKey: string): boolean {
  return itemKey.includes("column") || itemKey.includes("beam") || itemKey === "concrete_columns" || itemKey === "steel_columns" || itemKey === "concrete_beams" || itemKey === "steel_beams";
}

function roomInputs(room: Room, itemKey: string, he: boolean): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [
    { label: he ? `${room.name} · שטח` : `${room.name} · area`, value: `${room.areaM2}` },
    { label: he ? `${room.name} · קירות` : `${room.name} · walls`, value: `${room.wallAreaM2}` },
  ];
  if (itemKey.includes("column") || itemKey === "concrete_columns" || itemKey === "steel_columns") {
    rows.push({
      label: he ? `${room.name} · עמודים` : `${room.name} · columns`,
      value: `${room.numColumns ?? "—"} × ${room.colWidth ?? "—"} × ${room.colDepth ?? "—"} × ${room.colHeight ?? "—"}`,
    });
  }
  if (itemKey.includes("beam") || itemKey === "concrete_beams" || itemKey === "steel_beams") {
    rows.push({
      label: he ? `${room.name} · קורות` : `${room.name} · beams`,
      value: `${room.beamWidth ?? "—"} × ${room.beamHeight ?? "—"} × ${room.beamLength ?? "—"}`,
    });
  }
  if (itemKey === "doors") rows.push({ label: he ? `${room.name} · דלתות` : `${room.name} · doors`, value: `${room.doorCount ?? "—"}` });
  if (itemKey === "windows") rows.push({ label: he ? `${room.name} · חלונות` : `${room.name} · windows`, value: `${room.windowCount ?? "—"}` });
  if (itemKey === "steel_roof" || itemKey === "waterproofing") {
    rows.push({ label: he ? `${room.name} · גג` : `${room.name} · roof`, value: `${room.roofArea ?? "—"}` });
  }
  return rows;
}
