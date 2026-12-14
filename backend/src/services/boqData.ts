import { eq, asc } from 'drizzle-orm';
import { db } from '../db';
import { boqItems } from '../db/schema';
import { localizeBoqLine, type BoqLang } from './boqI18n';

export interface BoqRow {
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
      descriptionHe: r.descriptionHe,
      unit: r.unit,
    });
    return {
      itemNo: r.itemNo,
      itemKey: localized.itemKey,
      description: localized.description,
      descriptionHe: r.descriptionHe,
      unit: localized.unit,
      quantity: parseFloat(String(r.quantity)),
      unitPrice: r.unitPrice ? parseFloat(String(r.unitPrice)) : undefined,
      total: r.total ? parseFloat(String(r.total)) : undefined,
    };
  });
}
