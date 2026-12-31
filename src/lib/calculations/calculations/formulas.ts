import type { CalculationResult, EngineeringRulesConfig, RoomInput } from "../types";
import { boqDescription, boqUnit } from "../constants/boq";

const mid = (range: [number, number]) => (range[0] + range[1]) / 2;

function line(itemKey: string, quantity: number): CalculationResult {
  return {
    itemKey,
    description: boqDescription(itemKey, 'en'),
    descriptionHe: boqDescription(itemKey, 'he'),
    unit: boqUnit(itemKey, 'he'),
    quantity,
  };
}

/** Block 15cm internal (pieces) */
export function calcBlock15Internal(wallArea: number, rules: EngineeringRulesConfig): number {
  return Math.ceil((wallArea / rules.blocks.internal_size_m2) * (1 + rules.waste.blocks));
}

/** Block 20cm external (pieces) */
export function calcBlock20External(wallArea: number, rules: EngineeringRulesConfig): number {
  return Math.ceil((wallArea / rules.blocks.external_size_m2) * (1 + rules.waste.blocks));
}

/** Concrete slab volume m³ */
export function calcConcreteSlab(roomArea: number, slabThickness?: number, rules?: EngineeringRulesConfig): number {
  const thickness = slabThickness ?? rules?.concrete.slab_thickness_default ?? 0.12;
  return roomArea * thickness;
}

/** Reinforced concrete volume for mamad walls. */
export function calcMamadConcrete(wallArea: number, rules: EngineeringRulesConfig): number {
  if (!Number.isFinite(wallArea) || wallArea <= 0) return 0;
  return wallArea * rules.mamad.wall_thickness;
}

function blockWallAreaM2(room: RoomInput): number {
  if (room.isMamad) return 0;
  return Math.max(0, room.wallAreaM2 - (room.mamadSharedWallAreaM2 ?? 0));
}

/** Concrete columns volume m³ */
export function calcConcreteColumns(
  numColumns: number,
  colWidth: number,
  colDepth: number,
  colHeight: number
): number {
  return numColumns * colWidth * colDepth * colHeight;
}

/** Concrete beams volume m³ */
export function calcConcreteBeams(beamWidth: number, beamHeight: number, beamLength: number): number {
  return beamWidth * beamHeight * beamLength;
}

/** Steel roof mesh kg */
export function calcSteelRoof(concreteVolumeM3: number, rules: EngineeringRulesConfig): number {
  return concreteVolumeM3 * mid(rules.concrete.roof_steel_ratio);
}

/** Steel beams kg */
export function calcSteelBeams(beamVolumeM3: number, rules: EngineeringRulesConfig): number {
  return beamVolumeM3 * mid(rules.concrete.beam_steel_ratio);
}

/** Steel columns kg */
export function calcSteelColumns(columnVolumeM3: number, rules: EngineeringRulesConfig): number {
  return columnVolumeM3 * mid(rules.concrete.column_steel_ratio);
}

/** Floor tiles area m² */
export function calcFloorTiles(roomArea: number, rules: EngineeringRulesConfig): number {
  return roomArea * (1 + rules.waste.tiles);
}

/** Wall tiles (bathroom) area m² */
export function calcWallTiles(wallArea: number, openingsArea: number, rules: EngineeringRulesConfig): number {
  return (wallArea - openingsArea) * (1 + rules.waste.tiles);
}

/** Paint two coats liters */
export function calcPaint(wallArea: number, ceilingArea: number, rules: EngineeringRulesConfig): number {
  return ((wallArea + ceilingArea) * 2 / 12) * (1 + rules.waste.paint);
}

/** Plaster bags for masonry walls. */
export function calcPlaster(wallArea: number, rules: EngineeringRulesConfig): number {
  return (wallArea / 5) * (1 + rules.waste.plaster);
}

/** Standard Israeli gypsum board: 1.20 × 2.60 m. */
export const GYPSUM_BOARD_WIDTH_M = 1.2;
export const GYPSUM_BOARD_LENGTH_M = 2.6;
export const GYPSUM_BOARD_AREA_M2 = GYPSUM_BOARD_WIDTH_M * GYPSUM_BOARD_LENGTH_M;

/** Gypsum boards needed for a finished area, including waste and rounded up. */
export function calcGypsumBoards(areaM2: number, rules: EngineeringRulesConfig): number {
  if (!Number.isFinite(areaM2) || areaM2 <= 0) return 0;
  const waste = rules.waste.gypsum ?? 0.1;
  return Math.ceil((areaM2 / GYPSUM_BOARD_AREA_M2) * (1 + waste));
}

/** Waterproofing area m² */
export function calcWaterproofing(roofArea: number, outsideWallArea: number, rules: EngineeringRulesConfig): number {
  return (roofArea + outsideWallArea) * (1 + rules.waste.waterproof);
}

/** Excavation volume m³ */
export function calcExcavation(length: number, width: number, depth: number): number {
  return length * width * depth;
}

/** Backfill volume m³ */
export function calcBackfill(excavationVolume: number, foundationVolume: number): number {
  return (excavationVolume - foundationVolume) * 1.2;
}

/** Extra construction contingency (default 6%) so takeoff isn't short. */
export function applyContingency(quantity: number, rules: EngineeringRulesConfig, asInteger = false): number {
  const factor = 1 + (rules.waste.contingency ?? 0.06);
  const value = quantity * factor;
  if (asInteger) return Math.ceil(value);
  return Math.round(value * 10000) / 10000;
}

/** Run all applicable formulas for a single room */
export function calculateRoomQuantities(room: RoomInput, rules: EngineeringRulesConfig): CalculationResult[] {
  const results: CalculationResult[] = [];
  const ceiling = room.ceilingAreaM2 ?? room.areaM2;
  const openings = room.openingsAreaM2 ?? 0;
  const masonryWallArea = blockWallAreaM2(room);

  if (masonryWallArea > 0 && !room.isExternal) {
    results.push(line('block15', calcBlock15Internal(masonryWallArea, rules)));
  }

  if (masonryWallArea > 0 && room.isExternal) {
    results.push(line('block20', calcBlock20External(masonryWallArea, rules)));
  }

  if (room.isMamad && room.wallAreaM2 > 0) {
    results.push(line('concrete_mamad', applyContingency(round4(calcMamadConcrete(room.wallAreaM2, rules)), rules)));
    results.push(
      line('mamad_steel', applyContingency(round2(room.wallAreaM2 * rules.mamad.steel_ratio), rules))
    );
  }

  const slabThickness =
    room.slabThicknessM ??
    (room.isMamad ? rules.mamad.wall_thickness : room.isExternal ? 0.05 : undefined);
  const slabVol = calcConcreteSlab(room.areaM2, slabThickness, rules);
  results.push(line('concrete_slab', applyContingency(round4(slabVol), rules)));

  if (room.numColumns && room.colWidth && room.colDepth && room.colHeight) {
    const colVol = calcConcreteColumns(room.numColumns, room.colWidth, room.colDepth, room.colHeight);
    results.push(line('concrete_columns', applyContingency(round4(colVol), rules)));
    results.push(line('steel_columns', applyContingency(round2(calcSteelColumns(colVol, rules)), rules)));
  }

  if (room.beamWidth && room.beamHeight && room.beamLength) {
    const beamVol = calcConcreteBeams(room.beamWidth, room.beamHeight, room.beamLength);
    results.push(line('concrete_beams', applyContingency(round4(beamVol), rules)));
    results.push(line('steel_beams', applyContingency(round2(calcSteelBeams(beamVol, rules)), rules)));
  }

  if (room.roofArea && room.roofArea > 0) {
    const roofConcrete = calcConcreteSlab(room.roofArea, undefined, rules);
    results.push(line('steel_roof', applyContingency(round2(calcSteelRoof(roofConcrete, rules)), rules)));
  }

  results.push(line('floor_tiles', round4(calcFloorTiles(room.areaM2, rules))));

  if (room.isBathroom && room.wallAreaM2 > 0) {
    results.push(line('wall_tiles', round4(calcWallTiles(room.wallAreaM2, openings, rules))));
  }

  if (room.isKitchen && room.wallAreaM2 > 0) {
    const kitchenWall = room.wallAreaM2 * 0.45;
    results.push(line('kitchen_tiles', round4(calcWallTiles(kitchenWall, kitchenWall * 0.1, rules))));
  }

  if (room.wallAreaM2 > 0 && !room.isExternal) {
    results.push(line('paint', round2(calcPaint(room.wallAreaM2, ceiling, rules))));
    results.push(line('plaster', round2(calcPlaster(room.wallAreaM2, rules))));
  }

  if (!room.isExternal && !room.isMamad && ceiling > 0) {
    results.push(line('gypsum_ceiling', calcGypsumBoards(ceiling, rules)));
  }

  if (room.wallFinish === 'gypsum' && room.wallAreaM2 > 0 && !room.isExternal && !room.isBathroom && !room.isMamad) {
    const netWall = Math.max(0, room.wallAreaM2 - (room.openingsAreaM2 ?? 0));
    results.push(line('gypsum_walls', calcGypsumBoards(netWall, rules)));
  }

  // Doors: prefer vision counts; halls only get doors when detected; else 1 per livable room.
  // No contingency on door/window counts — ceil(n*1.06) turns 1 door into 2.
  const doorCount =
    room.doorCount != null
      ? room.doorCount
      : !room.isExternal && !room.isStorage && !room.isHall && room.areaM2 > 2
        ? 1
        : 0;
  if (doorCount > 0) {
    results.push(line('doors', doorCount));
  }

  if (room.windowCount != null && room.windowCount > 0) {
    results.push(line('windows', room.windowCount));
  }

  if (room.excavation) {
    const { length, width, depth } = room.excavation;
    const excavVol = calcExcavation(length, width, depth);
    results.push(line('excavation', applyContingency(round4(excavVol), rules)));
    if (room.foundationVolume != null) {
      results.push(line('backfill', applyContingency(round4(calcBackfill(excavVol, room.foundationVolume)), rules)));
    }
  }

  const outsideWall = room.isExternal ? room.wallAreaM2 : 0;
  const roof = room.roofArea ?? 0;
  if (outsideWall > 0 || roof > 0) {
    results.push(line('waterproofing', round4(calcWaterproofing(roof, outsideWall, rules))));
  }

  return results;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
