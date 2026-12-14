import type { CalculationResult, EngineeringRules, RoomInput } from "@/types/domain";
import { boqDescription, boqUnit } from "@/services/calc/boq-i18n";

const mid = (range: [number, number]) => (range[0] + range[1]) / 2;

function line(itemKey: string, quantity: number): CalculationResult {
  return {
    itemKey,
    description: boqDescription(itemKey, "en"),
    descriptionHe: boqDescription(itemKey, "he"),
    unit: boqUnit(itemKey, "he"),
    quantity,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function calcBlock15Internal(wallArea: number, rules: EngineeringRules): number {
  return Math.ceil((wallArea / rules.blocks.internal_size_m2) * (1 + rules.waste.blocks));
}

export function calcBlock20External(wallArea: number, rules: EngineeringRules): number {
  return Math.ceil((wallArea / rules.blocks.external_size_m2) * (1 + rules.waste.blocks));
}

export function calcConcreteSlab(
  roomArea: number,
  slabThickness?: number,
  rules?: EngineeringRules,
): number {
  const thickness = slabThickness ?? rules?.concrete.slab_thickness_default ?? 0.12;
  return roomArea * thickness;
}

export function calcConcreteColumns(
  numColumns: number,
  colWidth: number,
  colDepth: number,
  colHeight: number,
): number {
  return numColumns * colWidth * colDepth * colHeight;
}

export function calcConcreteBeams(beamWidth: number, beamHeight: number, beamLength: number): number {
  return beamWidth * beamHeight * beamLength;
}

export function calcSteelRoof(concreteVolumeM3: number, rules: EngineeringRules): number {
  return concreteVolumeM3 * mid(rules.concrete.roof_steel_ratio);
}

export function calcSteelBeams(beamVolumeM3: number, rules: EngineeringRules): number {
  return beamVolumeM3 * mid(rules.concrete.beam_steel_ratio);
}

export function calcSteelColumns(columnVolumeM3: number, rules: EngineeringRules): number {
  return columnVolumeM3 * mid(rules.concrete.column_steel_ratio);
}

export function calcFloorTiles(roomArea: number, rules: EngineeringRules): number {
  return roomArea * (1 + rules.waste.tiles);
}

export function calcWallTiles(wallArea: number, openingsArea: number, rules: EngineeringRules): number {
  return (wallArea - openingsArea) * (1 + rules.waste.tiles);
}

export function calcPaint(wallArea: number, ceilingArea: number, rules: EngineeringRules): number {
  return ((wallArea + ceilingArea) * 2) / 12 * (1 + rules.waste.paint);
}

export function calcPlaster(wallArea: number, rules: EngineeringRules): number {
  return (wallArea / 5) * (1 + rules.waste.plaster);
}

export function calcWaterproofing(
  roofArea: number,
  outsideWallArea: number,
  rules: EngineeringRules,
): number {
  return (roofArea + outsideWallArea) * (1 + rules.waste.waterproof);
}

export function calcExcavation(length: number, width: number, depth: number): number {
  return length * width * depth;
}

export function calcBackfill(excavationVolume: number, foundationVolume: number): number {
  return (excavationVolume - foundationVolume) * 1.2;
}

export function applyContingency(quantity: number, rules: EngineeringRules, asInteger = false): number {
  const factor = 1 + (rules.waste.contingency ?? 0.06);
  const value = quantity * factor;
  if (asInteger) return Math.ceil(value);
  return Math.round(value * 10000) / 10000;
}

export function calculateRoomQuantities(room: RoomInput, rules: EngineeringRules): CalculationResult[] {
  const results: CalculationResult[] = [];
  const ceiling = room.ceilingAreaM2 ?? room.areaM2;
  const openings = room.openingsAreaM2 ?? 0;

  if (room.wallAreaM2 > 0 && !room.isExternal) {
    results.push(line("block15", calcBlock15Internal(room.wallAreaM2, rules)));
  }
  if (room.wallAreaM2 > 0 && room.isExternal) {
    results.push(line("block20", calcBlock20External(room.wallAreaM2, rules)));
  }
  if (room.isMamad && room.wallAreaM2 > 0) {
    results.push(
      line("mamad_steel", applyContingency(round2(room.wallAreaM2 * rules.mamad.steel_ratio), rules)),
    );
  }

  const slabThickness = room.slabThicknessM ?? (room.isExternal ? 0.05 : undefined);
  const slabVol = calcConcreteSlab(room.areaM2, slabThickness, rules);
  results.push(line("concrete_slab", applyContingency(round4(slabVol), rules)));

  if (room.numColumns && room.colWidth && room.colDepth && room.colHeight) {
    const colVol = calcConcreteColumns(room.numColumns, room.colWidth, room.colDepth, room.colHeight);
    results.push(line("concrete_columns", applyContingency(round4(colVol), rules)));
    results.push(line("steel_columns", applyContingency(round2(calcSteelColumns(colVol, rules)), rules)));
  }

  if (room.beamWidth && room.beamHeight && room.beamLength) {
    const beamVol = calcConcreteBeams(room.beamWidth, room.beamHeight, room.beamLength);
    results.push(line("concrete_beams", applyContingency(round4(beamVol), rules)));
    results.push(line("steel_beams", applyContingency(round2(calcSteelBeams(beamVol, rules)), rules)));
  }

  if (room.roofArea && room.roofArea > 0) {
    const roofConcrete = calcConcreteSlab(room.roofArea, undefined, rules);
    results.push(line("steel_roof", applyContingency(round2(calcSteelRoof(roofConcrete, rules)), rules)));
  }

  results.push(line("floor_tiles", round4(calcFloorTiles(room.areaM2, rules))));

  if (room.isBathroom && room.wallAreaM2 > 0) {
    results.push(line("wall_tiles", round4(calcWallTiles(room.wallAreaM2, openings, rules))));
  }
  if (room.isKitchen && room.wallAreaM2 > 0) {
    const kitchenWall = room.wallAreaM2 * 0.45;
    results.push(line("kitchen_tiles", round4(calcWallTiles(kitchenWall, kitchenWall * 0.1, rules))));
  }
  if (room.wallAreaM2 > 0 && !room.isExternal) {
    results.push(line("paint", round2(calcPaint(room.wallAreaM2, ceiling, rules))));
    results.push(line("plaster", round2(calcPlaster(room.wallAreaM2, rules))));
  }

  const doorCount =
    room.doorCount != null
      ? room.doorCount
      : !room.isExternal && !room.isStorage && !room.isHall && room.areaM2 > 2
        ? 1
        : 0;
  if (doorCount > 0) results.push(line("doors", doorCount));
  if (room.windowCount != null && room.windowCount > 0) results.push(line("windows", room.windowCount));

  if (room.excavation) {
    const { length, width, depth } = room.excavation;
    const excavVol = calcExcavation(length, width, depth);
    results.push(line("excavation", applyContingency(round4(excavVol), rules)));
    if (room.foundationVolume != null) {
      results.push(
        line("backfill", applyContingency(round4(calcBackfill(excavVol, room.foundationVolume)), rules)),
      );
    }
  }

  const outsideWall = room.isExternal ? room.wallAreaM2 : 0;
  const roof = room.roofArea ?? 0;
  if (outsideWall > 0 || roof > 0) {
    results.push(line("waterproofing", round4(calcWaterproofing(roof, outsideWall, rules))));
  }

  return results;
}
