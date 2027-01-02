export interface BarMesh {
  diameterMm: number;
  spacingCm: number;
}

export interface ColumnRebar {
  count: number;
  diameterMm: number;
  stirrupMm: number;
  stirrupSpacingCm: number;
  sizeCm: number;
}

export interface RebarLayout {
  source: "ocr" | "typical";
  slabThicknessCm: number;
  slabBottom: BarMesh;
  slabTop: BarMesh;
  wall: BarMesh;
  mamadWall: BarMesh;
  column: ColumnRebar;
}

export const TYPICAL_REBAR: RebarLayout = {
  source: "typical",
  slabThicknessCm: 20,
  slabBottom: { diameterMm: 10, spacingCm: 20 },
  slabTop: { diameterMm: 8, spacingCm: 20 },
  wall: { diameterMm: 8, spacingCm: 20 },
  mamadWall: { diameterMm: 10, spacingCm: 15 },
  column: { count: 4, diameterMm: 14, stirrupMm: 8, stirrupSpacingCm: 20, sizeCm: 25 },
};

function clampDia(value: number): number | null {
  return value >= 6 && value <= 32 ? value : null;
}

function clampSpace(value: number): number | null {
  return value >= 10 && value <= 30 ? value : null;
}

function collectMeshes(text: string): BarMesh[] {
  const hay = text.replace(/[ΦφøØ]/g, "Ø").replace(/＠/g, "@");
  const meshes: BarMesh[] = [];
  const patterns = [
    /(?:Ø|O|0)?\s*(\d{1,2})\s*@\s*(\d{1,2})/g,
    /קוטר\s*(\d{1,2}).{0,8}(?:כל|@)\s*(\d{1,2})/g,
  ];
  for (const pattern of patterns) {
    for (const match of hay.matchAll(pattern)) {
      const diameterMm = clampDia(Number(match[1]));
      const spacingCm = clampSpace(Number(match[2]));
      if (diameterMm && spacingCm) meshes.push({ diameterMm, spacingCm });
    }
  }
  return meshes;
}

function collectColumnBars(text: string): Array<{ count: number; diameterMm: number }> {
  const hay = text.replace(/[ΦφøØ]/g, "Ø");
  const found: Array<{ count: number; diameterMm: number }> = [];
  for (const match of hay.matchAll(/(\d)\s*(?:Ø|O)\s*(\d{2})/g)) {
    const count = Number(match[1]);
    const diameterMm = clampDia(Number(match[2]));
    if (count >= 4 && count <= 12 && diameterMm && diameterMm >= 12) {
      found.push({ count, diameterMm });
    }
  }
  return found;
}

function pickMesh(meshes: BarMesh[], fallback: BarMesh): BarMesh {
  if (meshes.length === 0) return fallback;
  const ranked = [...meshes].sort((a, b) => b.diameterMm - a.diameterMm || a.spacingCm - b.spacingCm);
  return ranked[0] ?? fallback;
}

export function parseRebarLayout(text: string, construction = false): RebarLayout | null {
  const meshes = collectMeshes(text);
  const columns = collectColumnBars(text);
  if (!construction && meshes.length === 0 && columns.length === 0) return null;
  const slab = pickMesh(
    meshes.filter((item) => item.diameterMm >= 8),
    TYPICAL_REBAR.slabBottom,
  );
  const lighter = [...meshes].sort((a, b) => a.diameterMm - b.diameterMm)[0] ?? TYPICAL_REBAR.slabTop;
  const wall = pickMesh(
    meshes.filter((item) => item.diameterMm <= 12),
    TYPICAL_REBAR.wall,
  );
  const columnBar = columns[0];
  const stirrup = meshes.find((item) => item.diameterMm <= 8) ?? TYPICAL_REBAR.wall;
  return {
    source: meshes.length > 0 || columns.length > 0 ? "ocr" : "typical",
    slabThicknessCm: /\b(?:18|20|22|25)\b/.test(text) && /תקרה|תקרה|slab|רצפה/.test(text) ? 20 : TYPICAL_REBAR.slabThicknessCm,
    slabBottom: slab,
    slabTop: lighter.diameterMm <= slab.diameterMm ? lighter : TYPICAL_REBAR.slabTop,
    wall,
    mamadWall: wall.diameterMm >= 10 ? wall : TYPICAL_REBAR.mamadWall,
    column: {
      count: columnBar?.count ?? TYPICAL_REBAR.column.count,
      diameterMm: columnBar?.diameterMm ?? TYPICAL_REBAR.column.diameterMm,
      stirrupMm: stirrup.diameterMm,
      stirrupSpacingCm: stirrup.spacingCm,
      sizeCm: TYPICAL_REBAR.column.sizeCm,
    },
  };
}

export function formatBarMesh(mesh: BarMesh): string {
  return `Ø${mesh.diameterMm}@${mesh.spacingCm}`;
}

export function formatRebarLayout(layout: RebarLayout): {
  slab: string;
  wall: string;
  column: string;
} {
  return {
    slab: `תחתון ${formatBarMesh(layout.slabBottom)} · עליון ${formatBarMesh(layout.slabTop)} · עובי ${layout.slabThicknessCm} ס״מ`,
    wall: `${formatBarMesh(layout.wall)} בשני הכיוונים`,
    column: `${layout.column.count}Ø${layout.column.diameterMm} + חישוקים Ø${layout.column.stirrupMm}@${layout.column.stirrupSpacingCm}`,
  };
}

export function readRebarLayout(value: unknown): RebarLayout | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<RebarLayout>;
  if (!item.slabBottom || !item.slabTop || !item.wall || !item.column) return null;
  return {
    source: item.source === "ocr" ? "ocr" : "typical",
    slabThicknessCm: Number(item.slabThicknessCm) || TYPICAL_REBAR.slabThicknessCm,
    slabBottom: item.slabBottom,
    slabTop: item.slabTop,
    wall: item.wall,
    mamadWall: item.mamadWall ?? TYPICAL_REBAR.mamadWall,
    column: item.column,
  };
}
