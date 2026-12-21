import {
  closeTruncatedJson,
  extractJsonObject,
  parseVisionJsonObject,
  stripTrailingCommas,
  VisionJsonError,
} from '@/lib/ai/visionJson';

describe('visionJson', () => {
  it('parses fenced valid JSON', () => {
    const raw = '```json\n{"metadata":{"projectTitle":"דירה"},"rooms":[],"elements":[]}\n```';
    const obj = parseVisionJsonObject(raw);
    expect(obj.metadata).toEqual({ projectTitle: 'דירה' });
  });

  it('strips trailing commas', () => {
    const raw = '{"a":1,"b":[2,3,],}';
    expect(JSON.parse(stripTrailingCommas(raw))).toEqual({ a: 1, b: [2, 3] });
  });

  it('repairs truncated JSON mid-object', () => {
    const truncated =
      '{"metadata":{"projectTitle":"בניין","address":null,"titleConfidence":80},"rooms":[{"name":"סלון","floor":1,"area_m2":20,"confidenceScore":90},{"name":"מטבח","floor":1,"area_m2":12';
    const closed = closeTruncatedJson(truncated);
    const parsed = JSON.parse(closed) as {
      metadata: { projectTitle: string };
      rooms: { name: string }[];
    };
    expect(parsed.metadata.projectTitle).toBe('בניין');
    expect(parsed.rooms.length).toBeGreaterThanOrEqual(1);
    expect(parsed.rooms[0].name).toBe('סלון');
  });

  it('parseVisionJsonObject recovers truncated payload like Job 67', () => {
    const truncated =
      'Here is the analysis:\n{"metadata":{"projectTitle":"קומה טיפוסית","address":null,"titleConfidence":88},"rooms":[{"name":"דירה 1","floor":3,"area_m2":85.5,"bbox":[10,10,40,40],"confidenceScore":90,"roomType":"other"},{"name":"מעבר","floor":3,"area_m2":12.0,"bbox":[40,10,50,40],"confidenceScore":80,"roomType":"hall"}],"elements":[{"type":"door","geometry":{"bbox":[12,20,14,22]},"dimensions":{"width_m":0.9,"height_m":2.1},"confidenceScore":85,"floor":3,"roomName":"דירה 1"},{"type":"window","geometry":{"bbox":[15,10,25,12]},"dimensions":{"width_m":1.2,"height_m":1.4},"confidenceScore":82,"floor":3,"roomName":"דירה 1"';
    const obj = parseVisionJsonObject(truncated);
    expect(obj.metadata).toBeDefined();
    expect(Array.isArray(obj.rooms)).toBe(true);
    expect((obj.rooms as unknown[]).length).toBeGreaterThanOrEqual(1);
  });

  it('extractJsonObject finds balanced object', () => {
    const s = 'prefix {"a":{"b":1}} suffix';
    expect(extractJsonObject(s)).toBe('{"a":{"b":1}}');
  });

  it('throws VisionJsonError when empty', () => {
    expect(() => parseVisionJsonObject('no json here')).toThrow(VisionJsonError);
  });
});
