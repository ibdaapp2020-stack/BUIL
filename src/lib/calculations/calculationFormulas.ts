import fs from "fs";
import path from "path";
import type { EngineeringRulesConfig } from "@/types/server";

export {
  applyContingency,
  calcBackfill,
  calcBlock15Internal,
  calcBlock20External,
  calcConcreteBeams,
  calcConcreteColumns,
  calcConcreteSlab,
  calcExcavation,
  calcFloorTiles,
  calcGypsumBoards,
  calcPaint,
  calcPlaster,
  calcSteelBeams,
  calcSteelColumns,
  calcSteelRoof,
  calcWallTiles,
  calcWaterproofing,
  calculateRoomQuantities,
} from "@/lib/calculations";

/** Load a rules file shipped with the app. SI lives in src/constants. */
export function loadRulesFromFile(code: string): EngineeringRulesConfig {
  const sharedSi = path.join(process.cwd(), "src/constants/SI.json");
  const filePath =
    code === "SI" ? sharedSi : path.join(process.cwd(), "src/lib/config/engineering_rules", `${code}.json`);
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as EngineeringRulesConfig;
}
