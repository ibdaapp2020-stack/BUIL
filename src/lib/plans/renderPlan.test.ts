import { describe, expect, it } from "vitest";
import { planRenderScale } from "./renderPlan";

describe("plan render scale", () => {
  it("keeps apartment sheets at the original double scale", () => {
    expect(planRenderScale(842, 1191)).toBe(2);
  });

  it("shrinks large construction sheets so OCR stays within memory", () => {
    const scale = planRenderScale(6888, 2384);
    expect(scale).toBeLessThan(1);
    expect(Math.max(6888, 2384) * scale).toBeCloseTo(3200, 5);
  });
});
