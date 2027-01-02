export interface EngineeringRulesConfig {
  code: string;
  country: string;
  concrete: {
    slab_thickness_default: number;
    beam_steel_ratio: [number, number];
    column_steel_ratio: [number, number];
    roof_steel_ratio: [number, number];
  };
  blocks: {
    internal_size_m2: number;
    external_size_m2: number;
  };
  waste: {
    blocks: number;
    tiles: number;
    paint: number;
    plaster: number;
    gypsum?: number;
    waterproof: number;
    contingency: number;
  };
  steel_grades: string[];
  mamad: {
    wall_thickness: number;
    steel_ratio: number;
  };
}

export interface RoomInput {
  id: string;
  name: string;
  floorNo: number;
  areaM2: number;
  wallAreaM2: number;
  ceilingAreaM2?: number;
  openingsAreaM2?: number;
  isBathroom?: boolean;
  isExternal?: boolean;
  isMamad?: boolean;
  isKitchen?: boolean;
  isStorage?: boolean;
  isHall?: boolean;
  mamadSharedWallAreaM2?: number;
  lengthM?: number;
  widthM?: number;
  ceilingHeightM?: number;
  wallFinish?: "gypsum" | "plaster" | "block";
  doorCount?: number;
  doorCountSource?: "vision" | "estimated" | "reconciled";
  windowCount?: number;
  numColumns?: number;
  colWidth?: number;
  colDepth?: number;
  colHeight?: number;
  beamWidth?: number;
  beamHeight?: number;
  beamLength?: number;
  slabThicknessM?: number;
  roofArea?: number;
  excavation?: { length: number; width: number; depth: number };
  foundationVolume?: number;
}

export interface CalculationResult {
  itemKey: string;
  description: string;
  descriptionHe: string;
  unit: string;
  quantity: number;
}

export interface TakeoffElement {
  id?: string;
  roomId?: string | null;
  type: string;
  dimensions?: unknown;
  geometry?: unknown;
  confidenceScore?: number;
}

/** Room row plus optional measurements already known to the caller. */
export interface TakeoffRoom {
  id: string | null;
  floorNo: number | null;
  name: string;
  areaM2: number | string | null;
  dimensions?: unknown;
  bbox?: unknown;
  wallAreaM2?: number;
  ceilingAreaM2?: number;
  openingsAreaM2?: number;
  isBathroom?: boolean;
  isExternal?: boolean;
  isMamad?: boolean;
  isKitchen?: boolean;
  isStorage?: boolean;
  isHall?: boolean;
  doorCount?: number;
  windowCount?: number;
  numColumns?: number;
  colWidth?: number;
  colDepth?: number;
  colHeight?: number;
  beamWidth?: number;
  beamHeight?: number;
  beamLength?: number;
  slabThicknessM?: number;
  roofArea?: number;
  excavation?: { length: number; width: number; depth: number };
  foundationVolume?: number;
}

export interface TakeoffLine {
  itemKey: string;
  description: string;
  descriptionHe: string;
  unit: string;
  quantity: number;
}

export interface TakeoffBreakdownLine {
  roomId: string | null;
  floorNo: number;
  itemKey: string;
  description: string;
  unit: string;
  quantity: number;
}

export interface PricedItem {
  itemKey: string;
  unit: string;
  unitPrice: number | null;
}
