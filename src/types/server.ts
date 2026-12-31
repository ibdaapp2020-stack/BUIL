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
    /** Extra allowance on concrete/steel/openings (typ. 5–7%) so BOQ isn't short */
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
  /** Corridor / lobby / unlabeled passage */
  isHall?: boolean;
  /** From vision door elements; overrides 1-per-room heuristic when set */
  doorCount?: number;
  /** How doorCount was obtained */
  doorCountSource?: 'vision' | 'estimated' | 'reconciled';
  /** From vision window elements */
  windowCount?: number;
  numColumns?: number;
  colWidth?: number;
  colDepth?: number;
  colHeight?: number;
  beamWidth?: number;
  beamHeight?: number;
  beamLength?: number;
  /** Concrete slab thickness (m) from vision slab element */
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

export interface VisionElement {
  type: string;
  geometry?: Record<string, unknown>;
  dimensions?: Record<string, unknown>;
  confidenceScore: number;
  floor?: number;
  roomName?: string;
}

/** Detected room/space from plan — separate from structural elements */
export interface VisionRoom {
  name: string;
  floor?: number;
  area_m2?: number;
  /** Normalized bounding box [x1, y1, x2, y2] on 0–100 scale */
  bbox?: number[];
  confidenceScore?: number;
  roomType?: string;
  length_m?: number;
  width_m?: number;
  wall_area_m2?: number;
  ceiling_area_m2?: number;
  ceiling_height_m?: number;
  door_count?: number;
  window_count?: number;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  jti: string;
}

export type ElementStatus = 'auto' | 'confirm' | 'manual';
export type JobStatus = 'queued' | 'processing' | 'done' | 'failed';
export type JobType = 'vision' | 'validation' | 'calc' | 'report';
