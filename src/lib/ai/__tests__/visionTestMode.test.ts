import { analyzePlan } from '@/lib/ai/visionService';
import { config } from "@/lib/config";

describe('VISION_TEST_MODE', () => {
  test('returns the fixed test plan and does not require a Claude key', async () => {
    expect(config.claudeApiKey).toBe('');
    expect(config.visionTestMode).toBe(true);
    const result = await analyzePlan('missing-plan.pdf', 'application/pdf');
    expect(result.rooms.map((room) => room.name)).toContain('סלון');
    expect(result.elements.some((element) => element.type === 'door')).toBe(true);
  });
});
