import { eq, asc } from 'drizzle-orm';
import { db } from "@/lib/db";
import { boqItems } from "@/lib/db/schema";
import { localizeBoqLine, type BoqLang } from "@/lib/calculations/boqI18n";

export interface BoqRow {
  id: string;
  itemNo: number;
  itemKey: string | null;
  /** Localized description for the requested language */
  description: string;
  /** Hebrew description kept for backward compatibility */
  descriptionHe: string;
  unit: string;
  quantity: number;
  unitPrice?: number;
  total?: number;
}

export async function getBoqRows(projectId: string, lang: BoqLang = 'he'): Promise<BoqRow[]> {
  const rows = await db
    .select()
    .from(boqItems)
    .where(eq(boqItems.projectId, projectId))
    .orderBy(asc(boqItems.itemNo));

  return rows.map((r) => {
    const localized = localizeBoqLine(lang, {
      itemKey: r.itemKey,
      descriptionHe: r.descriptionHe,
      unit: r.unit,
    });
    return {
      id: r.id,
      itemNo: r.itemNo,
      itemKey: localized.itemKey,
      description: localized.description,
      descriptionHe: r.descriptionHe,
      unit: localized.unit,
      quantity: parseFloat(String(r.quantity)),
      unitPrice: r.unitPrice == null ? undefined : parseFloat(String(r.unitPrice)),
      total: r.total == null ? undefined : parseFloat(String(r.total)),
    };
  });
}
