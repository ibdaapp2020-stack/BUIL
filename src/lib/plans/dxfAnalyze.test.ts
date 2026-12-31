import { describe, expect, it } from "vitest";
import { analyzeDxfText } from "./dxfAnalyze";
import { isDxfPlan, isIfcPlan } from "./fileKind";
import { canvasDistanceM, calibratedScale, metersPerCanvasUnit, withWaste } from "./takeoffMeasure";
import type { Room } from "@/types/domain";

const SAMPLE_DXF = `0
SECTION
2
HEADER
9
$INSUNITS
70
6
0
ENDSEC
0
SECTION
2
ENTITIES
0
LWPOLYLINE
8
ROOMS
90
4
70
1
10
0
20
0
10
4
20
0
10
4
20
3
10
0
20
3
0
LWPOLYLINE
8
ROOMS
90
4
70
1
10
4
20
0
10
7
20
0
10
7
20
3
10
4
20
3
0
TEXT
8
TEXT
10
2
20
1.5
40
0.2
1
סלון
0
TEXT
8
TEXT
10
5.5
20
1.5
40
0.2
1
מטבח
0
ENDSEC
0
EOF
`;

describe("DXF plan analysis", () => {
  it("reads closed room polylines and Hebrew labels", () => {
    const analysis = analyzeDxfText(SAMPLE_DXF, "apartment.dxf");
    expect(analysis.source).toBe("dxf");
    expect(analysis.rooms).toHaveLength(2);
    expect(analysis.rooms.map((room) => room.name).sort()).toEqual(["מטבח", "סלון"]);
    const living = analysis.rooms.find((room) => room.name === "סלון");
    expect(living?.areaM2).toBe(12);
    expect(living?.lengthM).toBe(4);
    expect(living?.widthM).toBe(3);
    expect(analysis.openings?.some((opening) => opening.type === "door")).toBe(true);
    expect((living?.doorCount ?? 0) + (analysis.rooms.find((room) => room.name === "מטבח")?.doorCount ?? 0)).toBeGreaterThan(0);
  });

  it("detects DXF and IFC uploads", () => {
    const dxf = new TextEncoder().encode(SAMPLE_DXF);
    expect(isDxfPlan(dxf, "application/octet-stream", "plan.dxf")).toBe(true);
    expect(isIfcPlan(new TextEncoder().encode("ISO-10303-21;"), "application/octet-stream", "model.ifc")).toBe(true);
  });
});

describe("plan takeoff measure", () => {
  it("converts canvas clicks to meters and applies waste", () => {
    const rooms = [
      {
        id: "1",
        planId: "p",
        floorNo: 1,
        name: "סלון",
        areaM2: 12,
        wallAreaM2: 30,
        bbox: [0, 0, 40, 30],
        dimensions: { length_m: 4, width_m: 3 },
      },
    ] as Room[];
    const scale = metersPerCanvasUnit(rooms);
    expect(scale).toBeGreaterThan(0);
    expect(canvasDistanceM({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.04)).toBe(4);
    expect(calibratedScale(50, 2.5, 0.02)).toBe(0.05);
    expect(withWaste(12, 10)).toBe(13.2);
  });
});
