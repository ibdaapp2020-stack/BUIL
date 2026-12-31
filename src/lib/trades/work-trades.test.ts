import { describe, expect, it } from "vitest";
import { detectPlanTrade, geometryPlanId, isWorkTrade, plansForTrade, tradeBoqLines, tradeTotal } from "./work-trades";
import type { BoqLine, Plan, PlanFile } from "@/types/domain";

function plan(id: string, kind: string, createdAt: string): Plan {
  return {
    id,
    projectId: "p",
    fileId: `f-${id}`,
    floorsCount: 1,
    scale: "1:50",
    rawMeta: { kind },
    createdAt,
  };
}

function line(itemKey: string, quantity: number, total: number | null): BoqLine {
  return {
    id: itemKey,
    itemNo: 1,
    itemKey,
    description: itemKey,
    descriptionHe: itemKey,
    unit: "pcs",
    quantity,
    unitPrice: total == null ? null : 1,
    total,
    accuracy: { score: 80, level: "high", source: "formula", reasons: [] },
  };
}

describe("work trades", () => {
  it("detects trade plans from titles and keeps architectural plans separate", () => {
    expect(detectPlanTrade("תוכנית גבס תקרה", "300.pdf")).toBe("gypsum");
    expect(detectPlanTrade("תוכנית צבע קירות")).toBe("paint");
    expect(detectPlanTrade("תוכנית ברזל זיון")).toBe("steel");
    expect(detectPlanTrade("תוכנית בטון")).toBe("concrete");
    expect(detectPlanTrade("תוכנית בלוקים")).toBe("blocks");
    expect(detectPlanTrade("חלונות אלומיניום")).toBe("aluminum");
    expect(detectPlanTrade("רשימת דלתות")).toBe("doors");
    expect(detectPlanTrade("ח. שינה סלון מטבח", "400.pdf")).toBe("architectural");
    expect(detectPlanTrade("תכנית קומה 1 1:50 חלונות אלומיניום", "A101.pdf")).toBe("architectural");
    expect(detectPlanTrade("תוכנית הריסה ח. שינה מחסן זיון", "תכניות עבודה.pdf")).toBe("architectural");
    expect(isWorkTrade("gypsum")).toBe(true);
    expect(isWorkTrade("architectural")).toBe(false);
  });

  it("uses the architectural plan for the house geometry", () => {
    expect(
      geometryPlanId([
        plan("gypsum", "gypsum", "2026-12-30T12:00:00.000Z"),
        plan("arch", "architectural", "2026-12-30T11:00:00.000Z"),
      ]),
    ).toBe("arch");
  });

  it("groups plans and quantities by trade", () => {
    const files: PlanFile[] = [
      {
        id: "f-g",
        projectId: "p",
        filename: "g.pdf",
        originalName: "gypsum.pdf",
        mime: "application/pdf",
        size: 10,
        fileType: "pdf",
        uploadedAt: "2026-12-30T12:00:00.000Z",
      },
    ];
    expect(plansForTrade([plan("g", "gypsum", "2026-12-30T12:00:00.000Z")], files, "gypsum")).toHaveLength(1);
    const gypsum = tradeBoqLines(
      [line("gypsum_ceiling", 12, 40), line("gypsum_tracks", 8, 16), line("paint", 8, 20)],
      "gypsum",
    );
    expect(gypsum).toHaveLength(2);
    expect(tradeTotal(gypsum)).toBe(56);
  });
});
