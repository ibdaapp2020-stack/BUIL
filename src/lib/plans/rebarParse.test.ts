import { describe, expect, it } from "vitest";
import { parseRebarLayout } from "./rebarParse";

describe("rebar parsing", () => {
  it("reads slab, wall and column bars from construction notes", () => {
    const layout = parseRebarLayout("זיון תקרה Ø10@20 עליון Ø8@20 קירות Ø8@20 עמוד 4Ø16 חישוקים Ø8@15", true);
    expect(layout?.source).toBe("ocr");
    expect(layout?.slabBottom).toEqual({ diameterMm: 10, spacingCm: 20 });
    expect(layout?.column.count).toBe(4);
    expect(layout?.column.diameterMm).toBe(16);
  });

  it("falls back to a typical layout on construction sheets", () => {
    const layout = parseRebarLayout("תכנית קונסטרוקציה קומה 1", true);
    expect(layout?.source).toBe("typical");
    expect(layout?.column.count).toBe(4);
  });

  it("does not invent rebar for a plain architectural sheet", () => {
    expect(parseRebarLayout("ח. שינה סלון מטבח", false)).toBeNull();
  });
});
