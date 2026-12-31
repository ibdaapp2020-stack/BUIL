export type Role = "user" | "admin";
export type Lang = "he" | "en";
export type JobStatus = "queued" | "processing" | "done" | "failed";
export type JobType = "vision" | "validation" | "calc" | "report";
export type ElementStatus = "auto" | "confirm" | "manual";
export type FileJobPhase = "picking" | "uploading" | "queued" | "processing" | "done" | "failed";
export type BoqCategory = "all" | "concrete" | "blocks" | "steel" | "tiles";
export type SortDir = "asc" | "desc";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  address: string | null;
  language: string;
  engineeringCode: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PlanFile {
  id: string;
  projectId: string;
  filename: string;
  originalName: string;
  mime: string;
  size: number;
  path?: string;
  contentUrl?: string;
  fileType: string;
  uploadedAt: string;
}

export interface Plan {
  id: string;
  projectId: string;
  fileId: string;
  floorsCount: number;
  scale: string | null;
  rawMeta: Record<string, unknown> | null;
  createdAt: string;
}

export interface Room {
  id: string;
  planId: string;
  floorNo: number;
  name: string;
  areaM2: number;
  wallAreaM2: number;
  ceilingAreaM2?: number;
  openingsAreaM2?: number;
  bbox: number[] | null;
  dimensions: Record<string, unknown> | null;
  isBathroom?: boolean;
  isExternal?: boolean;
  isMamad?: boolean;
  isKitchen?: boolean;
  isStorage?: boolean;
  isHall?: boolean;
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

export interface PlanElement {
  id: string;
  planId: string;
  roomId: string | null;
  type: string;
  geometry: { bbox?: number[] } | null;
  dimensions: Record<string, unknown> | null;
  confidenceScore: number;
  status: ElementStatus;
}

export interface Job {
  id: string;
  projectId: string;
  fileId: string | null;
  type: JobType;
  status: JobStatus;
  progress: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ItemAccuracyReason {
  code: string;
  severity: "info" | "warn" | "critical";
  message: string;
}

export interface ItemAccuracy {
  score: number;
  level: "high" | "medium" | "low";
  source: "measured" | "estimated" | "formula" | "reconciled";
  reasons: ItemAccuracyReason[];
}

export interface BoqLine {
  id: string;
  itemNo: number;
  itemKey: string;
  description: string;
  descriptionHe: string;
  unit: string;
  quantity: number;
  unitPrice: number | null;
  total: number | null;
  accuracy: ItemAccuracy;
}

export interface BreakdownLine {
  roomId: string;
  roomName: string;
  floorNo: number;
  itemKey: string;
  description: string;
  unit: string;
  quantity: number;
}

export interface ProjectAccuracy {
  score: number;
  level: "high" | "medium" | "low";
  avgElementConfidence: number;
  roomCount: number;
  doorCount: number;
  windowCount: number;
  columnCount: number;
  lowConfidenceCount: number;
  contingencyPercent: number;
}

export interface BoqResponse {
  boq: BoqLine[];
  breakdown: BreakdownLine[];
  roomCount: number;
  language: Lang;
  accuracy: ProjectAccuracy;
}

export interface SubscriptionInfo {
  tier: string;
  status: string;
  currentPeriodEnd: string | null;
}

export interface EngineeringRuleSummary {
  id: string;
  code: string;
  createdAt: string;
}

export interface EngineeringRules {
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

export interface UploadInput {
  name: string;
  type: string;
  size: number;
  blob?: Blob;
}

export interface UploadResult {
  jobId: string;
  jobStatus: JobStatus;
  file: PlanFile;
}

export interface ProjectQuery {
  search?: string;
  sort?: "title" | "createdAt" | "updatedAt";
  dir?: SortDir;
}

export interface ProjectSummary extends Project {
  planCount: number;
  roomCount: number;
  previewFileId: string | null;
  previewMime: string | null;
  hasBoq: boolean;
  boqItemCount: number;
}

export interface RoomUpdateInput {
  name?: string;
  areaM2?: number;
  wallAreaM2?: number;
  ceilingAreaM2?: number;
  openingsAreaM2?: number;
  doorCount?: number;
  windowCount?: number;
  floorNo?: number;
  isBathroom?: boolean;
  isExternal?: boolean;
  isMamad?: boolean;
  isKitchen?: boolean;
  isStorage?: boolean;
  isHall?: boolean;
}

export interface BoqQuery {
  lang: Lang;
  search?: string;
  category?: BoqCategory;
  sort?: "itemNo" | "description" | "quantity";
  dir?: SortDir;
}

export interface FileJobState {
  fileName: string;
  jobId?: string;
  phase: FileJobPhase;
  progress: number;
  error?: string;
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
