import path from "node:path";
import { inferRoomFlags, wallAreaFromSize } from "@/lib/calculations/calculations/room-metrics";
import { finishPlanOpenings, nearestRoomName, openingsFromRoomLayout } from "./openingsCore";
import { matchRoomLabel } from "./roomLabels";
import type { AnalyzedOpening, AnalyzedRoom, PlanAnalysisOutput } from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function ifcString(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "value" in value) {
    const inner = (value as { value?: unknown }).value;
    if (typeof inner === "string") return inner;
  }
  return "";
}

function convexHullArea(points: Array<{ x: number; y: number }>): number {
  if (points.length < 3) return 0;
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Array<{ x: number; y: number }> = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: Array<{ x: number; y: number }> = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const point = sorted[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, point) <= 0) upper.pop();
    upper.push(point);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  let sum = 0;
  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function applyMatrix(matrix: Array<number>, x: number, y: number, z: number): { x: number; y: number; z: number } {
  return {
    x: matrix[0]! * x + matrix[4]! * y + matrix[8]! * z + matrix[12]!,
    y: matrix[1]! * x + matrix[5]! * y + matrix[9]! * z + matrix[13]!,
    z: matrix[2]! * x + matrix[6]! * y + matrix[10]! * z + matrix[14]!,
  };
}

function parseStepOpenings(text: string, rooms: AnalyzedRoom[]): AnalyzedOpening[] {
  const openings: AnalyzedOpening[] = [];
  const doorCount = [...text.matchAll(/IFCDOOR\s*\(/gi)].length;
  const windowCount = [...text.matchAll(/IFCWINDOW\s*\(/gi)].length;
  const hosts = rooms.filter((room) => !room.isExternal && room.bbox[2] - room.bbox[0] >= 1);
  for (let i = 0; i < doorCount; i += 1) {
    const room = hosts[i % Math.max(hosts.length, 1)];
    if (!room) break;
    openings.push({
      type: "door",
      roomName: room.name,
      bbox: room.bbox,
      widthM: 0.9,
      heightM: 2.1,
      confidenceScore: 80,
    });
  }
  for (let i = 0; i < windowCount; i += 1) {
    const room = hosts[i % Math.max(hosts.length, 1)];
    if (!room) break;
    openings.push({
      type: "window",
      roomName: room.name,
      bbox: [room.bbox[0], room.bbox[1], room.bbox[0] + 2, room.bbox[1] + 2],
      widthM: 1.2,
      heightM: 1.2,
      confidenceScore: 80,
    });
  }
  return openings;
}

function parseStepSpaces(text: string): Array<{ name: string; areaM2: number }> {
  const spaces: Array<{ name: string; areaM2: number }> = [];
  const spaceRe = /IFCSPACE\s*\(([^;]+)\);/gi;
  let match: RegExpExecArray | null;
  while ((match = spaceRe.exec(text))) {
    const args = match[1] ?? "";
    const strings = [...args.matchAll(/'((?:[^']|'')*)'/g)].map((item) => item[1]!.replace(/''/g, "'"));
    const name = strings.find((item) => item && !/^[0-9A-Za-z_$]{22}$/.test(item)) ?? strings[1] ?? `חלל ${spaces.length + 1}`;
    spaces.push({ name, areaM2: 0 });
  }
  const areas = [...text.matchAll(/IFCQUANTITYAREA\s*\(\s*'[^']*'\s*,[^,]*,[^,]*,\s*([0-9.]+)/gi)].map((item) => Number(item[1]));
  spaces.forEach((space, index) => {
    if (areas[index] && areas[index]! > 0) space.areaM2 = areas[index]!;
  });
  return spaces;
}

function roomsFromSpaces(
  spaces: Array<{ name: string; areaM2: number; minX?: number; minY?: number; maxX?: number; maxY?: number }>,
  drawing?: { minX: number; minY: number; maxX: number; maxY: number },
): AnalyzedRoom[] {
  const usedNames = new Map<string, number>();
  const ceilingHeightM = 2.6;
  const rooms: AnalyzedRoom[] = [];
  spaces.forEach((space, index) => {
    const matched = matchRoomLabel(space.name, index);
    const labeled = matched.name.startsWith("חלל") && space.name.trim() ? space.name.trim() : matched.name;
    const seen = usedNames.get(labeled) ?? 0;
    usedNames.set(labeled, seen + 1);
    const name = seen === 0 ? labeled : `${labeled} ${seen + 1}`;
    const flags = inferRoomFlags(name, matched.roomType);
    const width = space.maxX != null && space.minX != null ? Math.abs(space.maxX - space.minX) : Math.sqrt(Math.max(space.areaM2, 1));
    const depth = space.maxY != null && space.minY != null ? Math.abs(space.maxY - space.minY) : Math.sqrt(Math.max(space.areaM2, 1));
    const measured = round2(space.areaM2 > 0 ? space.areaM2 : width * depth);
    if (measured < 1.2 && !space.name.trim()) return;
    const areaM2 = measured >= 1.2 ? measured : 0;
    const lengthM = round2(Math.max(width, depth));
    const widthM = round2(Math.min(width, depth));
    const spanX = drawing ? Math.max(drawing.maxX - drawing.minX, 1) : 1;
    const spanY = drawing ? Math.max(drawing.maxY - drawing.minY, 1) : 1;
    const bbox: [number, number, number, number] =
      drawing && space.minX != null && space.minY != null && space.maxX != null && space.maxY != null
        ? [
            round2(((space.minX - drawing.minX) / spanX) * 100),
            round2(((drawing.maxY - space.maxY) / spanY) * 100),
            round2(((space.maxX - drawing.minX) / spanX) * 100),
            round2(((drawing.maxY - space.minY) / spanY) * 100),
          ]
        : [10 + (index % 3) * 28, 10 + Math.floor(index / 3) * 28, 34 + (index % 3) * 28, 34 + Math.floor(index / 3) * 28];
    rooms.push({
      name,
      floor: 1,
      areaM2,
      lengthM,
      widthM,
      wallAreaM2: wallAreaFromSize(lengthM, widthM, ceilingHeightM, flags),
      ceilingAreaM2: flags.isExternal ? 0 : areaM2,
      ceilingHeightM,
      bbox,
      roomType: matched.roomType,
      confidenceScore: 84,
      isBathroom: flags.isBathroom,
      isExternal: flags.isExternal,
      isMamad: flags.isMamad,
      isKitchen: flags.isKitchen,
      isStorage: flags.isStorage,
      isHall: flags.isHall,
    });
  });
  return rooms;
}

async function analyzeIfcWithWebIfc(bytes: Uint8Array): Promise<PlanAnalysisOutput | null> {
  const webIfc = await import("web-ifc");
  const api = new webIfc.IfcAPI();
  const wasmDir = path.join(process.cwd(), "node_modules", "web-ifc");
  await api.Init((fileName) => path.join(wasmDir, fileName), true);
  const modelID = api.OpenModel(bytes);
  if (modelID < 0) return null;
  try {
    const ids = api.GetLineIDsWithType(modelID, webIfc.IFCSPACE);
    const spaces: Array<{ name: string; areaM2: number; minX: number; minY: number; maxX: number; maxY: number }> = [];
    for (let i = 0; i < ids.size(); i += 1) {
      const expressID = ids.get(i);
      const props = await api.properties.getItemProperties(modelID, expressID);
      const name = ifcString(props?.LongName) || ifcString(props?.Name) || `חלל ${i + 1}`;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const projectedXY: Array<{ x: number; y: number }> = [];
      const projectedXZ: Array<{ x: number; y: number }> = [];
      const projectedYZ: Array<{ x: number; y: number }> = [];
      let minZ = Infinity;
      let maxZ = -Infinity;
      try {
        const mesh = api.GetFlatMesh(modelID, expressID);
        for (let g = 0; g < mesh.geometries.size(); g += 1) {
          const placed = mesh.geometries.get(g);
          const geometry = api.GetGeometry(modelID, placed.geometryExpressID);
          const verts = api.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize());
          for (let v = 0; v < verts.length; v += 6) {
            const world = applyMatrix(placed.flatTransformation, verts[v]!, verts[v + 1]!, verts[v + 2]!);
            minX = Math.min(minX, world.x);
            minY = Math.min(minY, world.y);
            maxX = Math.max(maxX, world.x);
            maxY = Math.max(maxY, world.y);
            minZ = Math.min(minZ, world.z);
            maxZ = Math.max(maxZ, world.z);
            projectedXY.push({ x: world.x, y: world.y });
            projectedXZ.push({ x: world.x, y: world.z });
            projectedYZ.push({ x: world.y, y: world.z });
          }
          geometry.delete();
        }
        mesh.delete();
      } catch {
        // Space without tessellated geometry still contributes a named room.
      }
      const hullArea = Math.max(convexHullArea(projectedXY), convexHullArea(projectedXZ), convexHullArea(projectedYZ));
      const spans = [
        { area: Number.isFinite(minX) ? Math.max(0, maxX - minX) * Math.max(0, maxY - minY) : 0, minX, minY, maxX, maxY },
        { area: Number.isFinite(minX) ? Math.max(0, maxX - minX) * Math.max(0, maxZ - minZ) : 0, minX, minY: minZ, maxX, maxY: maxZ },
        { area: Number.isFinite(minY) ? Math.max(0, maxY - minY) * Math.max(0, maxZ - minZ) : 0, minX: minY, minY: minZ, maxX: maxY, maxY: maxZ },
      ].sort((a, b) => b.area - a.area);
      const best = spans[0]!;
      spaces.push({
        name,
        areaM2: hullArea > 1 ? hullArea : best.area,
        minX: Number.isFinite(best.minX) ? best.minX : 0,
        minY: Number.isFinite(best.minY) ? best.minY : 0,
        maxX: Number.isFinite(best.maxX) ? best.maxX : 1,
        maxY: Number.isFinite(best.maxY) ? best.maxY : 1,
      });
    }
    if (spaces.length === 0) return null;
    const drawing = {
      minX: Math.min(...spaces.map((space) => space.minX)),
      minY: Math.min(...spaces.map((space) => space.minY)),
      maxX: Math.max(...spaces.map((space) => space.maxX)),
      maxY: Math.max(...spaces.map((space) => space.maxY)),
    };
    const rooms = roomsFromSpaces(spaces, drawing);
    const openings: AnalyzedOpening[] = [];
    const collect = async (typeCode: number, kind: "door" | "window") => {
      const openingIds = api.GetLineIDsWithType(modelID, typeCode);
      for (let i = 0; i < openingIds.size(); i += 1) {
        const expressID = openingIds.get(i);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        try {
          const mesh = api.GetFlatMesh(modelID, expressID);
          for (let g = 0; g < mesh.geometries.size(); g += 1) {
            const placed = mesh.geometries.get(g);
            const geometry = api.GetGeometry(modelID, placed.geometryExpressID);
            const verts = api.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize());
            for (let v = 0; v < verts.length; v += 6) {
              const world = applyMatrix(placed.flatTransformation, verts[v]!, verts[v + 1]!, verts[v + 2]!);
              minX = Math.min(minX, world.x);
              minY = Math.min(minY, world.y);
              maxX = Math.max(maxX, world.x);
              maxY = Math.max(maxY, world.y);
            }
            geometry.delete();
          }
          mesh.delete();
        } catch {
          // Keep a counted opening even without tessellation.
        }
        const spanX = Math.max(drawing.maxX - drawing.minX, 1);
        const spanY = Math.max(drawing.maxY - drawing.minY, 1);
        const cx = Number.isFinite(minX) ? ((minX + maxX) / 2 - drawing.minX) / spanX * 100 : 50;
        const cy = Number.isFinite(minY) ? (drawing.maxY - (minY + maxY) / 2) / spanY * 100 : 50;
        const widthM = Number.isFinite(minX) ? round2(Math.max(maxX - minX, maxY - minY)) : kind === "door" ? 0.9 : 1.2;
        openings.push({
          type: kind,
          roomName: nearestRoomName(cx, cy, rooms),
          bbox: [round2(cx - 1.2), round2(cy - 1.2), round2(cx + 1.2), round2(cy + 1.2)],
          widthM: widthM > 0.4 && widthM < 4 ? widthM : kind === "door" ? 0.9 : 1.2,
          heightM: kind === "door" ? 2.1 : 1.2,
          confidenceScore: 90,
        });
      }
    };
    await collect(webIfc.IFCDOOR, "door");
    await collect(webIfc.IFCWINDOW, "window");
    const finished = finishPlanOpenings(rooms, openings.length > 0 ? openings : openingsFromRoomLayout(rooms));
    return {
      kind: "architectural",
      ceilingHeightM: 2.6,
      rooms: finished.rooms,
      openings: finished.openings,
      notes: [`ifc spaces ${rooms.length}`, "web-ifc", `${finished.openings.filter((item) => item.type === "door").length} doors`, `${finished.openings.filter((item) => item.type === "window").length} windows`],
      source: "ifc",
    };
  } finally {
    api.CloseModel(modelID);
  }
}

export async function analyzeIfcBytes(bytes: Uint8Array, fileName: string): Promise<PlanAnalysisOutput> {
  try {
    const parsed = await analyzeIfcWithWebIfc(bytes);
    if (parsed && parsed.rooms.length > 0) return parsed;
  } catch {
    // Fall through to the STEP text reader when WASM cannot open the file.
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const rooms = roomsFromSpaces(parseStepSpaces(text));
  const stepOpenings = parseStepOpenings(text, rooms);
  const finished = finishPlanOpenings(rooms, stepOpenings.length > 0 ? stepOpenings : openingsFromRoomLayout(rooms));
  return {
    kind: rooms.length > 0 ? "architectural" : "unknown",
    ceilingHeightM: 2.6,
    rooms: finished.rooms,
    openings: finished.openings,
    notes: [`ifc file ${fileName}`, `step spaces ${rooms.length}`],
    source: "ifc",
  };
}
