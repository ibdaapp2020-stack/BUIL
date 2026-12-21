import {
  clampRoomDoorCount,
  dedupeDoors,
  expectedDoorCount,
  reconcileDoorCount,
} from '@/lib/calculations/doorCounting';

describe('doorCounting', () => {
  test('dedupes overlapping door bboxes', () => {
    const doors = [
      { type: 'door', confidenceScore: 90, geometry: { bbox: [10, 10, 14, 14] } },
      { type: 'door', confidenceScore: 70, geometry: { bbox: [10.5, 10.5, 14.2, 14.2] } },
      { type: 'door', confidenceScore: 88, geometry: { bbox: [40, 40, 44, 44] } },
    ];
    expect(dedupeDoors(doors)).toHaveLength(2);
  });

  test('expected doors skip halls and balconies', () => {
    expect(
      expectedDoorCount([
        { name: 'סלון' },
        { name: 'חדר שינה' },
        { name: 'מעבר', isHall: true },
        { name: 'מרפסת', isExternal: true },
      ])
    ).toBe(2);
  });

  test('reconcile pulls down wild overcounts', () => {
    const rooms = [
      { name: 'סלון' },
      { name: 'חדר שינה' },
      { name: 'מטבח' },
      { name: 'מקלחת' },
    ];
    const many = Array.from({ length: 18 }, (_, i) => ({
      type: 'door',
      confidenceScore: 80,
      geometry: { bbox: [i * 5, 10, i * 5 + 2, 12] },
    }));
    const d = reconcileDoorCount(many, rooms);
    expect(d.source).toBe('reconciled');
    expect(d.count).toBeLessThanOrEqual(Math.ceil(4 * 1.2));
    expect(d.count).toBeGreaterThanOrEqual(4);
  });

  test('no vision doors → estimate from rooms', () => {
    const d = reconcileDoorCount([], [{ name: 'סלון' }, { name: 'חדר' }]);
    expect(d.source).toBe('estimated');
    expect(d.count).toBe(2);
  });

  test('clampRoomDoorCount caps absurd per-room dumps', () => {
    expect(clampRoomDoorCount(9, 10, false)).toBe(2);
    expect(clampRoomDoorCount(9, 20, true)).toBe(4);
  });
});
