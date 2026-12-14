import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db';
import { engineeringRules, calculations, boqItems, rooms, plans, elements } from '../db/schema';
import { loadRulesFromFile, calculateRoomQuantities } from './calculationFormulas';
import { buildRoomInput, type VisionElementRow } from './roomInputBuilder';
import { reconcileDoorCount } from './doorCounting';
import { inferRoomFlags } from './roomMetrics';
import {
  boqDescription,
  boqUnit,
  generalRoomLabel,
  localizeBoqLine,
  type BoqLang,
} from './boqI18n';
import type { EngineeringRulesConfig, RoomInput } from '../types';

export async function getEngineeringRules(code: string): Promise<EngineeringRulesConfig> {
  const [row] = await db.select().from(engineeringRules).where(eq(engineeringRules.code, code)).limit(1);
  if (row?.jsonConfig) {
    return row.jsonConfig as EngineeringRulesConfig;
  }
  return loadRulesFromFile(code);
}

export interface CalculationBreakdownRow {
  id: string;
  roomId: string | null;
  roomName: string;
  floorNo: number | null;
  itemKey: string;
  description: string;
  unit: string;
  quantity: number;
}

export async function listProjectCalculations(
  projectId: string,
  lang: BoqLang = 'he'
): Promise<CalculationBreakdownRow[]> {
  const rows = await db
    .select({
      calc: calculations,
      roomName: rooms.name,
    })
    .from(calculations)
    .leftJoin(rooms, eq(calculations.roomId, rooms.id))
    .where(eq(calculations.projectId, projectId));

  return rows.map((r) => {
    const localized = localizeBoqLine(lang, {
      itemKey: r.calc.itemKey,
      description: r.calc.description,
      unit: r.calc.unit,
    });
    const roomName = r.roomName ?? generalRoomLabel(lang);
    return {
      id: r.calc.id,
      roomId: r.calc.roomId,
      roomName,
      floorNo: r.calc.floorNo,
      itemKey: r.calc.itemKey,
      description: localized.description,
      unit: localized.unit,
      quantity: parseFloat(String(r.calc.quantity)),
    };
  });
}

function groupElementsByRoom(rows: VisionElementRow[]): {
  byRoomId: Map<string, VisionElementRow[]>;
  orphans: VisionElementRow[];
} {
  const byRoomId = new Map<string, VisionElementRow[]>();
  const orphans: VisionElementRow[] = [];
  for (const el of rows) {
    if (el.type === 'room' || el.type === 'wall') continue;
    if (el.roomId) {
      const list = byRoomId.get(el.roomId) ?? [];
      list.push(el);
      byRoomId.set(el.roomId, list);
    } else {
      orphans.push(el);
    }
  }
  return { byRoomId, orphans };
}

export async function runProjectCalculations(
  projectId: string,
  engineeringCode = 'SI'
): Promise<{ itemCount: number; roomCount: number }> {
  const rules = await getEngineeringRules(engineeringCode);

  // Aggregate ALL plans (multi-file residential building = one BOQ)
  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.projectId, projectId))
    .orderBy(desc(plans.createdAt));
  const planIds = planRows.map((p) => p.id);

  const roomRows =
    planIds.length > 0
      ? await db.select().from(rooms).where(inArray(rooms.planId, planIds))
      : [];

  const elementRows: VisionElementRow[] =
    planIds.length > 0
      ? (
          await db
            .select({
              id: elements.id,
              roomId: elements.roomId,
              type: elements.type,
              dimensions: elements.dimensions,
              geometry: elements.geometry,
              confidenceScore: elements.confidenceScore,
            })
            .from(elements)
            .where(inArray(elements.planId, planIds))
        ).map((e) => ({
          id: e.id,
          roomId: e.roomId,
          type: e.type,
          dimensions: e.dimensions,
          geometry: e.geometry,
          confidenceScore: e.confidenceScore ?? undefined,
        }))
      : [];

  const { byRoomId, orphans } = groupElementsByRoom(elementRows);

  // Non-door orphans still attach to largest room; doors are reconciled globally below
  const nonDoorOrphans = orphans.filter((o) => o.type !== 'door');
  if (nonDoorOrphans.length > 0 && roomRows.length > 0) {
    const largest = [...roomRows].sort(
      (a, b) => parseFloat(String(b.areaM2 ?? 0)) - parseFloat(String(a.areaM2 ?? 0))
    )[0];
    if (largest?.id) {
      const list = byRoomId.get(largest.id) ?? [];
      list.push(...nonDoorOrphans);
      byRoomId.set(largest.id, list);
    }
  }

  await db.delete(calculations).where(eq(calculations.projectId, projectId));
  await db.delete(boqItems).where(eq(boqItems.projectId, projectId));

  const aggregated = new Map<
    string,
    { descriptionHe: string; unit: string; quantity: number }
  >();
  let itemNo = 1;

  const roomsToProcess =
    roomRows.length > 0
      ? roomRows
      : [
          {
            id: null as string | null,
            floorNo: 1,
            name: 'חדר לדוגמה',
            areaM2: '12.5',
            dimensions: { wall_area_m2: 30 },
          },
        ];

  for (const room of roomsToProcess) {
    const roomElements = room.id ? byRoomId.get(room.id) ?? [] : [];
    // Per-room doors: only doors linked to this room (orphans handled globally)
    const input: RoomInput = buildRoomInput(room, roomElements);

    // Halls / empty passages still count (tiles + concrete slab)
    if (input.areaM2 <= 0) continue;

    const roomResults = calculateRoomQuantities(input, rules);

    for (const r of roomResults) {
      // Skip per-room door lines — we write one reconciled project total below
      if (r.itemKey === 'doors') continue;

      await db.insert(calculations).values({
        projectId,
        roomId: room.id,
        floorNo: input.floorNo,
        itemKey: r.itemKey,
        description: r.description,
        unit: r.unit,
        quantity: String(r.quantity),
      });

      const existing = aggregated.get(r.itemKey);
      if (existing) {
        existing.quantity += r.quantity;
      } else {
        aggregated.set(r.itemKey, {
          descriptionHe: r.descriptionHe,
          unit: r.unit,
          quantity: r.quantity,
        });
      }
    }
  }

  // Project-level door count: dedupe + reconcile vs room expectation
  const roomFlags = roomsToProcess.map((r) => {
    const flags = inferRoomFlags(r.name);
    return {
      name: r.name,
      isHall: flags.isHall,
      isExternal: flags.isExternal,
      isStorage: flags.isStorage,
    };
  });
  const allDoors = elementRows.filter((e) => e.type === 'door');
  const doorDecision = reconcileDoorCount(allDoors, roomFlags);
  if (doorDecision.count > 0) {
    aggregated.set('doors', {
      descriptionHe: boqDescription('doors', 'he'),
      unit: boqUnit('doors', 'he'),
      quantity: doorDecision.count,
    });
    await db.insert(calculations).values({
      projectId,
      roomId: null,
      floorNo: 1,
      itemKey: 'doors',
      description: boqDescription('doors', 'en'),
      unit: boqUnit('doors', 'he'),
      quantity: String(doorDecision.count),
    });
  }

  for (const [, agg] of aggregated) {
    await db.insert(boqItems).values({
      projectId,
      itemNo: itemNo++,
      descriptionHe: agg.descriptionHe,
      unit: agg.unit,
      quantity: String(round4(agg.quantity)),
    });
  }

  return {
    itemCount: aggregated.size,
    roomCount: roomsToProcess.filter((r) => parseFloat(String(r.areaM2 ?? 0)) > 0).length,
  };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
