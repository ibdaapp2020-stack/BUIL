export type PlanKind = "architectural" | "gypsum" | "paint" | "steel" | "concrete" | "blocks" | "aluminum" | "doors" | "unknown";

export interface OcrWord {
  text: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DetectedRoomBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  pixelCount: number;
}

export interface AnalyzedRoom {
  name: string;
  floor: number;
  areaM2: number;
  lengthM?: number;
  widthM?: number;
  wallAreaM2: number;
  ceilingAreaM2: number;
  ceilingHeightM: number;
  bbox: [number, number, number, number];
  roomType: string;
  confidenceScore: number;
  isBathroom?: boolean;
  isExternal?: boolean;
  isMamad?: boolean;
  isKitchen?: boolean;
  isStorage?: boolean;
  isHall?: boolean;
  doorCount?: number;
  windowCount?: number;
}

export interface AnalyzedOpening {
  type: "door" | "window";
  roomName?: string;
  bbox: [number, number, number, number];
  widthM?: number;
  heightM?: number;
  confidenceScore: number;
}

export interface PlanAnalysisOutput {
  kind: PlanKind;
  ceilingHeightM: number;
  rooms: AnalyzedRoom[];
  openings?: AnalyzedOpening[];
  notes: string[];
  source: "ocr-geometry" | "fixture" | "dxf" | "ifc";
  geometry?: boolean;
  sheetRole?: string;
  floor?: number;
  rebar?: import("./rebarParse").RebarLayout | null;
}
