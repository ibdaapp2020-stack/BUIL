import si from "@/constants/SI.json";
import { buildTakeoff } from "@/lib/calculations/client/aggregate";
import { mergeAvrahamiProjects } from "@/mocks/avrahamiProjects";
import type { EngineeringRules, PlanElement, Room } from "@/types/domain";

export const SI_RULES = si as EngineeringRules;

export const DEMO_PASSWORD = "P@ssw0rd";
export const DEMO_USER_ID = "22222222-2222-4222-8222-222222222222";
export const DEMO_ADMIN_ID = "33333333-3333-4333-8333-333333333333";
export const DEMO_PROJECT_ID = "11111111-1111-4111-8111-111111111111";
export const DEMO_PLAN_ID = "44444444-4444-4444-8444-444444444444";
export const DEMO_FILE_ID = "55555555-5555-4555-8555-555555555555";

const SEEDED_AT = "2026-01-15T10:00:00.000Z";

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  password: string;
}

export interface StoredBoqItem {
  id: string;
  projectId: string;
  itemNo: number;
  itemKey: string;
  quantity: number;
  unitPrice: number | null;
}

export interface StoredBreakdown {
  projectId: string;
  roomId: string;
  roomName: string;
  floorNo: number;
  itemKey: string;
  quantity: number;
}

export interface StoredJob {
  id: string;
  projectId: string;
  fileId: string | null;
  type: "vision" | "validation" | "calc" | "report";
  status: "queued" | "processing" | "done" | "failed";
  progress: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string;
  failCode: string | null;
  applied: boolean;
  fileName: string | null;
  analysisReady?: boolean;
  analysis?: {
    kind: string;
    ceilingHeightM: number;
    notes: string[];
    geometry?: boolean;
    sheetRole?: string;
    floor?: number;
    rebar?: unknown;
    rooms: Array<{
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
      doorCount?: number;
      windowCount?: number;
      isBathroom?: boolean;
      isExternal?: boolean;
      isMamad?: boolean;
      isKitchen?: boolean;
      isStorage?: boolean;
      isHall?: boolean;
    }>;
    openings?: Array<{
      type: "door" | "window";
      roomName?: string;
      bbox: [number, number, number, number];
      widthM?: number;
      heightM?: number;
      confidenceScore: number;
    }>;
  } | null;
}

export interface StoredRule {
  id: string;
  code: string;
  createdAt: string;
  jsonConfig: EngineeringRules;
}

export interface MockDatabase {
  users: StoredUser[];
  projects: import("@/types/domain").Project[];
  files: import("@/types/domain").PlanFile[];
  plans: import("@/types/domain").Plan[];
  rooms: Room[];
  elements: PlanElement[];
  jobs: StoredJob[];
  boq: StoredBoqItem[];
  breakdown: StoredBreakdown[];
  rules: StoredRule[];
  subscriptions: {
    userId: string;
    tier: string;
    status: string;
    currentPeriodEnd: string | null;
  }[];
  sessions: { token: string; userId: string }[];
}

function villaRooms(): Room[] {
  const planId = DEMO_PLAN_ID;
  return [
    {
      id: "room-salon",
      planId,
      floorNo: 1,
      name: "סלון",
      areaM2: 32,
      wallAreaM2: 46,
      bbox: [8, 8, 48, 42],
      dimensions: { room_type: "room" },
      doorCount: 2,
      windowCount: 2,
      doorCountSource: "vision",
      numColumns: 2,
      colWidth: 0.3,
      colDepth: 0.3,
      colHeight: 2.8,
      beamWidth: 0.2,
      beamHeight: 0.4,
      beamLength: 6,
    },
    {
      id: "room-kitchen",
      planId,
      floorNo: 1,
      name: "מטבח",
      areaM2: 14,
      wallAreaM2: 22,
      isKitchen: true,
      bbox: [50, 8, 78, 36],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 1,
      doorCountSource: "vision",
    },
    {
      id: "room-parents",
      planId,
      floorNo: 1,
      name: "חדר הורים",
      areaM2: 16,
      wallAreaM2: 24,
      bbox: [8, 46, 40, 78],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 1,
      doorCountSource: "vision",
    },
    {
      id: "room-bath",
      planId,
      floorNo: 1,
      name: "מקלחת",
      areaM2: 6,
      wallAreaM2: 16,
      isBathroom: true,
      bbox: [42, 46, 62, 70],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 0,
      doorCountSource: "vision",
    },
    {
      id: "room-mamad",
      planId,
      floorNo: 1,
      name: 'ממ"ד',
      areaM2: 9,
      wallAreaM2: 18,
      isMamad: true,
      bbox: [64, 46, 86, 74],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 0,
      doorCountSource: "vision",
    },
    {
      id: "room-balcony",
      planId,
      floorNo: 1,
      name: "מרפסת",
      areaM2: 12,
      wallAreaM2: 14,
      isExternal: true,
      roofArea: 12,
      bbox: [50, 76, 90, 96],
      dimensions: { room_type: "hall" },
      doorCount: 1,
      windowCount: 0,
      doorCountSource: "vision",
    },
    {
      id: "room-hall",
      planId,
      floorNo: 1,
      name: "מסדרון",
      areaM2: 8,
      wallAreaM2: 18,
      isHall: true,
      bbox: [28, 38, 52, 48],
      dimensions: { room_type: "hall" },
      doorCount: 0,
      windowCount: 0,
      doorCountSource: "vision",
    },
  ];
}

function villaElements(): PlanElement[] {
  return [
    {
      id: "el-door",
      planId: DEMO_PLAN_ID,
      roomId: "room-salon",
      type: "door",
      geometry: { bbox: [18, 24, 52, 70] },
      dimensions: null,
      confidenceScore: 92,
      status: "auto",
    },
    {
      id: "el-window",
      planId: DEMO_PLAN_ID,
      roomId: "room-salon",
      type: "window",
      geometry: { bbox: [70, 18, 140, 52] },
      dimensions: null,
      confidenceScore: 76,
      status: "manual",
    },
    {
      id: "el-column",
      planId: DEMO_PLAN_ID,
      roomId: "room-salon",
      type: "column",
      geometry: { bbox: [150, 90, 190, 140] },
      dimensions: null,
      confidenceScore: 64,
      status: "manual",
    },
    {
      id: "el-wall",
      planId: DEMO_PLAN_ID,
      roomId: "room-parents",
      type: "wall",
      geometry: { bbox: [24, 100, 90, 150] },
      dimensions: null,
      confidenceScore: 88,
      status: "auto",
    },
  ];
}

export function createSeed(): MockDatabase {
  const rooms = villaRooms();
  const elements = villaElements();
  const takeoff = buildTakeoff(rooms, SI_RULES, elements);
  const seeded: MockDatabase = {
    users: [
      {
        id: DEMO_USER_ID,
        email: "u@test.com",
        name: "Test User",
        role: "user",
        password: DEMO_PASSWORD,
      },
      {
        id: DEMO_ADMIN_ID,
        email: "admin@test.com",
        name: "Admin",
        role: "admin",
        password: DEMO_PASSWORD,
      },
    ],
    projects: [
      {
        id: DEMO_PROJECT_ID,
        userId: DEMO_USER_ID,
        title: "וילה הרצליה",
        address: "הנדיב 12, הרצליה",
        language: "he",
        engineeringCode: "SI",
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
        deletedAt: null,
      },
    ],
    files: [
      {
        id: DEMO_FILE_ID,
        projectId: DEMO_PROJECT_ID,
        filename: "villa-herzliya.pdf",
        originalName: "villa-herzliya.pdf",
        mime: "application/pdf",
        size: 240_000,
        path: "mock://villa-herzliya.pdf",
        fileType: "pdf",
        uploadedAt: SEEDED_AT,
      },
    ],
    plans: [
      {
        id: DEMO_PLAN_ID,
        projectId: DEMO_PROJECT_ID,
        fileId: DEMO_FILE_ID,
        floorsCount: 1,
        scale: "1:50",
        rawMeta: { source: "mock-seed", note: "Sample rooms for test mode. Not an AI reading of a plan." },
        createdAt: SEEDED_AT,
      },
    ],
    rooms,
    elements,
    jobs: [],
    boq: takeoff.items.map((item, index) => ({
      id: `boq-${index + 1}`,
      projectId: DEMO_PROJECT_ID,
      itemNo: index + 1,
      itemKey: item.itemKey,
      quantity: item.quantity,
      unitPrice: null,
    })),
    breakdown: takeoff.breakdown.map((line) => ({
      projectId: DEMO_PROJECT_ID,
      ...line,
    })),
    rules: [
      {
        id: "rule-si",
        code: "SI",
        createdAt: SEEDED_AT,
        jsonConfig: SI_RULES,
      },
    ],
    subscriptions: [
      {
        userId: DEMO_USER_ID,
        tier: "basic",
        status: "active",
        currentPeriodEnd: "2026-12-31T00:00:00.000Z",
      },
      {
        userId: DEMO_ADMIN_ID,
        tier: "pro",
        status: "active",
        currentPeriodEnd: "2026-12-31T00:00:00.000Z",
      },
    ],
    sessions: [],
  };
  mergeAvrahamiProjects(seeded);
  return seeded;
}
