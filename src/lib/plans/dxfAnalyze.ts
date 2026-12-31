import DxfParser, {
  type IDxf,
  type IEntity,
  type IInsertEntity,
  type ILineEntity,
  type ILwpolylineEntity,
  type IMtextEntity,
  type IPoint,
  type IPolylineEntity,
  type ITextEntity,
} from "dxf-parser";
import { inferRoomFlags, wallAreaFromSize } from "@/lib/calculations/calculations/room-metrics";
import { finishPlanOpenings, openingsFromCadMarks, openingsFromRoomLayout } from "./openingsCore";
import { detectPlanKind, matchRoomLabel } from "./roomLabels";
import type { AnalyzedRoom, PlanAnalysisOutput } from "./types";

interface IArcEntity extends IEntity {
  center: IPoint;
  radius: number;
}

const INSUNITS_TO_M: Record<number, number> = {
  1: 0.0254,
  2: 0.3048,
  4: 0.001,
  5: 0.01,
  6: 1,
  8: 0.0000254,
  10: 0.9144,
  14: 0.1,
};

export interface DxfPoint {
  x: number;
  y: number;
}

export interface DxfPolyline {
  points: DxfPoint[];
  closed: boolean;
  layer: string;
}

export interface DxfLabel {
  text: string;
  x: number;
  y: number;
}

export interface DxfMark {
  type: "door" | "window";
  x: number;
  y: number;
  widthM?: number;
}

export interface DxfDrawing {
  polylines: DxfPolyline[];
  labels: DxfLabel[];
  marks: DxfMark[];
  unitToM: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function asRecord(entity: IEntity): Record<string, unknown> {
  return entity as unknown as Record<string, unknown>;
}

function cleanCadText(raw: string): string {
  return raw
    .replace(/\\P/gi, " ")
    .replace(/\{\\[^;]*;/g, "")
    .replace(/\\[A-Za-z][^\\;]*;?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function polygonArea(points: DxfPoint[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function pointInPolygon(point: DxfPoint, polygon: DxfPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    const crosses = a.y > point.y !== b.y > point.y;
    if (!crosses) continue;
    const x = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || Number.EPSILON) + a.x;
    if (point.x < x) inside = !inside;
  }
  return inside;
}

function boundsOf(points: DxfPoint[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY };
}

function almostClosed(points: DxfPoint[]): boolean {
  if (points.length < 3) return false;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const span = Math.max(...points.map((point) => Math.hypot(point.x - first.x, point.y - first.y)), 1);
  return Math.hypot(first.x - last.x, first.y - last.y) <= span * 0.02;
}

function transformPoint(point: IPoint, insert: IInsertEntity): DxfPoint {
  const scaleX = insert.xScale || 1;
  const scaleY = insert.yScale || 1;
  const rad = ((insert.rotation || 0) * Math.PI) / 180;
  const x = point.x * scaleX;
  const y = point.y * scaleY;
  return {
    x: insert.position.x + x * Math.cos(rad) - y * Math.sin(rad),
    y: insert.position.y + x * Math.sin(rad) + y * Math.cos(rad),
  };
}

function collectEntities(dxf: IDxf): IEntity[] {
  const out: IEntity[] = [...(dxf.entities ?? [])];
  const inserts = (dxf.entities ?? []).filter((entity) => entity.type === "INSERT") as IInsertEntity[];
  for (const insert of inserts) {
    const block = dxf.blocks?.[insert.name];
    if (!block?.entities) continue;
    for (const entity of block.entities) {
      if (entity.type === "LWPOLYLINE") {
        const poly = entity as ILwpolylineEntity;
        out.push({
          ...poly,
          vertices: poly.vertices.map((vertex) => ({ ...vertex, ...transformPoint(vertex, insert) })),
        } as ILwpolylineEntity);
      } else if (entity.type === "POLYLINE") {
        const poly = entity as IPolylineEntity;
        out.push({
          ...poly,
          vertices: poly.vertices.map((vertex) => ({ ...vertex, ...transformPoint(vertex, insert) })),
        } as IPolylineEntity);
      } else if (entity.type === "LINE") {
        const line = entity as ILineEntity;
        out.push({
          ...line,
          vertices: line.vertices.map((vertex) => ({ ...vertex, ...transformPoint(vertex, insert) })),
        } as ILineEntity);
      } else if (entity.type === "TEXT") {
        const text = entity as ITextEntity;
        out.push({ ...text, startPoint: { ...text.startPoint, ...transformPoint(text.startPoint, insert) } } as ITextEntity);
      } else if (entity.type === "MTEXT") {
        const text = entity as IMtextEntity;
        out.push({ ...text, position: { ...text.position, ...transformPoint(text.position, insert) } } as IMtextEntity);
      }
    }
  }
  return out;
}

function unitToMeters(dxf: IDxf, points: DxfPoint[]): number {
  const header = dxf.header ?? {};
  const raw = header.$INSUNITS ?? header.INSUNITS;
  const code = typeof raw === "number" ? raw : Number(raw);
  if (Number.isFinite(code) && INSUNITS_TO_M[code]) return INSUNITS_TO_M[code]!;
  if (points.length === 0) return 0.001;
  const box = boundsOf(points);
  const span = Math.max(box.maxX - box.minX, box.maxY - box.minY);
  if (span > 200) return 0.001;
  if (span > 40) return 0.01;
  return 1;
}

export function parseDxfDrawing(text: string): DxfDrawing {
  const parser = new DxfParser();
  const dxf = parser.parseSync(text);
  if (!dxf) {
    return { polylines: [], labels: [], marks: [], unitToM: 0.001 };
  }
  const entities = collectEntities(dxf);
  const polylines: DxfPolyline[] = [];
  const labels: DxfLabel[] = [];
  const marks: DxfMark[] = [];
  const allPoints: DxfPoint[] = [];

  for (const entity of entities) {
    if (entity.type === "LWPOLYLINE") {
      const poly = entity as ILwpolylineEntity;
      const points = (poly.vertices ?? []).map((vertex) => ({ x: vertex.x, y: vertex.y }));
      if (points.length >= 2) {
        polylines.push({ points, closed: Boolean(poly.shape) || almostClosed(points), layer: poly.layer ?? "" });
        allPoints.push(...points);
      }
    } else if (entity.type === "POLYLINE") {
      const poly = entity as IPolylineEntity;
      const points = (poly.vertices ?? []).map((vertex) => ({ x: vertex.x, y: vertex.y }));
      if (points.length >= 2) {
        polylines.push({ points, closed: Boolean(poly.shape) || almostClosed(points), layer: poly.layer ?? "" });
        allPoints.push(...points);
      }
    } else if (entity.type === "LINE") {
      const line = entity as ILineEntity;
      const points = (line.vertices ?? []).map((vertex) => ({ x: vertex.x, y: vertex.y }));
      if (points.length >= 2) {
        polylines.push({ points, closed: false, layer: line.layer ?? "" });
        allPoints.push(...points);
      }
    } else if (entity.type === "TEXT") {
      const item = entity as ITextEntity;
      const textValue = cleanCadText(item.text ?? "");
      if (textValue) labels.push({ text: textValue, x: item.startPoint?.x ?? 0, y: item.startPoint?.y ?? 0 });
    } else if (entity.type === "MTEXT") {
      const item = entity as IMtextEntity;
      const textValue = cleanCadText(item.text ?? String(asRecord(entity).text ?? ""));
      if (textValue) labels.push({ text: textValue, x: item.position?.x ?? 0, y: item.position?.y ?? 0 });
    } else if (entity.type === "ARC") {
      const arc = entity as IArcEntity;
      if (arc.center) allPoints.push({ x: arc.center.x, y: arc.center.y });
    } else if (entity.type === "INSERT") {
      const insert = entity as IInsertEntity;
      if (insert.position) allPoints.push({ x: insert.position.x, y: insert.position.y });
    }
  }

  const unitToM = unitToMeters(dxf, allPoints);
  for (const entity of entities) {
    if (entity.type === "ARC") {
      const arc = entity as IArcEntity;
      const radiusM = (arc.radius ?? 0) * unitToM;
      if (arc.center && radiusM >= 0.55 && radiusM <= 1.35) {
        marks.push({ type: "door", x: arc.center.x, y: arc.center.y, widthM: round2(radiusM) });
      }
    } else if (entity.type === "INSERT") {
      const insert = entity as IInsertEntity;
      const name = `${insert.name ?? ""} ${insert.layer ?? ""}`;
      if (/door|דלת|\bdr\b/i.test(name) && insert.position) {
        marks.push({ type: "door", x: insert.position.x, y: insert.position.y, widthM: 0.9 });
      } else if (/window|חלון|\bwin\b/i.test(name) && insert.position) {
        marks.push({ type: "window", x: insert.position.x, y: insert.position.y, widthM: 1.2 });
      }
    }
  }
  for (const label of labels) {
    if (/דלת|door|\bD\d+/i.test(label.text)) marks.push({ type: "door", x: label.x, y: label.y });
    if (/חלון|window|\bW\d+/i.test(label.text)) marks.push({ type: "window", x: label.x, y: label.y });
  }

  return { polylines, labels, marks, unitToM };
}

function roomFromPolygon(
  polygon: DxfPolyline,
  labels: DxfLabel[],
  unitToM: number,
  drawing: { minX: number; minY: number; maxX: number; maxY: number },
  index: number,
  usedNames: Map<string, number>,
  ceilingHeightM: number,
): AnalyzedRoom | null {
  const areaM2 = round2(polygonArea(polygon.points) * unitToM * unitToM);
  if (areaM2 < 1.2 || areaM2 > 90) return null;
  const box = boundsOf(polygon.points);
  const lengthM = round2(Math.max(box.maxX - box.minX, box.maxY - box.minY) * unitToM);
  const widthM = round2(Math.min(box.maxX - box.minX, box.maxY - box.minY) * unitToM);
  const inside = labels.filter((label) => pointInPolygon({ x: label.x, y: label.y }, polygon.points));
  const nearby = inside.map((label) => label.text).join(" ");
  const matched = matchRoomLabel(nearby, index);
  const seen = usedNames.get(matched.name) ?? 0;
  usedNames.set(matched.name, seen + 1);
  const name = seen === 0 ? matched.name : `${matched.name} ${seen + 1}`;
  const flags = inferRoomFlags(name, matched.roomType);
  const spanX = Math.max(drawing.maxX - drawing.minX, 1);
  const spanY = Math.max(drawing.maxY - drawing.minY, 1);
  return {
    name,
    floor: 1,
    areaM2,
    lengthM,
    widthM,
    wallAreaM2: wallAreaFromSize(lengthM, widthM, ceilingHeightM, flags),
    ceilingAreaM2: flags.isExternal ? 0 : areaM2,
    ceilingHeightM,
    bbox: [
      round2(((box.minX - drawing.minX) / spanX) * 100),
      round2(((drawing.maxY - box.maxY) / spanY) * 100),
      round2(((box.maxX - drawing.minX) / spanX) * 100),
      round2(((drawing.maxY - box.minY) / spanY) * 100),
    ],
    roomType: matched.roomType,
    confidenceScore: matched.name.startsWith("חלל") ? 70 : 88,
    isBathroom: flags.isBathroom,
    isExternal: flags.isExternal,
    isMamad: flags.isMamad,
    isKitchen: flags.isKitchen,
    isStorage: flags.isStorage,
    isHall: flags.isHall,
  };
}

export function analyzeDxfText(text: string, fileName: string): PlanAnalysisOutput {
  const drawing = parseDxfDrawing(text);
  const closed = drawing.polylines.filter((poly) => poly.closed && poly.points.length >= 3);
  const allPoints = drawing.polylines.flatMap((poly) => poly.points);
  if (closed.length === 0 || allPoints.length === 0) {
    return {
      kind: detectPlanKind(drawing.labels.map((label) => label.text).join(" "), fileName),
      ceilingHeightM: 2.6,
      rooms: [],
      openings: [],
      notes: ["dxf-no-closed-rooms"],
      source: "dxf",
    };
  }

  const drawingBox = boundsOf(allPoints);
  const ranked = [...closed].sort((a, b) => polygonArea(b.points) - polygonArea(a.points));
  const keptPolys = ranked.filter((poly, index) => {
    const contained = ranked.filter((other, otherIndex) => {
      if (otherIndex === index) return false;
      const center = {
        x: other.points.reduce((sum, point) => sum + point.x, 0) / other.points.length,
        y: other.points.reduce((sum, point) => sum + point.y, 0) / other.points.length,
      };
      return pointInPolygon(center, poly.points);
    });
    return contained.length < 2;
  });

  const usedNames = new Map<string, number>();
  const ceilingHeightM = 2.6;
  const rooms = keptPolys
    .map((poly, index) => roomFromPolygon(poly, drawing.labels, drawing.unitToM, drawingBox, index, usedNames, ceilingHeightM))
    .filter((room): room is AnalyzedRoom => room != null);

  const cadOpenings = openingsFromCadMarks(
    rooms,
    drawing.marks.map((mark) => ({ ...mark, drawing: drawingBox })),
  );
  const finished = finishPlanOpenings(rooms, cadOpenings.length > 0 ? cadOpenings : openingsFromRoomLayout(rooms));
  const labelText = drawing.labels.map((label) => label.text).join(" ");
  return {
    kind: detectPlanKind(`${labelText} ${fileName}`, fileName) === "unknown" && rooms.length >= 2 ? "architectural" : detectPlanKind(`${labelText} ${fileName}`, fileName),
    ceilingHeightM,
    rooms: finished.rooms,
    openings: finished.openings,
    notes: [
      `dxf rooms ${rooms.length}`,
      `unit ${drawing.unitToM} m`,
      `${drawing.polylines.length} polylines`,
      `${finished.openings.filter((opening) => opening.type === "door").length} doors`,
      `${finished.openings.filter((opening) => opening.type === "window").length} windows`,
    ],
    source: "dxf",
  };
}

export function analyzeDxfBytes(bytes: Uint8Array, fileName: string): PlanAnalysisOutput {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  return analyzeDxfText(text, fileName);
}
