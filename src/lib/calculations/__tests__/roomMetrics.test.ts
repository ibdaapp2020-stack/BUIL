import { estimateWallAreaM2, inferRoomFlags } from '@/lib/calculations/roomMetrics';
import { buildRoomInput } from '@/lib/calculations/roomInputBuilder';

describe('roomMetrics', () => {
  test('infers bathroom from Hebrew labels', () => {
    expect(inferRoomFlags('מק. הורים').isBathroom).toBe(true);
    expect(inferRoomFlags('סלון').isBathroom).toBe(false);
  });

  test('infers balcony as external', () => {
    expect(inferRoomFlags('מרפסת קד.').isExternal).toBe(true);
  });

  test('wall area scales with floor area', () => {
    const small = estimateWallAreaM2(10, { isExternal: false, isMamad: false });
    const large = estimateWallAreaM2(24, { isExternal: false, isMamad: false });
    expect(large).toBeGreaterThan(small);
  });

  test('buildRoomInput uses estimated walls when plan has only area', () => {
    const input = buildRoomInput({
      id: '1',
      floorNo: 1,
      name: 'מטבח',
      areaM2: '12.8',
      dimensions: { room_type: 'kitchen' },
    });
    expect(input.areaM2).toBeCloseTo(12.8);
    expect(input.wallAreaM2).toBeGreaterThan(20);
    expect(input.isKitchen).toBe(true);
  });

  test('buildRoomInput keeps the measured room area from the plan', () => {
    const input = buildRoomInput({
      id: '2',
      floorNo: 1,
      name: 'ח. שינה',
      areaM2: '11.66',
      dimensions: { length_m: 4.2, width_m: 3.4, room_type: 'bedroom' },
    });
    expect(input.areaM2).toBeCloseTo(11.66);
  });
});
