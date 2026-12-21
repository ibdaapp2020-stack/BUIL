import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { boqItems, calculations } from "@/lib/db/schema";

export async function updateBoqPrices(
  projectId: string,
  items: { id: string; unitPrice: number }[],
) {
  await db.transaction(async (tx) => {
    for (const item of items) {
      if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
        throw new Error("Invalid unit price");
      }
      const [row] = await tx
        .select()
        .from(boqItems)
        .where(and(eq(boqItems.id, item.id), eq(boqItems.projectId, projectId)))
        .limit(1);
      if (!row) throw new Error("BOQ item not found");
      const total = parseFloat(String(row.quantity)) * item.unitPrice;
      await tx
        .update(boqItems)
        .set({ unitPrice: String(item.unitPrice), total: String(total) })
        .where(and(eq(boqItems.id, item.id), eq(boqItems.projectId, projectId)));
      await tx
        .update(calculations)
        .set({ unitPrice: String(item.unitPrice) })
        .where(and(eq(calculations.projectId, projectId), eq(calculations.itemKey, row.itemKey)));
    }
  });
}
