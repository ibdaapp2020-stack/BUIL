import Anthropic from '@anthropic-ai/sdk';
import { config } from "@/lib/config";
import type { VisionElement, VisionRoom } from "@/types/server";
import { confidenceToStatus } from "@/utils/helpers";
import { prepareVisionContent } from './visionPayloadPrep';
import { parseVisionJsonObject, VisionJsonError } from './visionJson';

export interface PlanMetadata {
  projectTitle: string | null;
  address: string | null;
  titleConfidence: number;
}

export interface PlanAnalysisResult {
  metadata: PlanMetadata;
  rooms: VisionRoom[];
  elements: VisionElement[];
}

/** Stable error codes the Flutter client can localize. */
export class VisionAnalysisError extends Error {
  constructor(
    public readonly code:
      | 'VISION_JSON_PARSE'
      | 'VISION_TRUNCATED'
      | 'VISION_EMPTY'
      | 'VISION_NO_RESPONSE'
      | 'VISION_REQUEST_TOO_LARGE'
      | 'VISION_RATE_LIMIT'
      | 'VISION_FAILED',
    message?: string
  ) {
    super(message ?? code);
    this.name = 'VisionAnalysisError';
  }
}

const VISION_PROMPT = `You are analyzing an Israeli architectural floor plan (PDF or image).

Return JSON only with this exact shape:
{
  "metadata": { "projectTitle": "string|null", "address": "string|null", "titleConfidence": 0-100 },
  "rooms": [
    {
      "name": "Hebrew room label as written on plan",
      "floor": 1,
      "area_m2": 12.5,
      "bbox": [x1, y1, x2, y2],
      "confidenceScore": 0-100,
      "roomType": "living|bedroom|bathroom|kitchen|mamad|balcony|service|hall|storage|other"
    }
  ],
  "elements": [
    {
      "type": "wall|door|window|column|beam|slab|mamad",
      "geometry": { "bbox": [x1, y1, x2, y2] },
      "dimensions": {},
      "confidenceScore": 0-100,
      "floor": 1,
      "roomName": "parent room name if known"
    }
  ]
}

CRITICAL rules for rooms:
- Extract EVERY distinct labeled space on the plan: סלון, חדר הורים, חדר שינה, ממ"ד, מרפסת, מקלחת, שירותים, מטבח, מעבר, חדר שירות, מחסן, לובי, חדר מדרגות, חניה, מחסן בניין, גג, etc.
- Plan types you MUST handle:
  * Single apartment / דירה — expect 6–20 rooms.
  * Residential building / בניין מגורים — floor plans, typical floors, stair cores, lobbies, parking. Extract ALL units and common areas on the sheet; set floor number correctly; do NOT collapse many apartments into one room.
  * Villa / multi-floor house — extract every floor's rooms with correct floor numbers.
- Do NOT collapse the whole plan into one room.
- Read room names from text labels inside or beside each space.
- bbox: normalized coordinates 0–100 relative to the plan drawing (top-left origin). x1,y1 = top-left corner, x2,y2 = bottom-right.
- area_m2: use written area on plan if visible, else estimate from scale (common scales 1:50, 1:100).
- Include ממ"ד (safe room) if present.
- If multiple floors appear, set floor number per room.
- For stairwells / חדר מדרגות / פיר מעלית use roomType "hall" (or "other" if unsure) and estimate area.

Rules for elements (MUST extract — used for BOQ quantities):
- DOORS (critical — AI often miscounts):
  * Count each physical door leaf ONCE. A door swing arc + the leaf = ONE door, not two.
  * Do NOT count empty wall openings, niches, or unmarked passages as doors.
  * Do NOT count balcony/terrace sliding openings as doors unless a door leaf/symbol is clearly drawn.
  * Apartment: ~1 door per bedroom/bath/kitchen/mamad + living entry; halls may share doors — do not invent extras.
  * Residential building sheets: count unit entrance doors and stair/lobby doors; do not invent one door per unlabeled corridor segment.
  * If unsure whether a mark is a door, omit it and lower confidence rather than inventing.
  * Place each door's bbox tightly on the leaf/frame; link roomName to the room the door opens into.
- Count EVERY window (חלון) as a separate element. Do not confuse windows with doors.
- Count EVERY concrete column (עמוד) and beam (קורה) as separate elements. These are בטון (concrete) quantities.
- Include at least one slab element per floor with dimensions.thickness_m (default 0.12 if unknown).
- For door/window set dimensions: { "width_m": number, "height_m": number } (estimate if not labeled).
- For column set dimensions: { "width_m": number, "depth_m": number, "height_m": number } (typical 0.3×0.3×2.75 if unknown).
- For beam set dimensions: { "width_m": number, "height_m": number, "length_m": number }.
- Link each element to its room via roomName when possible; unlinked structural elements are still required.
- Do NOT put rooms only in elements — every space MUST appear in the rooms array.
- Prefer precision over speed: after drafting JSON, re-count doors and windows against the plan once more.
- Set confidenceScore honestly: 90+ only when label/symbol is clear; 60–75 when estimated.

Rules for empty / circulation spaces:
- ALWAYS include corridors, passages, lobbies, stair cores and unlabeled circulation as rooms (מעבר / מעברים / לובי / מסדרון / חדר מדרגות) with roomType "hall" and estimated area_m2.
- Empty floor area between rooms still belongs to a hall/passage room — never leave it out of the rooms array.
- Parking / חניה areas: include as rooms with roomType "other" (or "storage") and estimated area when labeled.

Rules for metadata.projectTitle:
- Return a SHORT descriptive title (max 50 Hebrew/Latin chars), e.g. "דירת 4 חדרים", "משפ' כהן – קומה 3", "וילה חד-משפחתית".
- Prefer text from the plan title block / drawing header when clearly visible.
- If no formal title on the plan, INFER from rooms, floors, and unit type — never use the uploaded file name.
- Set titleConfidence 85+ when read from the plan, 70–84 when inferred from layout/content.
- Return null only if the plan is unreadable.

JSON output rules (critical — malformed JSON fails the job):
- Return ONE JSON object only. No markdown fences, no commentary before/after.
- Use double quotes for all keys and string values.
- Escape any double quotes inside Hebrew/Latin strings as \\".
- Prefer shorter room names if needed — never truncate mid-string.
- Keep arrays complete: every opened [ or { must be closed.`;

const JSON_REPAIR_PROMPT = `Your previous reply was not valid JSON (parse error or truncation).
Return ONLY a corrected JSON object with the same schema (metadata, rooms, elements).
No markdown, no explanation. Prefer slightly fewer rooms/elements over truncated or invalid JSON.
Ensure every string is closed and every brace/bracket is balanced.`;

const DEFAULT_PROJECT_TITLES = new Set([
  'פרויקט חדש',
  'new project',
  'פרויקט',
  'project',
  'untitled',
  'ללא שם',
]);

const MAX_OUTPUT_TOKENS = 16_384;

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic({
      apiKey: config.claudeApiKey,
      // Large residential / multi-sheet plans can take several minutes
      timeout: 300_000,
    });
  }
  return client;
}

function extractBbox(geometry?: Record<string, unknown>): number[] | undefined {
  const bbox = geometry?.bbox;
  if (Array.isArray(bbox) && bbox.length >= 4) {
    return bbox.slice(0, 4).map((n) => Number(n));
  }
  return undefined;
}

export function collectRoomsFromAnalysis(analysis: PlanAnalysisResult): VisionRoom[] {
  const byKey = new Map<string, VisionRoom>();

  const add = (room: VisionRoom) => {
    const name = room.name?.trim();
    if (!name || name.length < 2) return;
    const floor = room.floor ?? 1;
    const key = `${floor}:${name}`;
    const existing = byKey.get(key);
    if (!existing || (room.confidenceScore ?? 0) > (existing.confidenceScore ?? 0)) {
      byKey.set(key, {
        name,
        floor,
        area_m2: room.area_m2 ?? existing?.area_m2,
        bbox: room.bbox ?? existing?.bbox,
        confidenceScore: room.confidenceScore ?? existing?.confidenceScore ?? 80,
        roomType: room.roomType ?? existing?.roomType,
        length_m: room.length_m ?? existing?.length_m,
        width_m: room.width_m ?? existing?.width_m,
        wall_area_m2: room.wall_area_m2 ?? existing?.wall_area_m2,
        ceiling_area_m2: room.ceiling_area_m2 ?? existing?.ceiling_area_m2,
        ceiling_height_m: room.ceiling_height_m ?? existing?.ceiling_height_m,
        door_count: room.door_count ?? existing?.door_count,
        window_count: room.window_count ?? existing?.window_count,
      });
    }
  };

  for (const r of analysis.rooms ?? []) add(r);

  for (const el of analysis.elements) {
    const name = el.roomName?.trim();
    if (el.type === 'room' && name) {
      add({
        name,
        floor: el.floor ?? 1,
        area_m2: (el.dimensions as Record<string, number>)?.area_m2,
        bbox: extractBbox(el.geometry),
        confidenceScore: el.confidenceScore,
      });
    }
  }

  return [...byKey.values()];
}

export function isDefaultProjectTitle(title: string | null | undefined): boolean {
  if (!title?.trim()) return true;
  const norm = title.trim().toLowerCase();
  if (DEFAULT_PROJECT_TITLES.has(norm)) return true;
  return /^new project(\s*\d+)?$/i.test(norm) || /^פרויקט חדש(\s*\d+)?$/.test(title.trim());
}

/** Realistic multi-room test data matching Israeli apartment plans */
export function getTestPlanAnalysis(): PlanAnalysisResult {
  const rooms: VisionRoom[] = [
    { name: 'סלון', floor: 1, area_m2: 24.5, bbox: [5, 38, 38, 68], confidenceScore: 96, roomType: 'living' },
    { name: 'חדר הורים', floor: 1, area_m2: 17.4, bbox: [40, 38, 62, 58], confidenceScore: 95, roomType: 'bedroom' },
    { name: 'ח. שינה 1', floor: 1, area_m2: 11.47, bbox: [64, 38, 82, 52], confidenceScore: 94, roomType: 'bedroom' },
    { name: 'ח. שינה 2', floor: 1, area_m2: 10.2, bbox: [64, 54, 82, 68], confidenceScore: 93, roomType: 'bedroom' },
    { name: 'ממ"ד', floor: 1, area_m2: 10.18, bbox: [84, 38, 97, 52], confidenceScore: 97, roomType: 'mamad' },
    { name: 'מטבח', floor: 1, area_m2: 12.8, bbox: [5, 18, 28, 36], confidenceScore: 92, roomType: 'kitchen' },
    { name: 'מק. הורים', floor: 1, area_m2: 4.29, bbox: [40, 60, 52, 70], confidenceScore: 91, roomType: 'bathroom' },
    { name: 'מק. ילדים', floor: 1, area_m2: 3.8, bbox: [54, 60, 64, 70], confidenceScore: 90, roomType: 'bathroom' },
    { name: 'מרפסת קד.', floor: 1, area_m2: 37.25, bbox: [5, 72, 50, 95], confidenceScore: 88, roomType: 'balcony' },
    { name: 'מרפסת שירות', floor: 1, area_m2: 8.5, bbox: [84, 54, 97, 68], confidenceScore: 87, roomType: 'balcony' },
    { name: 'מעברים', floor: 1, area_m2: 19.21, bbox: [30, 38, 40, 68], confidenceScore: 85, roomType: 'hall' },
    { name: 'חדר שירות', floor: 1, area_m2: 4.95, bbox: [28, 18, 38, 36], confidenceScore: 86, roomType: 'service' },
  ];

  const elements: VisionElement[] = [
    { type: 'wall', geometry: { bbox: [5, 18, 97, 20] }, dimensions: { length_m: 8 }, confidenceScore: 90, floor: 1, roomName: 'סלון' },
    { type: 'door', geometry: { bbox: [35, 50, 38, 53] }, dimensions: { width_m: 0.9, height_m: 2.1 }, confidenceScore: 85, floor: 1, roomName: 'סלון' },
    { type: 'door', geometry: { bbox: [40, 48, 43, 51] }, dimensions: { width_m: 0.8, height_m: 2.1 }, confidenceScore: 84, floor: 1, roomName: 'חדר הורים' },
    { type: 'door', geometry: { bbox: [64, 45, 67, 48] }, dimensions: { width_m: 0.8, height_m: 2.1 }, confidenceScore: 84, floor: 1, roomName: 'ח. שינה 1' },
    { type: 'door', geometry: { bbox: [64, 58, 67, 61] }, dimensions: { width_m: 0.8, height_m: 2.1 }, confidenceScore: 83, floor: 1, roomName: 'ח. שינה 2' },
    { type: 'door', geometry: { bbox: [84, 42, 87, 45] }, dimensions: { width_m: 0.9, height_m: 2.1 }, confidenceScore: 86, floor: 1, roomName: 'ממ"ד' },
    { type: 'door', geometry: { bbox: [28, 28, 31, 31] }, dimensions: { width_m: 0.8, height_m: 2.1 }, confidenceScore: 82, floor: 1, roomName: 'מטבח' },
    { type: 'door', geometry: { bbox: [32, 45, 35, 48] }, dimensions: { width_m: 0.9, height_m: 2.1 }, confidenceScore: 80, floor: 1, roomName: 'מעברים' },
    { type: 'window', geometry: { bbox: [10, 72, 20, 74] }, dimensions: { width_m: 1.2, height_m: 1.4 }, confidenceScore: 82, floor: 1, roomName: 'מרפסת קד.' },
    { type: 'window', geometry: { bbox: [8, 38, 18, 40] }, dimensions: { width_m: 1.5, height_m: 1.4 }, confidenceScore: 84, floor: 1, roomName: 'סלון' },
    { type: 'window', geometry: { bbox: [45, 38, 55, 40] }, dimensions: { width_m: 1.2, height_m: 1.4 }, confidenceScore: 83, floor: 1, roomName: 'חדר הורים' },
    { type: 'window', geometry: { bbox: [70, 38, 78, 40] }, dimensions: { width_m: 1.0, height_m: 1.2 }, confidenceScore: 82, floor: 1, roomName: 'ח. שינה 1' },
    { type: 'window', geometry: { bbox: [70, 66, 78, 68] }, dimensions: { width_m: 1.0, height_m: 1.2 }, confidenceScore: 81, floor: 1, roomName: 'ח. שינה 2' },
    { type: 'column', geometry: { bbox: [38, 36, 41, 39] }, dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 }, confidenceScore: 88, floor: 1 },
    { type: 'column', geometry: { bbox: [62, 36, 65, 39] }, dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 }, confidenceScore: 87, floor: 1 },
    { type: 'column', geometry: { bbox: [38, 68, 41, 71] }, dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 }, confidenceScore: 86, floor: 1 },
    { type: 'column', geometry: { bbox: [82, 52, 85, 55] }, dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 }, confidenceScore: 85, floor: 1 },
    { type: 'beam', geometry: { bbox: [38, 36, 62, 39] }, dimensions: { width_m: 0.3, height_m: 0.5, length_m: 6 }, confidenceScore: 84, floor: 1 },
    { type: 'beam', geometry: { bbox: [5, 36, 38, 39] }, dimensions: { width_m: 0.3, height_m: 0.5, length_m: 5 }, confidenceScore: 83, floor: 1 },
    { type: 'slab', geometry: {}, dimensions: { thickness_m: 0.12 }, confidenceScore: 93, floor: 1 },
  ];

  return {
    metadata: {
      projectTitle: null,
      address: 'CON 2/3/3A',
      titleConfidence: 0,
    },
    rooms,
    elements,
  };
}

export function parseAnalysisResponse(text: string): PlanAnalysisResult {
  const parsed = parseVisionJsonObject(text) as {
    metadata?: Partial<PlanMetadata>;
    rooms?: VisionRoom[];
    elements?: VisionElement[];
  };

  const meta = parsed.metadata ?? {};
  const rooms = Array.isArray(parsed.rooms) ? parsed.rooms : [];
  const elements = Array.isArray(parsed.elements) ? parsed.elements : [];

  const result: PlanAnalysisResult = {
    metadata: {
      projectTitle: meta.projectTitle?.trim() || null,
      address: meta.address?.trim() || null,
      titleConfidence: typeof meta.titleConfidence === 'number' ? meta.titleConfidence : 0,
    },
    rooms,
    elements,
  };

  if (result.rooms.length === 0) {
    result.rooms = collectRoomsFromAnalysis(result);
  }

  return result;
}

function mapApiError(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('request_too_large') || lower.includes('too large') || lower.includes('413')) {
    throw new VisionAnalysisError('VISION_REQUEST_TOO_LARGE', msg);
  }
  if (lower.includes('rate_limit') || lower.includes('429') || lower.includes('overloaded')) {
    throw new VisionAnalysisError('VISION_RATE_LIMIT', msg);
  }
  if (err instanceof VisionJsonError) {
    throw new VisionAnalysisError(err.code, err.message);
  }
  if (err instanceof VisionAnalysisError) throw err;
  throw new VisionAnalysisError('VISION_FAILED', msg);
}

function textFromResponse(response: Anthropic.Message): string {
  const text = response.content.find((c) => c.type === 'text');
  if (!text || text.type !== 'text' || !text.text.trim()) {
    throw new VisionAnalysisError('VISION_NO_RESPONSE');
  }
  return text.text;
}

async function callClaude(
  messages: Anthropic.MessageParam[],
  maxTokens = MAX_OUTPUT_TOKENS
): Promise<{ text: string; stopReason: string | null }> {
  try {
    const response = await getClient().messages.create({
      model: config.visionModel,
      max_tokens: maxTokens,
      messages,
    });
    return {
      text: textFromResponse(response),
      stopReason: response.stop_reason ?? null,
    };
  } catch (err) {
    mapApiError(err);
  }
}

async function analyzePlanLocally(filePath: string, mime: string): Promise<PlanAnalysisResult> {
  const { analyzeUploadedPlan } = await import("@/lib/plans/analyzeUploadedPlan");
  const fs = await import("fs/promises");
  const bytes = await fs.readFile(filePath);
  const local = await analyzeUploadedPlan(bytes, mime, filePath);
  if (local.rooms.length === 0) {
    throw new VisionAnalysisError("VISION_EMPTY", "Plan analysis found no rooms");
  }
  return {
    metadata: {
      projectTitle: local.kind === "architectural" || local.kind === "unknown" ? "תוכנית אדריכלית" : `תוכנית ${local.kind}`,
      address: null,
      titleConfidence: 70,
    },
    rooms: local.rooms.map((room) => ({
      name: room.name,
      floor: room.floor,
      area_m2: room.areaM2,
      bbox: room.bbox,
      confidenceScore: room.confidenceScore,
      roomType: room.roomType,
      length_m: room.lengthM,
      width_m: room.widthM,
      wall_area_m2: room.wallAreaM2,
      ceiling_area_m2: room.ceilingAreaM2,
      ceiling_height_m: room.ceilingHeightM,
      door_count: room.doorCount,
      window_count: room.windowCount,
    })),
    elements: [
      ...local.rooms.map((room) => ({
        type: "room",
        geometry: { bbox: room.bbox },
        dimensions: {
          area_m2: room.areaM2,
          length_m: room.lengthM,
          width_m: room.widthM,
          wall_area_m2: room.wallAreaM2,
          ceiling_area_m2: room.ceilingAreaM2,
          ceiling_height_m: room.ceilingHeightM,
          door_count: room.doorCount,
          window_count: room.windowCount,
        },
        confidenceScore: room.confidenceScore,
        floor: room.floor,
        roomName: room.name,
      })),
      ...(local.openings ?? []).map((opening) => ({
        type: opening.type,
        geometry: { bbox: opening.bbox },
        dimensions: {
          width_m: opening.widthM,
          height_m: opening.heightM,
        },
        confidenceScore: opening.confidenceScore,
        floor: 1,
        roomName: opening.roomName,
      })),
    ],
  };
}

export async function analyzePlan(filePath: string, mime: string): Promise<PlanAnalysisResult> {
  const { isCadPlanName } = await import("@/lib/plans/fileKind");
  if (!config.claudeApiKey || config.visionTestMode || isCadPlanName(filePath, mime)) {
    return analyzePlanLocally(filePath, mime);
  }

  const fileBlocks = await prepareVisionContent(filePath, mime);
  const promptText =
    fileBlocks.length > 1
      ? `${VISION_PROMPT}\n\nNote: this plan was split into ${fileBlocks.length} page images (large PDF). Analyze ALL pages together as one project.`
      : VISION_PROMPT;

  const userContent: Anthropic.ContentBlockParam[] = [
    ...fileBlocks,
    { type: 'text', text: promptText },
  ];

  let lastRaw = '';
  let lastParseErr: unknown;

  // Attempt 1: full vision. Attempt 2: JSON repair follow-up (no re-upload of images when possible).
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let text: string;
      let stopReason: string | null;

      if (attempt === 0) {
        ({ text, stopReason } = await callClaude([{ role: 'user', content: userContent }]));
      } else {
        // Repair pass: ask Claude to fix the broken JSON (include plan again for accuracy)
        ({ text, stopReason } = await callClaude([
          { role: 'user', content: userContent },
          {
            role: 'assistant',
            content: lastRaw.slice(0, 120_000),
          },
          {
            role: 'user',
            content: `${JSON_REPAIR_PROMPT}\n\nParse error hint: ${
              lastParseErr instanceof Error ? lastParseErr.message : String(lastParseErr)
            }`,
          },
        ]));
      }

      lastRaw = text;

      if (stopReason === 'max_tokens') {
        // Try local truncate-repair before asking for a full redo
        try {
          return parseAnalysisResponse(text);
        } catch (e) {
          lastParseErr = e;
          if (attempt === 0) continue;
          throw new VisionAnalysisError('VISION_TRUNCATED', 'Model output hit max_tokens');
        }
      }

      return parseAnalysisResponse(text);
    } catch (err) {
      lastParseErr = err;
      if (err instanceof VisionAnalysisError && err.code !== 'VISION_JSON_PARSE' && err.code !== 'VISION_TRUNCATED' && err.code !== 'VISION_EMPTY') {
        throw err;
      }
      if (err instanceof VisionJsonError || (err instanceof VisionAnalysisError && (err.code === 'VISION_JSON_PARSE' || err.code === 'VISION_TRUNCATED' || err.code === 'VISION_EMPTY'))) {
        if (attempt === 0) continue;
        mapApiError(err);
      }
      if (attempt === 0 && !(err instanceof VisionAnalysisError && err.code.startsWith('VISION_REQUEST'))) {
        // Unexpected — one more repair attempt only for parse-like failures
        const msg = err instanceof Error ? err.message : String(err);
        if (/json|parse|position/i.test(msg)) continue;
      }
      mapApiError(err);
    }
  }

  mapApiError(lastParseErr ?? new VisionAnalysisError('VISION_JSON_PARSE'));
}

export { confidenceToStatus };
