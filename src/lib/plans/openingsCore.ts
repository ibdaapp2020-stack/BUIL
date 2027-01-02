import type { AnalyzedOpening, AnalyzedRoom } from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function overlap1d(a1: number, a2: number, b1: number, b2: number): number {
  return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
}

export function dedupeOpenings(openings: AnalyzedOpening[]): AnalyzedOpening[] {
  const kept: AnalyzedOpening[] = [];
  const ranked = [...openings].sort((a, b) => b.confidenceScore - a.confidenceScore);
  for (const opening of ranked) {
    const cx = (opening.bbox[0] + opening.bbox[2]) / 2;
    const cy = (opening.bbox[1] + opening.bbox[3]) / 2;
    const duplicate = kept.find((other) => {
      const ox = (other.bbox[0] + other.bbox[2]) / 2;
      const oy = (other.bbox[1] + other.bbox[3]) / 2;
      return Math.hypot(cx - ox, cy - oy) < 3.4;
    });
    if (!duplicate) kept.push(opening);
  }
  return kept;
}

export function openingsFromRoomLayout(rooms: AnalyzedRoom[]): AnalyzedOpening[] {
  const openings: AnalyzedOpening[] = [];
  const usedPairs = new Set<string>();
  for (let i = 0; i < rooms.length; i += 1) {
    const a = rooms[i]!;
    if (a.bbox[2] - a.bbox[0] < 1 || a.bbox[3] - a.bbox[1] < 1) continue;
    for (let j = i + 1; j < rooms.length; j += 1) {
      const b = rooms[j]!;
      const shareV =
        (Math.abs(a.bbox[2] - b.bbox[0]) < 5 || Math.abs(b.bbox[2] - a.bbox[0]) < 5) &&
        overlap1d(a.bbox[1], a.bbox[3], b.bbox[1], b.bbox[3]) > 5;
      const shareH =
        (Math.abs(a.bbox[3] - b.bbox[1]) < 5 || Math.abs(b.bbox[3] - a.bbox[1]) < 5) &&
        overlap1d(a.bbox[0], a.bbox[2], b.bbox[0], b.bbox[2]) > 5;
      if (!shareV && !shareH) continue;
      const key = [a.name, b.name].sort().join("|");
      if (usedPairs.has(key)) continue;
      usedPairs.add(key);
      const host = a.isHall ? b : b.isHall ? a : a.areaM2 <= b.areaM2 ? a : b;
      const x = shareV ? (Math.abs(a.bbox[2] - b.bbox[0]) < 5 ? a.bbox[2] : a.bbox[0]) : (Math.max(a.bbox[0], b.bbox[0]) + Math.min(a.bbox[2], b.bbox[2])) / 2;
      const y = shareH ? (Math.abs(a.bbox[3] - b.bbox[1]) < 5 ? a.bbox[3] : a.bbox[1]) : (Math.max(a.bbox[1], b.bbox[1]) + Math.min(a.bbox[3], b.bbox[3])) / 2;
      openings.push({
        type: "door",
        roomName: host.name,
        bbox: [round2(x - 1.2), round2(y - 1.2), round2(x + 1.2), round2(y + 1.2)],
        widthM: 0.9,
        heightM: 2.1,
        confidenceScore: 68,
      });
    }
  }

  for (const room of rooms) {
    if (room.isExternal || room.isHall || room.bbox[2] - room.bbox[0] < 1) continue;
    const covered = (side: "top" | "bottom" | "left" | "right") =>
      rooms.some((other) => {
        if (other === room) return false;
        if (side === "top" || side === "bottom") {
          const shared = side === "top" ? Math.abs(room.bbox[1] - other.bbox[3]) < 5 : Math.abs(room.bbox[3] - other.bbox[1]) < 5;
          return shared && overlap1d(room.bbox[0], room.bbox[2], other.bbox[0], other.bbox[2]) > 4;
        }
        const shared = side === "left" ? Math.abs(room.bbox[0] - other.bbox[2]) < 5 : Math.abs(room.bbox[2] - other.bbox[0]) < 5;
        return shared && overlap1d(room.bbox[1], room.bbox[3], other.bbox[1], other.bbox[3]) > 4;
      });
    const touchesExterior =
      room.bbox[0] <= 4 ||
      room.bbox[1] <= 4 ||
      room.bbox[2] >= 96 ||
      room.bbox[3] >= 96 ||
      !covered("top") ||
      !covered("bottom") ||
      !covered("left") ||
      !covered("right");
    if (!touchesExterior) continue;
    if (room.isMamad) {
      if (!openings.some((opening) => opening.type === "door" && opening.roomName === room.name)) {
        openings.push({
          type: "door",
          roomName: room.name,
          bbox: [room.bbox[0], round2((room.bbox[1] + room.bbox[3]) / 2 - 1), round2(room.bbox[0] + 2.4), round2((room.bbox[1] + room.bbox[3]) / 2 + 1)],
          widthM: 0.9,
          heightM: 2.1,
          confidenceScore: 66,
        });
      }
      continue;
    }
    if (room.isBathroom && room.areaM2 < 5) continue;
    openings.push({
      type: "window",
      roomName: room.name,
      bbox: [round2((room.bbox[0] + room.bbox[2]) / 2 - 1.4), room.bbox[1], round2((room.bbox[0] + room.bbox[2]) / 2 + 1.4), round2(room.bbox[1] + 2)],
      widthM: 1.2,
      heightM: 1.2,
      confidenceScore: 64,
    });
  }

  const hasEntry = openings.some((opening) => opening.type === "door" && rooms.some((room) => room.name === opening.roomName && (room.isHall || /סלון|כניסה/i.test(room.name))));
  const living = rooms.find((room) => /סלון|כניסה/i.test(room.name)) ?? rooms.find((room) => room.isHall);
  if (!hasEntry && living) {
    openings.push({
      type: "door",
      roomName: living.name,
      bbox: [living.bbox[0], round2((living.bbox[1] + living.bbox[3]) / 2 - 1), round2(living.bbox[0] + 2.4), round2((living.bbox[1] + living.bbox[3]) / 2 + 1)],
      widthM: 1,
      heightM: 2.1,
      confidenceScore: 62,
    });
  }
  return openings;
}

export function applyOpeningCounts(rooms: AnalyzedRoom[], openings: AnalyzedOpening[]): AnalyzedRoom[] {
  return rooms.map((room) => ({
    ...room,
    doorCount: openings.filter((opening) => opening.type === "door" && opening.roomName === room.name).length,
    windowCount: openings.filter((opening) => opening.type === "window" && opening.roomName === room.name).length,
  }));
}

export function nearestRoomName(x: number, y: number, rooms: AnalyzedRoom[]): string | undefined {
  let best: { name: string; dist: number } | null = null;
  for (const room of rooms) {
    if (room.bbox[2] - room.bbox[0] < 1 || room.bbox[3] - room.bbox[1] < 1) continue;
    const inside = x >= room.bbox[0] - 1.5 && x <= room.bbox[2] + 1.5 && y >= room.bbox[1] - 1.5 && y <= room.bbox[3] + 1.5;
    const cx = (room.bbox[0] + room.bbox[2]) / 2;
    const cy = (room.bbox[1] + room.bbox[3]) / 2;
    const dist = inside ? Math.hypot(x - cx, y - cy) * 0.15 : Math.hypot(x - cx, y - cy);
    if (!best || dist < best.dist) best = { name: room.name, dist };
  }
  return best?.name;
}

function clampOpenings(rooms: AnalyzedRoom[], openings: AnalyzedOpening[]): AnalyzedOpening[] {
  const kept: AnalyzedOpening[] = [];
  const doorsByRoom = new Map<string, number>();
  const windowsByRoom = new Map<string, number>();
  for (const opening of openings) {
    const room = rooms.find((item) => item.name === opening.roomName);
    const key = opening.roomName ?? "";
    if (opening.type === "door") {
      const used = doorsByRoom.get(key) ?? 0;
      const cap = room?.isHall ? 4 : (room?.areaM2 ?? 12) < 4 ? 1 : (room?.areaM2 ?? 12) < 12 ? 2 : 3;
      if (used >= cap) continue;
      doorsByRoom.set(key, used + 1);
    } else {
      const used = windowsByRoom.get(key) ?? 0;
      const cap = room?.isExternal ? 4 : 3;
      if (used >= cap) continue;
      windowsByRoom.set(key, used + 1);
    }
    kept.push(opening);
  }
  return kept;
}

export function finishPlanOpenings(rooms: AnalyzedRoom[], openings: AnalyzedOpening[]): { rooms: AnalyzedRoom[]; openings: AnalyzedOpening[] } {
  const unique = clampOpenings(
    rooms,
    dedupeOpenings(openings).map((opening) => ({
      ...opening,
      roomName: opening.roomName ?? nearestRoomName((opening.bbox[0] + opening.bbox[2]) / 2, (opening.bbox[1] + opening.bbox[3]) / 2, rooms),
    })),
  );
  return { rooms: applyOpeningCounts(rooms, unique), openings: unique };
}

export function openingsFromCadMarks(
  rooms: AnalyzedRoom[],
  marks: Array<{ type: "door" | "window"; x: number; y: number; widthM?: number; drawing: { minX: number; minY: number; maxX: number; maxY: number } }>,
): AnalyzedOpening[] {
  return marks.flatMap((mark) => {
    const drawing = mark.drawing;
    const width = Math.max(drawing.maxX - drawing.minX, 1);
    const height = Math.max(drawing.maxY - drawing.minY, 1);
    const x = ((mark.x - drawing.minX) / width) * 100;
    const y = ((drawing.maxY - mark.y) / height) * 100;
    const roomName = nearestRoomName(x, y, rooms);
    if (!roomName) return [];
    return [{
      type: mark.type,
      roomName,
      bbox: [round2(x - 1.2), round2(y - 1.2), round2(x + 1.2), round2(y + 1.2)] as [number, number, number, number],
      widthM: mark.widthM ?? (mark.type === "door" ? 0.9 : 1.2),
      heightM: mark.type === "door" ? 2.1 : 1.2,
      confidenceScore: 86,
    }];
  });
}
