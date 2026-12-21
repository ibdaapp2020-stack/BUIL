import { buildRoomInput } from '@/lib/calculations/roomInputBuilder';
import { calculateRoomQuantities, loadRulesFromFile } from '@/lib/calculations/calculationFormulas';
import { inferRoomFlags } from '@/lib/calculations/roomMetrics';

describe('vision elements → BOQ', () => {
  const rules = loadRulesFromFile('SI');

  test('infers hall / empty passage rooms', () => {
    expect(inferRoomFlags('מעברים', 'hall').isHall).toBe(true);
    expect(inferRoomFlags('לובי').isHall).toBe(true);
    expect(inferRoomFlags('סלון').isHall).toBe(false);
  });

  test('counts doors, windows, columns, beams, concrete slab from elements', () => {
    const input = buildRoomInput(
      {
        id: 'r1',
        floorNo: 1,
        name: 'מעברים',
        areaM2: '19.21',
        dimensions: { room_type: 'hall' },
      },
      [
        { type: 'door', dimensions: { width_m: 0.9, height_m: 2.1 } },
        { type: 'window', dimensions: { width_m: 1.2, height_m: 1.4 } },
        { type: 'column', dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 } },
        { type: 'column', dimensions: { width_m: 0.3, depth_m: 0.3, height_m: 2.75 } },
        { type: 'beam', dimensions: { width_m: 0.3, height_m: 0.5, length_m: 4 } },
        { type: 'slab', dimensions: { thickness_m: 0.12 } },
      ]
    );

    expect(input.isHall).toBe(true);
    expect(input.doorCount).toBe(1);
    expect(input.windowCount).toBe(1);
    expect(input.numColumns).toBe(2);
    expect(input.slabThicknessM).toBe(0.12);

    const lines = calculateRoomQuantities(input, rules);
    const byKey = Object.fromEntries(lines.map((l) => [l.itemKey, l.quantity]));

    expect(byKey.doors).toBe(1);
    expect(byKey.windows).toBe(1);
    expect(byKey.concrete_slab).toBeCloseTo(19.21 * 0.12 * 1.06, 4);
    expect(byKey.concrete_columns).toBeCloseTo(2 * 0.3 * 0.3 * 2.75 * 1.06, 4);
    expect(byKey.concrete_beams).toBeCloseTo(0.3 * 0.5 * 4 * 1.06, 4);
  });

  test('hall without door elements does not invent a door', () => {
    const input = buildRoomInput({
      id: 'r2',
      floorNo: 1,
      name: 'מעבר',
      areaM2: '8',
      dimensions: { room_type: 'hall' },
    });
    const lines = calculateRoomQuantities(input, rules);
    expect(lines.find((l) => l.itemKey === 'doors')).toBeUndefined();
    expect(lines.find((l) => l.itemKey === 'concrete_slab')?.quantity).toBeCloseTo(8 * 0.12 * 1.06, 4);
  });
});
