import { describe, expect, it } from "vitest";
import { detectPlanKind, matchRoomLabel } from "./roomLabels";
import { parseDimensionCm } from "./ocrPlan";

describe("plan labels and dimensions", () => {
  it("matches Hebrew room names from noisy OCR", () => {
    expect(matchRoomLabel("ח שינה הורים", 0).name).toBe("ח. שינה הורים");
    expect(matchRoomLabel("סלון", 1).roomType).toBe("living");
    expect(matchRoomLabel("מרפסת", 2).roomType).toBe("balcony");
  });

  it("detects a gypsum ceiling plan", () => {
    expect(detectPlanKind("תוכנית גבס תקרה 1:20", "300.pdf")).toBe("gypsum");
    expect(detectPlanKind("ח. שינה הורים סלון מטבח", "400.pdf")).toBe("architectural");
    expect(detectPlanKind("תוכנית צבע", "paint.pdf")).toBe("paint");
    expect(detectPlanKind("רשימת דלתות", "doors.pdf")).toBe("doors");
  });

  it("parses centimeter dimensions", () => {
    expect(parseDimensionCm("480")).toBe(480);
    expect(parseDimensionCm("12")).toBeNull();
  });
});
