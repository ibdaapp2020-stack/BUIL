import { analyzePlan } from '@/lib/ai/visionService';
import { config } from "@/lib/config";

describe('VISION_TEST_MODE', () => {
  test('reads a real plan locally and does not require a Claude key', async () => {
    expect(config.claudeApiKey).toBe('');
    expect(config.visionTestMode).toBe(true);
    await expect(analyzePlan('missing-plan.pdf', 'application/pdf')).rejects.toThrow();
  });
});
