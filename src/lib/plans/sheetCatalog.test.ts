import { describe, expect, it } from "vitest";
import { catalogSheet } from "./sheetCatalog";

describe("sheet catalog from the Avrahami plan sets", () => {
  it("reads Zabotinsky architecture, trades, and construction floors", () => {
    expect(catalogSheet("A097.pdf")).toMatchObject({ role: "floor", floor: -3, geometry: true });
    expect(catalogSheet("A100.pdf")).toMatchObject({ role: "floor", floor: 0, geometry: true });
    expect(catalogSheet("A101.pdf")).toMatchObject({ role: "floor", trade: "architectural", floor: 1, geometry: true });
    expect(catalogSheet("A108.pdf")).toMatchObject({ floor: 8, geometry: true });
    expect(catalogSheet("A109.pdf")).toMatchObject({ floor: 90, geometry: true });
    expect(catalogSheet("A440(1)_dwf (1).pdf")).toMatchObject({ role: "detail", geometry: false });
    expect(catalogSheet("A441(1)_dwf (1).pdf")).toMatchObject({ role: "section", geometry: false });
    expect(catalogSheet("A201-NORTH.pdf")).toMatchObject({ role: "elevation", geometry: false });
    expect(catalogSheet("A300.pdf")).toMatchObject({ role: "section", geometry: false });
    expect(catalogSheet("ZABO-101_ALUMINIUM.pdf")).toMatchObject({ trade: "aluminum", geometry: false });
    expect(catalogSheet("ZABO-101_DOOR.pdf")).toMatchObject({ trade: "doors", geometry: false });
    expect(catalogSheet("bar_4173-קומה 2.pdf")).toMatchObject({ role: "structure", floor: 2, construction: true, geometry: true });
    expect(catalogSheet("bar_4173-קומה 5.pdf", "תכנית קרקע")).toMatchObject({ floor: 5, construction: true });
    expect(catalogSheet("bar_4173-קרקע ברזל וגיאומטריה.pdf")).toMatchObject({ floor: 0, construction: true });
    expect(catalogSheet("bar_4173-מרתף -1.pdf")).toMatchObject({ floor: -1, construction: true });
    expect(catalogSheet("k1-Model.pdf")).toMatchObject({ role: "overlay", geometry: false });
  });

  it("reads Mintz floor, roof, basement, elevation, and section names", () => {
    expect(catalogSheet("632-W-TT-KOMOT-A-K1-50.pdf")).toMatchObject({ role: "floor", floor: 1, geometry: true });
    expect(catalogSheet("632-W-TT-KOMOT-A-K2-3-50.pdf")).toMatchObject({ floor: 2, geometry: true });
    expect(catalogSheet("632-W-TT-KOMOT-A-Kgag-50.pdf")).toMatchObject({ role: "floor", floor: 90, geometry: true });
    expect(catalogSheet("632W- TT-KM+KK-K.kK-50.pdf")).toMatchObject({ role: "floor", floor: 0, geometry: true });
    expect(catalogSheet("632W- TT-KM+KK-K.km1-50.pdf")).toMatchObject({ role: "floor", floor: -1, geometry: true });
    expect(catalogSheet("632-W-TT-KOMOT-A-H-דרומית.pdf")).toMatchObject({ role: "elevation", geometry: false });
    expect(catalogSheet("632-W-TT-KOMOT-A-sec-A-A-50.pdf")).toMatchObject({ role: "section", geometry: false });
    expect(catalogSheet("k1.pdf")).toMatchObject({ role: "overlay", geometry: false });
    expect(catalogSheet("kk.pdf")).toMatchObject({ role: "overlay", geometry: false });
    expect(catalogSheet("632-R-NAG.pdf")).toMatchObject({ role: "schedule", geometry: false });
  });

  it("reads Highland floors, elevations, and structure sheets", () => {
    expect(catalogSheet("M48fl000-B1-50.pdf")).toMatchObject({ role: "floor", floor: -1, geometry: true });
    expect(catalogSheet("M48fl000-B2-50.pdf")).toMatchObject({ role: "floor", floor: -2, geometry: true });
    expect(catalogSheet("M48fl000-B3-50.pdf")).toMatchObject({ role: "floor", floor: -3, geometry: true });
    expect(catalogSheet("M48Bn-01-B3-50.pdf")).toMatchObject({ role: "floor", floor: -3, geometry: true });
    expect(catalogSheet("M48fl008-50.pdf")).toMatchObject({ floor: 8, geometry: true });
    expect(catalogSheet("M48flGaG-50.pdf")).toMatchObject({ floor: 90, geometry: true });
    expect(catalogSheet("M48el001-B1-100.pdf")).toMatchObject({ role: "elevation", geometry: false });
    expect(catalogSheet("M48se001-B1-100.pdf")).toMatchObject({ role: "section", geometry: false });
    expect(catalogSheet("871-SYE-ST-PL-ENT-0000.pdf")).toMatchObject({ role: "structure", floor: 0, construction: true, geometry: true });
    expect(catalogSheet("871-SYE-ENT-0000-RB.pdf")).toMatchObject({ trade: "steel", construction: true });
    expect(catalogSheet("871-SYE-ST-DT-GEN-FR.pdf")).toMatchObject({ role: "detail", geometry: false });
    expect(catalogSheet("M48DT-ALL.pdf")).toMatchObject({ role: "detail", geometry: false });
    expect(catalogSheet("M48ST.pdf")).toMatchObject({ role: "schedule", geometry: false });
    expect(catalogSheet("WP-5403.pdf")).toMatchObject({ role: "schedule", geometry: false });
    expect(catalogSheet("M48Bn000-B1-50.pdf")).toMatchObject({ geometry: false });
    expect(catalogSheet("טבריה המושבה - תכנית בטיחות אש 170124.pdf")).toMatchObject({ role: "schedule", geometry: false });
  });
});
