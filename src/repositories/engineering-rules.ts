import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { engineeringRules } from "@/lib/db/schema";

export async function upsertEngineeringRules(code: string, jsonConfig: unknown) {
  const [existing] = await db.select().from(engineeringRules).where(eq(engineeringRules.code, code)).limit(1);
  if (existing) {
    await db.update(engineeringRules).set({ jsonConfig }).where(eq(engineeringRules.code, code));
    return;
  }
  await db.insert(engineeringRules).values({ code, jsonConfig });
}

export async function listEngineeringRuleSummaries() {
  return db
    .select({
      id: engineeringRules.id,
      code: engineeringRules.code,
      createdAt: engineeringRules.createdAt,
    })
    .from(engineeringRules);
}
