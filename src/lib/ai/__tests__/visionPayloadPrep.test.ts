import sharp from 'sharp';
import { compressImageBuffer } from '@/lib/ai/visionPayloadPrep';

describe('visionPayloadPrep', () => {
  test('compresses large PNG under size limit', async () => {
    const big = await sharp({
      create: {
        width: 3200,
        height: 3200,
        channels: 3,
        background: { r: 240, g: 240, b: 240 },
      },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();

    // Even a flat PNG should be meaningfully large before JPEG compression
    expect(big.length).toBeGreaterThan(10_000);

    const out = await compressImageBuffer(big);
    expect(out.length).toBeLessThan(3.5 * 1024 * 1024);
    expect(out.length).toBeLessThan(big.length);
    expect(out[0]).toBe(0xff);
    expect(out[1]).toBe(0xd8);

    const meta = await sharp(out).metadata();
    expect(meta.width).toBeLessThanOrEqual(2048);
    expect(meta.height).toBeLessThanOrEqual(2048);
  });
});
