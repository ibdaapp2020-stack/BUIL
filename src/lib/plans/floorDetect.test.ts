import { describe, expect, it } from "vitest";
import { detectFloorNumber, isConstructionPlan } from "./floorDetect";

describe("floor detection", () => {
  it("reads floor numbers from construction file names", () => {
    expect(detectFloorNumber("", "bar_4173-קומה 1.pdf")).toBe(1);
    expect(detectFloorNumber("", "bar_4173-קומה 10.pdf")).toBe(10);
    expect(detectFloorNumber("", "bar_4173-קרקע ברזל וגיאומטריה.pdf")).toBe(0);
    expect(detectFloorNumber("", "bar_4173-מרתף -2.pdf")).toBe(-2);
    expect(detectFloorNumber("תכנית קומה 3", "plan.pdf")).toBe(3);
  });

  it("recognizes construction sheets", () => {
    expect(isConstructionPlan("", "bar_4173-קומה 1.pdf")).toBe(true);
    expect(isConstructionPlan("תכנית קונסטרוקציה", "A101.pdf")).toBe(true);
    expect(isConstructionPlan("ח. שינה סלון", "400.pdf")).toBe(false);
  });
});
