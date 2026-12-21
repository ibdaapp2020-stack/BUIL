import fs from 'fs';
import path from 'path';
import type { EngineeringRulesConfig } from '../types';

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
  calcPaint,
  calcPlaster,
  calcSteelBeams,
  calcSteelColumns,
  calcSteelRoof,
  calcWallTiles,
  calcWaterproofing,
  calculateRoomQuantities,
} from '@kammut/shared';

/** Load a rules file shipped with the API. SI lives in the shared package. */
export function loadRulesFromFile(code: string): EngineeringRulesConfig {
  const sharedSi = require.resolve('@kammut/shared/constants/SI.json');
  const filePath = code === 'SI' ? sharedSi : path.join(__dirname, '../config/engineering_rules', `${code}.json`);
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as EngineeringRulesConfig;
}
