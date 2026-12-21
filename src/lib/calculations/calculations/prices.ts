import type { PricedItem } from "../types";

export interface PreservedPrice {
  unit: string;
  unitPrice: number;
}

/**
 * Keep a manually entered unit price only when every stored row for that
 * itemKey uses the same unit. A different unit means a different quantity meaning.
 */
export function indexPreservedPrices(previous: PricedItem[]): Map<string, PreservedPrice> {
  const grouped = new Map<string, PreservedPrice[]>();
  for (const row of previous) {
    if (row.unitPrice == null || !Number.isFinite(row.unitPrice) || row.unitPrice < 0) continue;
    if (!row.itemKey || !row.unit) continue;
    const list = grouped.get(row.itemKey) ?? [];
    list.push({ unit: row.unit, unitPrice: row.unitPrice });
    grouped.set(row.itemKey, list);
  }
  const index = new Map<string, PreservedPrice>();
  for (const [itemKey, rows] of grouped) {
    const units = new Set(rows.map((row) => row.unit));
    if (units.size !== 1) continue;
    index.set(itemKey, rows[rows.length - 1]!);
  }
  return index;
}

export function preservedUnitPrice(
  index: Map<string, PreservedPrice>,
  itemKey: string,
  unit: string,
): number | null {
  const saved = index.get(itemKey);
  if (!saved || saved.unit !== unit) return null;
  return saved.unitPrice;
}
