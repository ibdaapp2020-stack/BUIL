import { describe, expect, it } from "vitest";
import { crackWidth, concreteProps } from "./ec2";
import { designPadFoundation } from "./foundation";
import { reviewProjectEngineering } from "./project-review";
import type { Room } from "@/types/domain";

describe("EC2 preliminary checks", () => {
  it("matches the published C30/37 slab crack-width example", () => {
    const props = concreteProps(30);
    expect(props.fcm).toBe(38);
    expect(props.fctm).toBeCloseTo(2.896, 2);
    expect(props.ecm / 1000).toBeCloseTo(32.84, 1);
    const result = crackWidth({
      bMm: 1000,
      hMm: 250,
      coverMm: 35,
      barMm: 12,
      spacingMm: 150,
      momentKNm: 25,
      fck: 30,
      creep: 2,
      exposure: "XC3",
    });
    expect(result.xMm).toBeCloseTo(63.4, 0);
    expect(result.sigmaS).toBeCloseTo(176.5, 0);
    expect(result.wk).toBeCloseTo(0.152, 2);
    expect(result.wMax).toBe(0.3);
    expect(result.ok).toBe(true);
  });

  it("sizes a pad footing that stays within the soil bearing capacity", () => {
    const pad = designPadFoundation({
      axialPermanentKN: 800,
      axialImposedKN: 300,
      columnMm: 400,
      soilBearingKPa: 200,
    });
    expect(pad.sideMm).toBeGreaterThan(2000);
    expect(pad.bearingOk).toBe(true);
    expect(pad.concreteM3).toBeGreaterThan(1);
  });

  it("reviews mamad walls as 250 mm concrete", () => {
    const rooms: Room[] = [
      {
        id: "s",
        planId: "p",
        floorNo: 1,
        name: "סלון",
        areaM2: 32,
        wallAreaM2: 46,
        bbox: [8, 8, 48, 42],
        dimensions: null,
        numColumns: 2,
      },
      {
        id: "m",
        planId: "p",
        floorNo: 1,
        name: 'ממ"ד',
        areaM2: 9,
        wallAreaM2: 18,
        isMamad: true,
        bbox: [64, 46, 86, 74],
        dimensions: null,
      },
    ];
    const review = reviewProjectEngineering(rooms);
    expect(review.mamad?.present).toBe(true);
    expect(review.mamad?.crack.ok).toBe(true);
    expect(review.columnCount).toBeGreaterThanOrEqual(4);
    expect(review.foundationConcreteM3).toBeGreaterThan(0);
  });
});
