import {
  loadRulesFromFile,
  calcBlock15Internal,
  calcBlock20External,
  calcConcreteSlab,
  calcFloorTiles,
  calcPaint,
  calcBackfill,
  applyContingency,
} from '@/lib/calculations/calculationFormulas';

describe('Calculation Engine — deterministic formulas', () => {
  const rules = loadRulesFromFile('SI');

  test('block15 internal with 7% waste', () => {
    expect(calcBlock15Internal(30, rules)).toBe(Math.ceil((30 / 0.08) * 1.07));
    expect(calcBlock15Internal(30, rules)).toBe(402);
  });

  test('block20 external with 7% waste', () => {
    expect(calcBlock20External(30, rules)).toBe(Math.ceil((30 / 0.075) * 1.07));
  });

  test('concrete slab default thickness 0.12m', () => {
    expect(calcConcreteSlab(12.5, undefined, rules)).toBeCloseTo(1.5, 4);
  });

  test('floor tiles with 7% waste', () => {
    expect(calcFloorTiles(12.5, rules)).toBeCloseTo(12.5 * 1.07, 4);
  });

  test('paint two coats formula', () => {
    const liters = calcPaint(30, 12.5, rules);
    expect(liters).toBeCloseTo(((30 + 12.5) * 2) / 12 * 1.1, 2);
  });

  test('backfill volume', () => {
    expect(calcBackfill(100, 40)).toBe((100 - 40) * 1.2);
  });

  test('6% contingency on concrete/openings', () => {
    expect(applyContingency(100, rules)).toBeCloseTo(106, 4);
    expect(applyContingency(10, rules, true)).toBe(11);
  });
});
