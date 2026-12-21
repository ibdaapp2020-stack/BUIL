import { buildItemAccuracy, type ItemAccuracyContext } from '@/services/itemAccuracy';

describe('itemAccuracy', () => {
  const base: ItemAccuracyContext = {
    lang: 'en',
    roomCount: 6,
    avgElementConfidence: 82,
    contingencyPercent: 6,
  };

  test('doors estimated when none detected', () => {
    const a = buildItemAccuracy('doors', {
      ...base,
      door: {
        detected: 0,
        deduped: 0,
        expected: 5,
        used: 5,
        source: 'estimated',
        avgConfidence: 0,
      },
    });
    expect(a.score).toBeLessThan(70);
    expect(a.level).toBe('low');
    expect(a.reasons.some((r) => r.code === 'doors_estimated')).toBe(true);
  });

  test('doors reconciled explains mismatch', () => {
    const a = buildItemAccuracy('doors', {
      ...base,
      door: {
        detected: 14,
        deduped: 12,
        expected: 5,
        used: 6,
        source: 'reconciled',
        avgConfidence: 75,
      },
    });
    expect(a.score).toBeLessThan(75);
    expect(a.reasons.some((r) => r.code === 'doors_reconciled')).toBe(true);
  });

  test('concrete slab is high formula confidence', () => {
    const a = buildItemAccuracy('concrete_slab', base);
    expect(a.score).toBeGreaterThanOrEqual(85);
    expect(a.source).toBe('formula');
  });
});
