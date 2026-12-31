import { desc, eq, inArray } from 'drizzle-orm';
import { db } from "@/lib/db";
import { engineeringRules, calculations, boqItems, rooms, plans, elements } from "@/lib/db/schema";
import { loadRulesFromFile } from "@/lib/calculations/calculationFormulas";
import type { VisionElementRow } from "@/lib/calculations/roomInputBuilder";
import { generalRoomLabel, localizeBoqLine, type BoqLang } from "@/lib/calculations/boqI18n";
import type { EngineeringRulesConfig } from "@/types/server";
import { buildProjectTakeoff, indexPreservedPrices, preservedUnitPrice } from "@/lib/calculations";

function countFromDims(dimensions: unknown, key: "door_count" | "window_count"): number | undefined {
  const value = (dimensions as Record<string, unknown> | null)?.[key];
  if (value == null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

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

export async function runProjectCalculations(
  projectId: string,
  engineeringCode = 'SI'
): Promise<{ itemCount: number; roomCount: number }> {
  const rules = await getEngineeringRules(engineeringCode);

  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.projectId, projectId))
    .orderBy(desc(plans.createdAt));
  const architectural = planRows.find((plan) => (plan.rawMeta as { kind?: string } | null)?.kind === "architectural");
  const source = architectural ?? planRows[0];
  const planIds = source ? [source.id] : [];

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

  const takeoff = buildProjectTakeoff(
    roomRows.map((room) => ({
      id: room.id,
      floorNo: room.floorNo,
      name: room.name,
      areaM2: room.areaM2,
      dimensions: room.dimensions,
      bbox: room.bbox,
      doorCount: countFromDims(room.dimensions, "door_count"),
      windowCount: countFromDims(room.dimensions, "window_count"),
    })),
    elementRows,
    rules
  );

  await db.transaction(async (tx) => {
    const previous = await tx.select().from(boqItems).where(eq(boqItems.projectId, projectId));
    const prices = indexPreservedPrices(
      previous.map((row) => ({
        itemKey: row.itemKey,
        unit: row.unit,
        unitPrice: row.unitPrice == null ? null : Number(row.unitPrice),
      }))
    );

    await tx.delete(calculations).where(eq(calculations.projectId, projectId));
    await tx.delete(boqItems).where(eq(boqItems.projectId, projectId));

    for (const line of takeoff.breakdown) {
      const unitPrice = preservedUnitPrice(prices, line.itemKey, line.unit);
      await tx.insert(calculations).values({
        projectId,
        roomId: line.roomId,
        floorNo: line.floorNo,
        itemKey: line.itemKey,
        description: line.description,
        unit: line.unit,
        quantity: String(line.quantity),
        unitPrice: unitPrice == null ? null : String(unitPrice),
        total: unitPrice == null ? null : String(Math.round(line.quantity * unitPrice * 100) / 100),
      });
    }

    const door = takeoff.items.find((item) => item.itemKey === 'doors');
    if (door) {
      const unitPrice = preservedUnitPrice(prices, door.itemKey, door.unit);
      await tx.insert(calculations).values({
        projectId,
        roomId: null,
        floorNo: 1,
        itemKey: door.itemKey,
        description: door.description,
        unit: door.unit,
        quantity: String(door.quantity),
        unitPrice: unitPrice == null ? null : String(unitPrice),
        total: unitPrice == null ? null : String(Math.round(door.quantity * unitPrice * 100) / 100),
      });
    }

    let itemNo = 1;
    for (const item of takeoff.items) {
      const unitPrice = preservedUnitPrice(prices, item.itemKey, item.unit);
      await tx.insert(boqItems).values({
        projectId,
        itemNo: itemNo++,
        itemKey: item.itemKey,
        descriptionHe: item.descriptionHe,
        unit: item.unit,
        quantity: String(item.quantity),
        unitPrice: unitPrice == null ? null : String(unitPrice),
        total: unitPrice == null ? null : String(Math.round(item.quantity * unitPrice * 100) / 100),
      });
    }
  });

  return {
    itemCount: takeoff.items.length,
    roomCount: takeoff.roomCount,
  };
}
